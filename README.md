<div align="center">

<img src="web/app/icon.svg" alt="Shortlist Pro logo" width="96">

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

<img src="docs/overview.png" alt="Overview page with a daily plan, what needs attention, application totals and a weekly goal" width="900">

</div>

## Features

- **Private accounts.** People register with a name, email and password, and see only their own jobs and resumes. New accounts can require an invite code.
- **Seven-stage pipeline.** Saved, Ready to Submit, Applied, Screening, Interview, Offer and Closed, as a searchable table or a drag-and-drop board. A closed job says whether it was rejected, declined, accepted, withdrawn or never answered.
- **Daily plan.** The first page shows today's interviews, follow-ups and saved jobs to submit, starting with those that close soon, and counts what needs attention.
- **Quick Add.** Log a job with five fields, add several in a row, and get a warning when a job was already added.
- **Save from any website.** A bookmark button opens the form with the page title and link, and a pasted job description suggests the details.
- **Follow-up suggestions.** Applications with no reply are suggested for a follow-up after a number of days you choose.
- **Bulk actions and undo.** Move, export or delete several jobs together, and undo a move, a completed task or a delete.
- **Saved filters.** Keep a search, filters and order under a name, on every device.
- **Excel and CSV import.** Choose the sheet and header row, map the columns and preview before saving. Importing the same file again updates existing jobs instead of duplicating them, and never overwrites your edits.
- **Schedule.** Interviews and follow-ups in one list, with overdue items first.
- **Compare offers.** Every open offer side by side, with any other job you add: yearly pay with bonus and stock (first-year pay, with any signing bonus, is shown apart and does not change the score), skills from the posting that are in your resume, sponsorship, location, time off and the reply date. You choose what matters most, and anything unknown stays "Not sure".
- **Contacts.** Keep the email, phone and notes of each recruiter, with every job linked to them. Recruiter names already on jobs appear by themselves.
- **Interview rounds.** Keep the date, type, people, questions, preparation and feedback of every round with its job.
- **Analytics.** Applications over time and per day, a stage funnel, response rates by source and role, the usual wait for a reply, and a comparison of resumes.
- **Resume library.** Upload PDF, DOCX or TXT files, keep versions, and link each job to the resume you sent.
- **Excel export.** Download every job as a spreadsheet at any time.
- **Continue with Google.** Optional sign-in that asks only for a name and email address.
- **Optional Gmail and Calendar.** Get stage suggestions from Gmail replies and add dates to Google Calendar. You review every suggestion before it changes anything.
- **Optional AI drafts.** Uses your own OpenAI API key. Nothing is ever sent on your behalf.
- **Privacy built in.** Privacy and terms pages, no analytics or ads, and self-service account deletion.
- **Light and dark themes.**

| Board | Analytics |
| --- | --- |
| <img src="docs/board.png" alt="Board with a column for each application stage"> | <img src="docs/analytics.png" alt="Applications over time, application funnel and response rates"> |

<sub>Screenshots use fictional companies and jobs.</sub>

## Quick start

You need [Docker Desktop](https://www.docker.com/products/docker-desktop/), or Docker Engine with Compose v2.

```bash
git clone https://github.com/Nandu064/shortlist-pro.git
cd shortlist-pro
docker compose up -d --build --wait
```

Open <http://localhost:3000> and create an account. There is no password recovery, so keep your password somewhere safe.

Then click **Import Excel** on the Overview or Applications page to bring in an existing tracker, or **Add application** to start fresh.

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
- *Rejected*, *Withdrawn* and *No Response* become **Closed**, with the original kept as the closing reason. The job then shows how it ended.
- Existing jobs are matched by link, or by company and role. Blanks are filled in and stages only move forward.
- Columns that aren't recognized are kept in the job's notes.

## Configuration

The defaults work for local use. To change them, copy `.env.example` to `.env` and restart with `docker compose up -d --build`. Never commit `.env`.

| Variable | Default | Purpose |
| --- | --- | --- |
| `APP_URL` | `http://localhost:3000` | Exact address used in the browser |
| `DB_PASSWORD` | `localdev` | Database password. Set it before the first start; use a URL-safe value |
| `INVITE_CODE` | empty | When set, new accounts must enter this code once before they can use the app. `<APP_URL>/#invite=<code>` fills it in for them. The first person to enter it becomes the owner and can create one-person invite links in **Settings** |
| `MAX_ACCOUNTS`, `USER_STORAGE_MB` | empty (no limit) | Limits for a public server. The AWS setup uses 100 accounts and 25 MB each |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET` | empty | Enables Google sign-in, Gmail and Calendar |
| `GMAIL_CALENDAR` | empty (on) | Set `no` to offer Google sign-in without the Gmail and Calendar connection. Nobody can connect them, and checks for new messages stop. People who connected earlier can still disconnect in **Settings** |
| `SEARCH_INDEX` | empty | On an `https` address, search engines may list the front page. Set `no` to stay out of search results. Accounts, the privacy page and the terms are never listed |
| `GOOGLE_SITE_VERIFICATION` | empty | The code from Google Search Console that proves the site is yours |
| `SITE_OPERATOR`, `SITE_CONTACT` | empty | Your name and contact email, shown on the privacy and terms pages |
| `OPENAI_API_KEY` | empty | Enables AI drafts |
| `OPENAI_MODEL` | `gpt-4.1-mini` | Model used for AI drafts |

<details>
<summary><strong>Set up Google</strong></summary>

1. Create a Google Cloud project and configure the OAuth consent screen.
2. Create a **Web application** OAuth client with the redirect URI `<APP_URL>/api/google/callback`, for example `http://localhost:3000/api/google/callback`.
3. Add the client ID and secret to `.env` and restart. On the AWS server, run `sudo bash /opt/shortlist/aws/google.sh` instead.

That is all **Continue with Google** needs. It asks only for a name, email address and account ID.

Gmail suggestions and Calendar events are a separate connection in **Settings**. To offer them, also enable the Gmail and Calendar APIs. Reading Gmail is a restricted scope, so Google shows a warning and limits the number of users until it has reviewed your app. On a public site, set `GMAIL_CALENDAR=no` to leave this connection out and keep **Continue with Google**. The worker checks recent matching messages every 30 minutes. Detection relies on English keywords, so it can miss or misread replies.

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

- Every record belongs to one account. Requests for another account's data are refused, and automated tests cover this.
- Whoever runs the server can read its database and backups, so register only on a server you trust.
- Emails are not verified, and there is no password reset yet.
- By default, the app is reachable only from your own computer.
- Passwords are salted and hashed with PBKDF2-SHA256 (600,000 rounds).
- Sessions use signed, HTTP-only cookies, and changes require a same-origin request.
- Five failed sign-ins from one address trigger a 15-minute lockout.
- The included privacy policy and terms describe this app as shipped. Review them, and update them if you change how it handles data. They are not legal advice.
- Backups contain every account's resumes and personal data. Store them safely.

Don't expose the default setup to the internet. It has no HTTPS, and anyone who can open it can register.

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

The browser test creates an account and sample jobs, so run it only against an empty, disposable workspace:

```bash
cd web && npx playwright install chromium && npm run e2e
```

GitHub Actions runs all three suites on every push and pull request.

## Deploy to AWS

`aws/deploy.sh` creates one `t4g.small` server with CloudFormation and runs the app behind [Caddy](https://caddyserver.com/) with automatic HTTPS. Only ports 80 and 443 are open, there is no SSH, and daily backups are kept in a private S3 bucket for 14 days.

Before you run it:

- Install the AWS CLI and sign in with `aws login`.
- Check the region. The default is `us-east-2`; set `AWS_REGION` to change it.

```bash
./aws/deploy.sh
```

The online workspace starts empty; nothing from your local workspace is uploaded. When it finishes, the script prints a private invite link for creating accounts. Open it first yourself: the first person to use it becomes the owner. Then invite others from **Settings**, where each link works for one person and expires after 7 days.

To let anyone sign up, empty `INVITE_CODE` in `/opt/shortlist/.env` and run `sudo docker compose up -d --wait` in that folder. Keep `MAX_ACCOUNTS` and `USER_STORAGE_MB` set, so visitors can't fill the server.

To use your own domain, point its `A` record at the server's IP address, then run this on the server. The old address redirects to the new one:

```bash
sudo bash /opt/shortlist/aws/domain.sh jobs.example.com
```

`deploy.sh` stops unless the account is on the AWS Free plan. The server still uses up Free plan credits.

### Restore a backup

A backup is made every day and after every update. To check that the latest one works, run this on the server. It restores the backup into a separate, temporary database, compares it with the live data and changes nothing:

```bash
sudo bash /opt/shortlist/aws/restore.sh
```

To put a backup in place of the live data, add `--replace` and, for an older one, its name. The script checks the backup first and asks you to confirm. The site is offline for less than a minute, and the data from before is kept in the same database server until you delete it:

```bash
sudo bash /opt/shortlist/aws/restore.sh --replace 2026-12-27.sql.gz
```

Accounts and jobs deleted after the backup was made come back, so delete them again. Backups do not hold the settings in `.env` or the key in the `keys` volume. On a new server, passwords still work, but everyone has to sign in again and reconnect Gmail and Calendar.

## Upgrading from a single-user version

Back up first, then rebuild with `docker compose up -d --build --wait`. On the sign-in page, enter the email you want to use and your **existing password**. Your jobs and resumes move into that account.

## Troubleshooting

| Problem | Try this |
| --- | --- |
| The page doesn't load | Run `docker compose ps`, then `docker compose logs api web worker` |
| "Invalid origin or header" | Open the exact address in `APP_URL`; `127.0.0.1` is not the same as `localhost` |
| Docker build fails on `._` files | macOS creates these on exFAT drives. Move the project to your internal disk |
