import json, os, tempfile
from pathlib import Path
from fastapi.testclient import TestClient

temp = tempfile.TemporaryDirectory()
os.environ["DATABASE_URL"] = "sqlite:///" + str(Path(temp.name) / "test.db")
os.environ["KEYFILE"] = str(Path(temp.name) / "test.key")
import main
import pytest


def join(c, email, **extra):
    body = {"name": "Me", "email": email, "password": "test-pass-123", **extra}
    return c.post("/api/register", json=body)


@pytest.fixture
def client():
    main.failures.clear()
    main.Base.metadata.drop_all(main.engine)
    main.Base.metadata.create_all(main.engine)
    with TestClient(main.app, headers={"x-shortlist": "1"}) as c:
        assert c.get("/api/data").status_code == 401
        assert join(c, "me@example.com").is_success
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
    text = client.get("/api/resumes/" + r["id"] + "/text").json()
    assert text == {"text": "Vue and React"}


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
        s.info["user"] = s.scalar(main.sa.select(main.Record.owner))
        s.add(main.Record(kind="job", data={"company": "Old", "status": "Saved"}))
        s.commit()
    assert jobs(client)[0]["priority"] == ""


def test_password_guesses_are_limited(client):
    def guess(password, ip="1.1.1.1"):
        return client.post(
            "/api/login",
            json={"email": "me@example.com", "password": password},
            headers={"x-real-ip": ip},
        ).status_code

    assert [guess("wrong-password") for _ in range(6)] == [401] * 5 + [429]
    assert guess("test-pass-123") == 429
    assert guess("test-pass-123", "2.2.2.2") == 200
    main.failures["1.1.1.1"] = [0.0] * 5
    assert guess("test-pass-123") == 200


def test_new_accounts_can_need_an_invite(client, monkeypatch):
    assert not me(client)["locked"]
    monkeypatch.setenv("INVITE_CODE", "private-code")
    assert not me(client)["locked"]  # Existing accounts are not locked out.
    with visit() as c:
        assert join(c, "b@example.com").is_success and me(c)["locked"]
        files = {"file": ("cv.txt", b"text")}
        assert c.get("/api/data").status_code == 403
        assert c.post("/api/jobs", json={"company": "A"}).status_code == 403
        assert c.post("/api/resumes", files=files).status_code == 403
        assert c.get("/api/google/link").status_code == 403
        for code in ("", "wrong", "\u00e9"):
            assert c.post("/api/invite", json={"code": code}).status_code == 403
        r = c.post("/api/invite", json={"code": " private-code "})
        assert r.is_success and not me(c)["locked"] and jobs(c) == []
        c.post("/api/logout")
        body = {"email": "b@example.com", "password": "test-pass-123"}
        assert c.post("/api/login", json=body).is_success and not me(c)["locked"]
        assert c.post("/api/jobs", json={"company": "A"}).is_success


def test_invite_codes_cannot_be_guessed(client, monkeypatch):
    monkeypatch.setenv("INVITE_CODE", "private-code")
    with visit() as c:
        join(c, "b@example.com")
        for _ in range(5):
            assert c.post("/api/invite", json={"code": "x"}).status_code == 403
        r = c.post("/api/invite", json={"code": "private-code"})
        assert r.status_code == 429 and me(c)["locked"]


def test_owner_makes_one_person_invites(client, monkeypatch):
    monkeypatch.setenv("INVITE_CODE", "server-code")

    def enter(c, code):
        return c.post("/api/invite", json={"code": code}).status_code

    with visit() as owner, visit() as a, visit() as b:
        for i, c in enumerate((owner, a, b)):
            join(c, f"p{i}@example.com")
        assert owner.post("/api/invites").status_code == 403
        assert enter(owner, "server-code") == 200 and me(owner)["admin"]
        code = owner.post("/api/invites").json()["code"]
        assert enter(a, code) == 200 and not me(a)["admin"]
        assert a.post("/api/invites").status_code == 403
        assert a.delete("/api/invites").status_code == 403
        assert enter(b, code) == 403  # Already used.
        cancelled = owner.post("/api/invites").json()["code"]
        assert owner.delete("/api/invites").is_success
        assert enter(b, cancelled) == 403
        late = owner.post("/api/invites").json()["code"]
        with main.Session(main.engine) as s:
            old = main.sa.update(main.Record).where(main.Record.kind == "invite")
            s.execute(old.values(updated=1))
            s.commit()
        assert enter(b, late) == 403 and me(b)["locked"]
        assert enter(b, "server-code") == 200 and not me(b)["admin"]


def test_accounts_without_an_invite_expire(client, monkeypatch):
    monkeypatch.setenv("INVITE_CODE", "private-code")
    with visit() as c:
        join(c, "b@example.com")
        with main.Session(main.engine) as s:
            main.forget_waiting(s)
            assert me(c)["active"]
            s.execute(main.sa.update(main.Record).values(updated=1))
            s.commit()
            main.forget_waiting(s)
        assert not me(c)["active"] and me(client)["active"]


def test_one_account_per_email(client):
    assert join(client, " ME@example.com ").status_code == 409
    assert join(client, "not-an-email").status_code == 422


def test_follow_up_settings(client):
    assert client.get("/api/data").json()["wait"] == 7
    assert client.put("/api/wait/0").status_code == 400
    assert client.put("/api/wait/366").status_code == 400
    assert client.put("/api/wait/14").is_success
    d = client.get("/api/data").json()
    assert (d["wait"], d["goal"]) == (14, 10)

    # Putting a suggestion off is remembered, but is not an edit worth listing.
    j = client.post("/api/jobs", json={"company": "Quiet"}).json()
    path = "/api/jobs/" + j["id"]
    assert client.put(path, json={**j, "nudged": "2026-12-20"}).is_success
    d = client.get("/api/data").json()
    assert (d["job"][0]["nudged"], len(d["event"])) == ("2026-12-20", 1)
    assert client.put(path, json={**j, "nudged": "soon"}).status_code == 422


def test_closing_date(client):
    j = client.post("/api/jobs", json={"company": "A", "deadline": "2026-12-30"}).json()
    assert j["deadline"] == "2026-12-30"
    path = "/api/jobs/" + j["id"]
    assert client.put(path, json={**j, "deadline": "soon"}).status_code == 422
    # A job saved before this field existed gains no history from a plain save.
    with main.Session(main.engine) as s:
        a = s.get(main.Record, j["id"])
        s.info["user"] = a.owner
        a.data = {k: v for k, v in a.data.items() if k != "deadline"}
        s.commit()
    d = client.get("/api/data").json()
    assert d["job"][0]["deadline"] == ""
    assert client.put(path, json=d["job"][0]).is_success
    assert len(client.get("/api/data").json()["event"]) == len(d["event"])


def test_outcome(client):
    body = {"company": "A", "status": "Closed", "outcome": "Declined"}
    j = client.post("/api/jobs", json=body).json()
    assert j["outcome"] == "Declined"
    assert client.get("/api/data").json()["job"][0]["outcome"] == "Declined"


def test_offer_terms(client):
    body = {"company": "A", "status": "Offer", "terms": {"pay": "$60/hr", "signing": "$5k", "bonus": ""}}
    j = client.post("/api/jobs", json=body).json()
    assert j["terms"] == {"pay": "$60/hr", "signing": "$5k"}
    path = "/api/jobs/" + j["id"]
    for bad in ({"reply": "soon"}, {"growth": "6"}, {"office": "many"}):
        assert client.put(path, json={**j, "terms": bad}).status_code == 422
    # A job saved before this field existed gains no history from a plain save.
    with main.Session(main.engine) as s:
        a = s.get(main.Record, j["id"])
        s.info["user"] = a.owner
        a.data = {k: v for k, v in a.data.items() if k != "terms"}
        s.commit()
    d = client.get("/api/data").json()
    assert [x["terms"] for x in d["job"]] == [{}]
    assert client.put(path, json=d["job"][0]).is_success
    assert len(client.get("/api/data").json()["event"]) == len(d["event"])


def test_contacts_follow_the_recruiter_name(client):
    add = lambda **x: client.post("/api/jobs", json={"company": "A", **x}).json()
    a = add(recruiter="Sam  Lee <sam@example.com>")
    b, c = add(recruiter="sam lee"), add(recruiter="Kim")
    data = lambda: client.get("/api/data").json()
    names = lambda: {j["id"]: j["recruiter"] for j in data()["job"]}
    assert data()["contacts"] == []
    sam = {"name": "Sam Lee", "email": "sam@example.com", "notes": "Agency"}
    assert client.put("/api/contacts?was=sam lee", json=sam).is_success
    # Saving details leaves the jobs alone.
    before = {a["id"]: a["recruiter"], b["id"]: "sam lee", c["id"]: "Kim"}
    assert names() == before
    # A new name moves with the jobs, and never joins two people by accident.
    put = lambda was, name: client.put(
        "/api/contacts", params={"was": was}, json={**sam, "name": name}
    )
    assert put("Sam Lee", "Kim").status_code == 409
    assert put("", "SAM LEE").status_code == 409
    assert put("Sam Lee", "  ").status_code == 400
    assert put("Sam Lee", "Samantha Lee").is_success
    assert put("", "Alex").is_success
    assert sorted(x["name"] for x in data()["contacts"]) == ["Alex", "Samantha Lee"]
    address = "Samantha Lee <sam@example.com>"
    assert names() == {a["id"]: address, b["id"]: "Samantha Lee", c["id"]: "Kim"}
    assert put("Samantha Lee", "Samantha Lee").is_success
    assert len(data()["contacts"]) == 2
    # Deleting a contact leaves the jobs as they are.
    for x in data()["contacts"]:
        assert client.delete("/api/contacts/" + x["id"]).is_success
    assert (data()["contacts"], names()[a["id"]]) == ([], address)


def test_similar_names_stay_apart(client):
    for name in ("Groß", "Gross"):
        client.post("/api/jobs", json={"company": "A", "recruiter": name})
    params = {"was": "Gross"}
    assert client.put("/api/contacts", params=params, json={"name": "Kim"}).is_success
    jobs = client.get("/api/data").json()["job"]
    assert sorted(j["recruiter"] for j in jobs) == ["Groß", "Kim"]


def test_contacts_are_private(client):
    client.put("/api/contacts", json={"name": "Sam"})
    mine = client.get("/api/data").json()["contacts"][0]
    with TestClient(main.app, headers={"x-shortlist": "1"}) as other:
        assert join(other, "other@example.com").is_success
        assert other.get("/api/data").json()["contacts"] == []
        assert other.delete("/api/contacts/" + mine["id"]).is_success
        assert other.put("/api/contacts", json={"name": "Sam"}).is_success
    assert client.get("/api/data").json()["contacts"][0]["id"] == mine["id"]


def test_interview_rounds(client):
    round = {"date": "2026-12-30", "type": "Technical", "people": "Sam"}
    j = client.post("/api/jobs", json={"company": "A", "rounds": [round, {}]}).json()
    # The empty round is not kept.
    assert [r["type"] for r in j["rounds"]] == ["Technical"]
    assert j["rounds"][0]["done"] is False
    path = "/api/jobs/" + j["id"]
    for bad in ([{**round, "date": "soon"}], [round] * 21):
        assert client.put(path, json={**j, "rounds": bad}).status_code == 422
    history = lambda: [e["label"] for e in client.get("/api/data").json()["event"]]
    assert client.put(path, json=j).is_success
    assert len(history()) == 1
    done = [{**j["rounds"][0], "done": True, "feedback": "Went well"}]
    assert client.put(path, json={**j, "rounds": done}).json()["rounds"] == done
    assert "Edited rounds" in history()
    # Jobs from before this existed have none, and importing never removes any.
    client.post("/api/import", json=[{"company": "A"}])
    assert client.get("/api/data").json()["job"][0]["rounds"] == done
    with main.Session(main.engine) as s:
        a = s.get(main.Record, j["id"])
        s.info["user"] = a.owner
        a.data = {k: v for k, v in a.data.items() if k != "rounds"}
        s.commit()
    old = client.get("/api/data").json()["job"][0]
    assert old["rounds"] == []
    count = len(history())
    assert client.put(path, json=old).is_success
    assert len(history()) == count


def test_several_jobs_change_together(client):
    a, b, c = [
        client.post("/api/jobs", json={"company": n, "status": "Applied"}).json()
        for n in "ABC"
    ]
    closed = [{**j, "status": "Closed"} for j in (a, b)]
    assert client.put("/api/jobs", json=closed).is_success
    d = client.get("/api/data").json()
    assert {j["company"]: j["status"] for j in d["job"]} == {
        "A": "Closed", "B": "Closed", "C": "Applied",
    }
    assert sum(e["label"] == "Applied → Closed" for e in d["event"]) == 2

    # One bad entry leaves every job as it was.
    before = client.get("/api/data").json()
    wrong = [{**c, "status": "Offer"}, {**a, "id": "missing"}]
    assert client.put("/api/jobs", json=wrong).status_code == 404
    assert client.post("/api/jobs/delete", json=[c["id"], "missing"]).status_code == 404
    assert client.get("/api/data").json() == before

    with TestClient(main.app, headers={"x-shortlist": "1"}) as other:
        assert join(other, "other@example.com").is_success
        assert other.put("/api/jobs", json=closed).status_code == 404
        assert other.post("/api/jobs/delete", json=[a["id"]]).status_code == 404
    assert client.get("/api/data").json() == before

    assert client.post("/api/jobs/delete", json=[a["id"], b["id"]]).is_success
    d = client.get("/api/data").json()
    assert [j["company"] for j in d["job"]] == ["C"]
    assert {e["job"] for e in d["event"]} == {c["id"]}


def test_saved_filters(client):
    view = {"name": "Mine", "q": "react", "stage": "Applied", "source": "",
            "focus": "", "sort": "-applied"}
    put = lambda v, q="": client.put("/api/views" + q, json=v).status_code
    saved = lambda c=client: c.get("/api/data").json()["views"]
    assert put(view) == 200
    assert view.items() <= saved()[0].items()
    # A second device that has not seen "Mine" adds its own and keeps both.
    assert put({"name": "Other"}) == 200
    assert [v["name"] for v in saved()] == ["Mine", "Other"]
    # The same name is only replaced when asked to.
    assert put({"name": " mine ", "q": "vue"}) == 409
    assert saved()[0]["q"] == "react"
    assert put({"name": "mine", "q": "vue"}, "?replace=true") == 200
    assert [v["q"] for v in saved()] == ["vue", ""]
    assert put({"name": ""}) == 422 and put({"name": " "}) == 400
    with TestClient(main.app, headers={"x-shortlist": "1"}) as other:
        assert join(other, "other@example.com").is_success
        assert saved(other) == []
        assert other.delete("/api/views/" + saved()[0]["id"]).is_success
        assert other.put("/api/views", json=view).is_success
    assert len(saved()) == 2
    gone = "/api/views/" + saved()[0]["id"]
    assert client.delete(gone).is_success and client.delete(gone).is_success
    assert [v["name"] for v in saved()] == ["Other"]
    assert [put({"name": str(i)}) for i in range(20)] == [200] * 19 + [400]
    assert put({"name": "Other", "q": "x"}, "?replace=true") == 200


def test_undo(client):
    a, b = [
        client.post("/api/jobs", json={"company": n, "status": "Applied"}).json()
        for n in "AB"
    ]
    path = "/api/jobs/" + a["id"]
    client.put(path, json={**a, "status": "Screening", "follow": "2026-12-20"})

    def seen():
        d = client.get("/api/data").json()
        history = [(e["job"], e["label"], e["updated"]) for e in d["event"]]
        return d["job"], sorted(history, key=str)

    def past(*ids):
        d = client.get("/api/data").json()
        return {
            "jobs": [j for j in d["job"] if j["id"] in ids],
            "events": [e for e in d["event"] if e["job"] in ids],
        }

    before, old = seen(), past(a["id"])
    # A wrong move leaves no trace, so it cannot count as an offer later.
    client.put(path, json={**a, "status": "Offer", "follow": ""})
    assert client.post("/api/jobs/restore", json=old).is_success
    assert seen() == before

    # Deleted jobs come back with their history.
    both = past(a["id"], b["id"])
    client.post("/api/jobs/delete", json=[a["id"], b["id"]])
    assert seen() == ([], [])
    assert client.post("/api/jobs/restore", json=both).is_success
    assert seen() == before

    # Someone else's job cannot be replaced, deleted or given a history.
    with TestClient(main.app, headers={"x-shortlist": "1"}) as other:
        assert join(other, "other@example.com").is_success
        assert other.post("/api/jobs/restore", json=both).status_code == 404
        only = {"jobs": [], "events": both["events"]}
        assert other.post("/api/jobs/restore", json=only).is_success
        assert other.get("/api/data").json()["event"] == []
    assert seen() == before
    odd = {"jobs": [{**a, "id": "goal-me"}], "events": []}
    assert client.post("/api/jobs/restore", json=odd).status_code == 422


def test_accounts_cannot_reach_each_other(client, monkeypatch):
    mine = client.post("/api/jobs", json={"company": "Mine"}).json()
    cv = client.post(
        "/api/resumes", files={"file": ("cv.txt", b"my private resume")}
    ).json()
    client.put("/api/goal/25")
    before = client.get("/api/data").json()

    with TestClient(main.app, headers={"x-shortlist": "1"}) as other:
        assert join(other, "other@example.com").is_success
        assert other.get("/api/data").json() == {
            "job": [], "resume": [], "inbox": [], "event": [], "goal": 10,
            "wait": 7, "views": [], "contacts": [],
        }
        job, resume = "/api/jobs/" + mine["id"], "/api/resumes/" + cv["id"]
        for r in (
            other.put(job, json={"company": "Taken"}),
            other.delete(job),
            other.get(resume),
            other.get(resume + "/text"),
            other.delete(resume),
            other.post("/api/assist/" + mine["id"] + "/prep"),
            other.post("/api/calendar/" + mine["id"]),
        ):
            assert r.status_code == 404
        # Same file name and same job stay separate, and versions start at 1.
        up = {"file": ("cv.txt", b"theirs")}
        assert other.post("/api/resumes", files=up).json()["version"] == 1
        assert load(other, company="Mine", role="").json()["added"] == 1
        other.put("/api/goal/5")

        # Pointing a job at someone else's resume must not send its text to the AI.
        sent = {}

        def post(url, **k):
            sent.update(k["json"])
            raise main.httpx.HTTPError("stop")

        monkeypatch.setenv("OPENAI_API_KEY", "test")
        monkeypatch.setattr(main.httpx, "post", post)
        trick = other.post(
            "/api/jobs", json={"company": "X", "resume": cv["id"]}
        ).json()
        other.post("/api/assist/" + trick["id"] + "/prep")
        assert sent and "my private resume" not in sent["input"]
    assert client.get("/api/data").json() == before


def test_writes_to_another_account_are_refused(client):
    client.post("/api/jobs", json={"company": "Mine"})
    with main.Session(main.engine) as s:
        s.info["user"] = "intruder"
        a = s.scalar(main.sa.select(main.Record).where(main.Record.kind == "job"))
        a.data = {"company": "Changed"}
        with pytest.raises(RuntimeError):
            s.commit()


def test_profile(client):
    new = {"name": "New Name", "email": "new@example.com"}
    assert client.put("/api/profile", json=new).status_code == 403
    client.post("/api/jobs", json={"company": "Kept"})
    ok = client.put("/api/profile", json={**new, "password": "test-pass-123"})
    assert ok.is_success and client.get("/api/session").json()["name"] == "New Name"
    client.post("/api/logout")
    body = {"email": "new@example.com", "password": "test-pass-123"}
    assert client.post("/api/login", json=body).is_success
    assert jobs(client)[0]["company"] == "Kept"
    old = {**body, "email": "me@example.com"}
    assert client.post("/api/login", json=old).status_code == 401


def test_older_workspace_becomes_an_account(tmp_path, monkeypatch):
    from alembic import command
    from alembic.config import Config

    url = "sqlite:///" + str(tmp_path / "old.db")
    monkeypatch.setenv("DATABASE_URL", url)
    config = Config("alembic.ini")
    command.upgrade(config, "0001")
    engine = main.sa.create_engine(url)
    auth = {"salt": "aa", "digest": main.hashed("old-password", "aa")}
    rows = [
        ("owner", "auth", auth),
        ("goal", "goal", {"value": 7}),
        ("j1", "job", {"company": "Old", "status": "Saved"}),
        ("mail-1", "inbox", {"hidden": True}),
    ]
    with engine.begin() as c:
        for id, kind, data in rows:
            c.execute(
                main.sa.text("INSERT INTO records VALUES (:i, :k, :d, NULL, 1)"),
                {"i": id, "k": kind, "d": json.dumps(data)},
            )
    command.upgrade(config, "head")
    monkeypatch.setattr(main, "engine", engine)
    main.failures.clear()
    with TestClient(main.app, headers={"x-shortlist": "1"}) as c:
        assert c.get("/api/session").json()["upgrade"]
        # Someone who registers first gets an empty account, not the old workspace.
        assert join(c, "first@example.com").is_success
        assert c.get("/api/data").json()["job"] == []
        body = {"email": "me@example.com", "password": "wrong-password"}
        assert c.post("/api/login", json=body).status_code == 401
        body["password"] = "old-password"
        assert c.post("/api/login", json=body).is_success
        d = c.get("/api/data").json()
        assert (d["goal"], d["job"][0]["company"], len(d["inbox"])) == (7, "Old", 1)
        assert not c.get("/api/session").json()["upgrade"]
        assert c.post("/api/login", json=body).is_success


@pytest.fixture
def google(monkeypatch):
    """Stands in for Google. Returns a function that completes a sign-in."""
    monkeypatch.setenv("GOOGLE_CLIENT_ID", "id")
    monkeypatch.setenv("GOOGLE_CLIENT_SECRET", "secret")
    revoked = []

    def post(url, data, **k):
        if url.endswith("/revoke"):
            revoked.append(data["token"])
        return main.httpx.Response(
            200, json={"access_token": "a", "refresh_token": "refresh"}
        )

    def sign_in(c, sub, email, mode="login", verified=True, **changes):
        user = {"sub": sub, "email": email, "email_verified": verified, "name": "Gia"}
        monkeypatch.setattr(main.httpx, "post", post)
        monkeypatch.setattr(
            main.httpx, "get", lambda *a, **k: main.httpx.Response(200, json=user)
        )
        r = c.get("/api/google/" + mode, follow_redirects=False)
        sent = dict(main.urllib.parse.parse_qsl(r.headers["location"].split("?")[1]))
        params = {"state": sent["state"], "code": "x", **changes}
        r = c.get("/api/google/callback", params=params, follow_redirects=False)
        return r.headers["location"].partition("problem=")[2] or "ok", sent["scope"]

    sign_in.revoked = revoked
    return sign_in


def visit():
    return TestClient(main.app, headers={"x-shortlist": "1"})


def me(c):
    return c.get("/api/session").json()


def test_google_creates_an_account_and_signs_back_in(client, google):
    with visit() as c:
        result, scope = google(c, "g1", "Gia@Example.com")
        assert result == "ok" and scope == "openid email profile"
        assert (me(c)["name"], me(c)["email"]) == ("Gia", "gia@example.com")
        assert not me(c)["password"] and jobs(c) == []
        c.post("/api/jobs", json={"company": "Hers"})
    with visit() as c:
        # The Google account decides, even if its email address has changed.
        assert google(c, "g1", "renamed@example.com")[0] == "ok"
        assert jobs(c)[0]["company"] == "Hers"
        body = {"email": "gia@example.com", "password": "anything-at-all"}
        assert c.post("/api/login", json=body).status_code == 401


def test_google_never_takes_over_a_password_account(client, google):
    with visit() as c:
        assert google(c, "g1", "me@example.com")[0] == "exists"
        assert not me(c)["active"]
    assert google(client, "g1", "me@example.com", "connect")[0] == "ok"
    with visit() as c:
        assert google(c, "g1", "me@example.com")[0] == "ok" and me(c)["password"]
    with visit() as c:
        join(c, "other@example.com")
        assert google(c, "g1", "me@example.com", "connect")[0] == "taken"


def test_google_refusals(client, google, monkeypatch):
    with visit() as c:
        assert google(c, "g1", "g@example.com", verified=False)[0] == "failed"
        assert google(c, "g1", "g@example.com", state="forged")[0] == "expired"
        assert google(c, "g1", "g@example.com", code="")[0] == "cancelled"
        assert not me(c)["active"]
        monkeypatch.setenv("INVITE_CODE", "private-code")
        assert google(c, "g1", "g@example.com")[0] == "ok" and me(c)["locked"]
        assert c.post("/api/invite", json={"code": "private-code"}).is_success
    with visit() as c:
        assert google(c, "g1", "g@example.com")[0] == "ok" and not me(c)["locked"]


def test_gmail_is_a_separate_connection(client, google):
    result, scope = google(client, "g1", "me@example.com", "link")
    assert result == "ok" and "gmail.readonly" in scope and me(client)["google"]
    assert client.delete("/api/google/connect").status_code == 400
    assert client.delete("/api/google").is_success and google.revoked == ["refresh"]
    assert client.delete("/api/google/connect").is_success
    assert not me(client)["google_login"]


def test_gmail_can_be_turned_off(client, google, monkeypatch):
    j = client.post("/api/jobs", json={"company": "A", "interview": "2030-01-02"}).json()
    assert me(client)["mail"]
    assert google(client, "g1", "me@example.com", "link")[0] == "ok"
    monkeypatch.setenv("GMAIL_CALENDAR", "No")
    assert not me(client)["mail"] and me(client)["configured"]

    def never(*a, **k):
        raise AssertionError("Google was contacted")

    monkeypatch.setattr(main.httpx, "get", never)
    monkeypatch.setattr(main.httpx, "post", never)
    assert client.get("/api/google/link", follow_redirects=False).status_code == 403
    assert client.post("/api/sync").status_code == 403
    assert client.post("/api/calendar/" + j["id"]).status_code == 403
    main.poll()
    # Signing in still works, and an old connection can be removed.
    with visit() as c:
        assert google(c, "g1", "me@example.com")[0] == "ok"
    assert client.delete("/api/google").is_success and google.revoked == ["refresh"]
    assert not me(client)["google"]


def test_gmail_turned_off_while_connecting(client, google, monkeypatch):
    start = main.oauth_start

    def then_off(*a):
        out = start(*a)
        monkeypatch.setenv("GMAIL_CALENDAR", "no")
        return out

    monkeypatch.setattr(main, "oauth_start", then_off)
    assert google(client, "g1", "me@example.com", "link")[0] == "failed"
    assert not me(client)["google"] and not me(client)["google_login"]


def test_changing_password_signs_out_other_devices(client):
    body = {"email": "me@example.com", "password": "test-pass-123"}
    with visit() as other:
        assert other.post("/api/login", json=body).is_success
        new = {"current": "wrong-password", "password": "brand-new-pass"}
        assert client.put("/api/password", json=new).status_code == 403
        new["current"] = "test-pass-123"
        assert client.put("/api/password", json=new).is_success
        assert me(client)["active"] and not me(other)["active"]
        assert other.post("/api/login", json=body).status_code == 401
        body["password"] = "brand-new-pass"
        assert other.post("/api/login", json=body).is_success


def test_deleting_an_account_removes_everything(client, google):
    client.post("/api/jobs", json={"company": "Gone"})
    client.post("/api/resumes", files={"file": ("cv.txt", b"text")})
    google(client, "g1", "me@example.com", "link")
    with visit() as other:
        join(other, "other@example.com")
        other.post("/api/jobs", json={"company": "Stays"})
        body = {"email": "me@example.com", "password": "wrong-password"}
        assert client.post("/api/account/delete", json=body).status_code == 403
        body["password"] = "test-pass-123"
        wrong = {**body, "email": "other@example.com"}
        assert client.post("/api/account/delete", json=wrong).status_code == 403
        assert client.post("/api/account/delete", json=body).is_success
        assert google.revoked == ["refresh"] and not me(client)["active"]
        assert client.post("/api/login", json=body).status_code == 401
        assert jobs(other)[0]["company"] == "Stays"
        with main.Session(main.engine) as s:
            owners = set(s.scalars(main.sa.select(main.Record.owner)))
        assert len(owners) == 1
        assert join(client, "me@example.com").is_success and jobs(client) == []


def test_storage_limit(client, monkeypatch):
    monkeypatch.setenv("USER_STORAGE_MB", "1")

    def send(size):
        files = {"file": ("cv.txt", b"a" * size)}
        return client.post("/api/resumes", files=files)

    first = send(700_000)
    assert first.is_success
    full = send(700_000)
    assert full.status_code == 413 and "1 MB" in full.json()["detail"]
    job = {"company": "Big", "notes": "n" * 5000}
    assert client.post("/api/jobs", json=job).is_success
    with visit() as other:
        assert join(other, "other@example.com").is_success
        r = other.post("/api/resumes", files={"file": ("cv.txt", b"a" * 700_000)})
        assert r.is_success
    # Someone over the limit can still delete to make room.
    assert client.delete("/api/resumes/" + first.json()["id"]).is_success
    assert send(700_000).is_success


def test_new_account_limits(client, google, monkeypatch):
    with visit() as c:
        for i in range(4):  # The client fixture already made one.
            assert join(c, f"p{i}@example.com").is_success
        assert join(c, "p9@example.com").status_code == 429
        assert google(c, "g9", "g9@example.com")[0] == "busy"
        main.failures.clear()
        monkeypatch.setenv("MAX_ACCOUNTS", "5")
        assert join(c, "p9@example.com").status_code == 403
        assert google(c, "g9", "g9@example.com")[0] == "closed"
        monkeypatch.setenv("MAX_ACCOUNTS", "6")
        assert google(c, "g9", "g9@example.com")[0] == "ok"
        main.failures.clear()
        assert google(c, "g9", "g9@example.com")[0] == "ok"


def test_unpacking_bombs_are_refused(client):
    b = main.io.BytesIO()
    with main.zipfile.ZipFile(b, "w", main.zipfile.ZIP_DEFLATED) as z:
        z.writestr("word/document.xml", b" " * 60_000_000)
    assert len(b.getvalue()) < 100_000
    r = client.post("/api/resumes", files={"file": ("cv.docx", b.getvalue())})
    assert r.status_code == 400


def test_docs_are_private_online(client, monkeypatch):
    client.post("/api/logout")
    assert client.get("/api/docs").status_code == 200
    monkeypatch.setattr(main, "online", True)
    assert client.get("/api/docs").status_code == 401
