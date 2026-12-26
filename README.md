<div align="center">

# Shortlist Pro

**A private, self-hosted workspace for running your job search.**

Track applications, plan follow-ups, manage resume versions and see what is working, all on your own computer.

![Next.js 16](https://img.shields.io/badge/Next.js-16-000000?logo=nextdotjs)
![React 19](https://img.shields.io/badge/React-19-149ECA?logo=react&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript&logoColor=white)
![FastAPI](https://img.shields.io/badge/FastAPI-Python_3.12-009688?logo=fastapi&logoColor=white)
![PostgreSQL 16](https://img.shields.io/badge/PostgreSQL-16-4169E1?logo=postgresql&logoColor=white)
![Docker Compose](https://img.shields.io/badge/Docker-Compose-2496ED?logo=docker&logoColor=white)

[Features](#features) · [Quick start](#quick-start) · [Configuration](#configuration) · [Architecture](#architecture) · [Development](#development) · [Deploy to AWS](#deploy-to-aws)

<img src="docs/overview.png" alt="Overview page with application totals, recent applications, today's priorities and a weekly goal" width="900">

</div>

## Features

- **Seven-stage pipeline.** Saved, Ready to Submit, Applied, Screening, Interview, Offer and Closed, as a searchable table or a drag-and-drop board.
- **Excel and CSV import.** Choose the sheet and header row, map the columns and preview before saving. Importing the same file again updates existing jobs instead of duplicating them, and never overwrites your edits.
- **Schedule.** Interviews and follow-ups in one list, with overdue items first.
- **Analytics.** Applications over time, a stage funnel, and interview rates by source.
- **Resume library.** Upload PDF, DOCX or TXT files, keep versions, and link each job to the resume you sent.
- **Excel export.** Download every job as a spreadsheet at any time.
- **Optional Google integration.** Get stage suggestions from Gmail replies and add dates to Google Calendar. You review every suggestion before it changes anything.
- **Optional AI drafts.** Uses your own OpenAI API key. Nothing is ever sent on your behalf.
- **Light and dark themes.**

| Board | Analytics |
| --- | --- |
| <img src="docs/board.png" alt="Board with a column for each application stage"> | <img src="docs/analytics.png" alt="Applications over time, application funnel and results by source"> |

<sub>Screenshots use fictional companies and jobs.</sub>

## Quick start

You need [Docker Desktop](https://www.docker.com/products/docker-desktop/), or Docker Engine with Compose v2.

```bash
git clone https://github.com/Nandu064/shortlist-pro.git
cd shortlist-pro
docker compose up -d --build --wait
```

Open <http://localhost:3000> and create a password of at least 10 characters. There is no password recovery, so keep it somewhere safe.

Then click **Import Excel** to bring in an existing tracker, or **Add application** to start fresh.

| Task | Command |
| --- | --- |
| Stop | `docker compose down` |
| Start again | `docker compose up -d` |
| View logs | `docker compose logs -f api web worker` |
| Back up everything | `docker compose exec -T db pg_dump -U shortlist -d shortlist > shortlist-backup.sql` |

> [!WARNING]
> `docker compose down -v` deletes the database and signing key. Take a backup first.

## Importing a spreadsheet

Use one row per application. Common headers such as Company, Role, Status, Source, Recruiter, Interview Date and Follow-up are recognized automatically, and you can change the mapping before importing.

- Dates can be Excel dates or `YYYY-MM-DD`.
- Rows without a company are skipped.
- *Rejected*, *Withdrawn* and *No Response* become **Closed**, with the original kept as the closing reason.
- Existing jobs are matched by link, or by company and role. Blanks are filled in and stages only move forward.
- Columns that aren't recognized are kept in the job's notes.

## Configuration

The defaults work for local use. To change them, copy `.env.example` to `.env` and restart with `docker compose up -d --build`. Never commit `.env`.

| Variable | Default | Purpose |
| --- | --- | --- |
| `APP_URL` | `http://localhost:3000` | Exact address used in the browser |
| `DB_PASSWORD` | `localdev` | Database password. Set it before the first start; use a URL-safe value |
| `SETUP_CODE` | empty | When set, the first password can only be created from `<APP_URL>/#setup=<code>` |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | empty | Enables Gmail and Calendar |
| `OPENAI_API_KEY` | empty | Enables AI drafts |
| `OPENAI_MODEL` | `gpt-4.1-mini` | Model used for AI drafts |

<details>
<summary><strong>Set up Google</strong></summary>

1. Create a Google Cloud project and enable the Gmail and Calendar APIs.
2. Configure the OAuth consent screen for your account.
3. Create a **Web application** OAuth client with the redirect URI `http://localhost:3000/api/google/callback`.
4. Add the client ID and secret to `.env` and restart.
5. Sign in to Shortlist Pro and link Google from **Settings**.

The app asks for your email identity, read-only Gmail access and Calendar event access. The worker checks recent matching messages every 30 minutes. Detection relies on English keywords, so it can miss or misread replies.

</details>

<details>
<summary><strong>Set up AI drafts</strong></summary>

Add `OPENAI_API_KEY` to `.env` and restart. Running an AI action sends the company, role, job description and resume text to OpenAI and may cost money. Check every draft before you use it.

</details>

## Architecture

```mermaid
flowchart LR
    Browser --> Web["Next.js web app"]
    Web -->|/api| API["FastAPI"]
    API --> DB[("PostgreSQL")]
    API -.-> OpenAI["OpenAI (optional)"]
    API -.-> Google["Gmail and Calendar (optional)"]
    Worker["Celery worker"] --> DB
    Redis[("Redis")] --- Worker
    Worker -.-> Google
```

| Layer | Built with |
| --- | --- |
| Web | Next.js, React, TypeScript, Tailwind CSS, TanStack Query, Zustand, Recharts |
| API | FastAPI, SQLAlchemy, Alembic |
| Data and jobs | PostgreSQL, Redis, Celery |
| Tests | pytest, Vitest, Playwright |

```text
api/       FastAPI app, background worker, migrations and tests
web/       Next.js app, unit tests and browser test
aws/       Optional AWS deployment
docs/      Screenshots
```

## Security and privacy

- Built for **one trusted user**. There are no separate accounts or roles.
- By default the app is reachable only from your own computer.
- Passwords are salted and hashed with PBKDF2-SHA256 (600,000 rounds).
- Sessions use signed, HTTP-only cookies, and changes require a same-origin request.
- Five failed sign-ins from one address trigger a 15-minute lockout.
- Backups contain your resumes and personal data. Store them safely.

Don't expose the default setup to the internet. It has no HTTPS, and the first visitor sets the password.

## Development

You need Python 3.12 and Node.js 24. Stop the Docker version first if it is using port 3000.

```bash
# Terminal 1: API, using a local SQLite database
cd api
python3.12 -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
python -m alembic upgrade head
python -m uvicorn main:app --reload
```

```bash
# Terminal 2: web app
cd web
npm ci
npm run dev
```

API docs are at <http://localhost:3000/api/docs>.

### Tests

```bash
cd api && python -m pytest -q
```

```bash
cd web && npm test && npm run build
```

The browser test creates a password and sample jobs, so run it only against an empty, disposable workspace:

```bash
cd web && npx playwright install chromium && npm run e2e
```

GitHub Actions runs all three suites on every push and pull request.

## Deploy to AWS

> [!NOTE]
> This deployment is experimental. The production stack has been tested locally over HTTPS, but the scripts have not yet been run on a live AWS account.

`aws/deploy.sh` creates one `t4g.small` server with CloudFormation and runs the app behind [Caddy](https://caddyserver.com/) with automatic HTTPS. Only ports 80 and 443 are open, there is no SSH, and daily backups are kept in a private S3 bucket for 14 days.

Before you run it:

- Install the AWS CLI and sign in with `aws login`.
- Check the region. The default is `us-east-2`; set `AWS_REGION` to change it.

```bash
./aws/deploy.sh
```

The online workspace starts empty; nothing from your local workspace is uploaded. When it finishes, the script prints a private link for creating your password. Keep that link to yourself until you have used it.

The script stops unless the account is on the AWS Free plan. The server still uses up Free plan credits.

## Troubleshooting

| Problem | Try this |
| --- | --- |
| The page doesn't load | Run `docker compose ps`, then `docker compose logs api web worker` |
| "Invalid origin or header" | Open the exact address in `APP_URL`; `127.0.0.1` is not the same as `localhost` |
| Docker build fails on `._` files | macOS creates these on exFAT drives. Move the project to your internal disk |
