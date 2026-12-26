import os, tempfile
from pathlib import Path
from fastapi.testclient import TestClient

temp = tempfile.TemporaryDirectory()
os.environ["DATABASE_URL"] = "sqlite:///" + str(Path(temp.name) / "test.db")
os.environ["KEYFILE"] = str(Path(temp.name) / "test.key")
import main
import pytest


@pytest.fixture
def client():
    main.failures.clear()
    main.Base.metadata.drop_all(main.engine)
    main.Base.metadata.create_all(main.engine)
    with TestClient(main.app, headers={"x-shortlist": "1"}) as c:
        assert c.get("/api/data").status_code == 401
        assert c.post(
            "/api/login", json={"setup": True, "password": "test-pass-123"}
        ).is_success
        yield c


def test_access(client):
    assert client.get("/api/session").json()["active"]
    assert (
        client.put(
            "/api/goal/11", headers={"origin": "https://example.com"}
        ).status_code
        == 403
    )
    client.post("/api/logout")
    assert client.get("/api/data").status_code == 401


def test_bulk(client):
    j = {"company": "Acme", "status": "Applied", "applied": "2026-12-01"}
    assert client.post("/api/import", json=[j, j]).json() == {
        "added": 1,
        "updated": 0,
        "duplicates": 1,
    }
    assert (
        client.post(
            "/api/import",
            json=[{"company": "Another"}, {"company": "Bad", "applied": "no"}],
        ).status_code
        == 422
    )
    assert len(client.get("/api/data").json()["job"]) == 1


def test_move(client):
    j = client.post("/api/jobs", json={"company": "A"}).json()
    path = "/api/jobs/" + j["id"]
    assert client.put(path, json={**j, "status": "Interview"}).is_success
    assert len(client.get("/api/data").json()["event"]) == 2
    client.delete(path)
    assert not client.get("/api/data").json()["job"]


def test_upload(client):
    for i in (1, 2):
        r = client.post(
            "/api/resumes", files={"file": ("one.txt", b"Vue and React")}
        ).json()
        assert r["version"] == i and "text" not in r
    assert client.get("/api/resumes/" + r["id"]).content == b"Vue and React"


def test_integrations_off(client, monkeypatch):
    monkeypatch.delenv("OPENAI_API_KEY", raising=False)
    j = client.post("/api/jobs",json={"company":"A"}).json()
    assert client.post("/api/assist/"+j["id"]+"/prep").status_code == 400


def load(client, **job):
    return client.post("/api/import", json=[{"company": "Northwind", "role": "Dev", **job}])


def jobs(client):
    return client.get("/api/data").json()["job"]


def test_reimport_updates_without_overwriting(client):
    url = "https://example.com/1"
    load(client, url=url, status="Ready to Submit", follow="2026-12-23")
    j = jobs(client)[0]
    client.put(
        "/api/jobs/" + j["id"], json={**j, "notes": "mine", "follow": ""}
    )
    r = load(
        client,
        url=url + "/",
        status="Applied",
        applied="2026-12-25",
        notes="theirs",
        follow="2026-12-23",
    )
    assert r.json() == {"added": 0, "updated": 1, "duplicates": 0}
    (j,) = jobs(client)
    assert (j["status"], j["applied"], j["notes"], j["follow"]) == (
        "Applied",
        "2026-12-25",
        "mine",
        "",
    )
    # An older spreadsheet cannot move a job backwards.
    assert load(client, url=url, status="Saved").json()["duplicates"] == 1
    assert jobs(client)[0]["status"] == "Applied"


def test_similar_jobs_stay_separate(client):
    load(client, url="https://example.com/1")
    assert load(client, url="https://example.com/2").json()["added"] == 1
    client.delete("/api/jobs/" + jobs(client)[0]["id"])
    client.delete("/api/jobs/" + jobs(client)[0]["id"])
    load(client, applied="2026-01-05", status="Applied")
    assert load(client, applied="2026-12-05", status="Applied").json()["added"] == 1


def test_import_keeps_progress(client):
    load(client, status="Closed", furthest="Interview")
    assert any(
        e["label"].endswith(" Interview")
        for e in client.get("/api/data").json()["event"]
    )
    assert "furthest" not in jobs(client)[0]


def test_resume_links_by_filename(client):
    def upload():
        return client.post(
            "/api/resumes", files={"file": ("cv.txt", b"text")}
        ).json()["id"]

    load(client, resume_file="CV.txt")
    first = upload()
    assert jobs(client)[0]["resume"] == first
    latest = upload()
    load(client, role="Other", resume_file="cv.txt")
    assert {j["role"]: j["resume"] for j in jobs(client)} == {
        "Dev": first,
        "Other": latest,
    }


def test_older_records_get_new_fields(client):
    with main.Session(main.engine) as s:
        s.add(main.Record(kind="job", data={"company": "Old", "status": "Saved"}))
        s.commit()
    assert jobs(client)[0]["priority"] == ""


def test_password_guesses_are_limited(client):
    def guess(password, ip="1.1.1.1"):
        return client.post(
            "/api/login",
            json={"setup": False, "password": password},
            headers={"x-real-ip": ip},
        ).status_code

    assert [guess("wrong-password") for _ in range(6)] == [401] * 5 + [429]
    assert guess("test-pass-123") == 429
    assert guess("test-pass-123", "2.2.2.2") == 200
    main.failures["1.1.1.1"] = [0.0] * 5
    assert guess("test-pass-123") == 200


def test_setup_can_need_a_code(client, monkeypatch):
    monkeypatch.setenv("SETUP_CODE", "private-code")
    with main.Session(main.engine) as s:
        s.delete(s.get(main.Record, "owner"))
        s.commit()
    body = {"setup": True, "password": "someone-else-1"}
    for code in ({}, {"code": ""}, {"code": "wrong"}, {"code": "é"}):
        assert client.post("/api/login", json=body | code).status_code == 403
    assert not client.get("/api/session").json()["registered"]
    assert client.post("/api/login", json=body | {"code": "private-code"}).is_success
    # The code is useless once a password exists.
    again = client.post("/api/login", json=body | {"code": "private-code"})
    assert again.status_code == 409


def test_docs_are_private_online(client, monkeypatch):
    client.post("/api/logout")
    assert client.get("/api/docs").status_code == 200
    monkeypatch.setattr(main, "online", True)
    assert client.get("/api/docs").status_code == 401
