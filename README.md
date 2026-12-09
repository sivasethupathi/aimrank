# PublicExam (aimrank)

Exam-preparation platform built from the *PublicExam Master Product Concept & Technical Specification v1.1*.

This repository currently contains **Phase 1A: foundation and question bank**:

- Login with a one-time code (email now; SMS once an Indian DLT-registered SMS provider is set up)
- Candidate onboarding (name, language, target exams, consent record), profile, "download my data"
- Admin panel with roles: Super admin, Content manager, Subject reviewer, Exam setup manager, Support
- Exams → pattern versions → stages → syllabus versions; shared Subject → Topic → Subtopic/Concept masters
- Central question bank (single/multiple choice, true/false, assertion–reason, numerical, fill in the blank)
- **Excel upload** with row-by-row checks, preview, error-rows download, import as drafts
- Review queue (approve / send back with notes), version history, scheduled or immediate release, retire/restore
- Audit log of every admin change

Next: Phase 1B (Test Hall: relay practice, topic tests, full mocks, answer events, scoring), then 1C (home feed,
analytics, mastery, Improvement Centre, AI practice).

## How questions flow

```
Excel file ──upload──▶ checked (nothing saved) ──import──▶ Draft ──▶ In review ──approve──▶ Approved
                                                                         │                     │
                                                              send back ◀┘        schedule / release now
                                                                                               ▼
                                                                                             Live
```

- Editing an approved question creates a **new version**. Candidates keep seeing the approved version until the
  new one is approved. Old versions are never deleted.
- Put an existing code (e.g. `Q-000123`) in the `question_code` column to update that question from Excel.
- A batch's release date applies to every question in it, including ones approved later.
- The person who uploaded a question cannot approve it, except a Super admin (logged in the audit log).

## Running locally

Requirements: Node.js 22+, PostgreSQL 16+.

```bash
cp .env.example .env            # then edit DATABASE_URL and AUTH_SECRET
npm install
npm run db:migrate              # creates the tables
npm run db:seed                 # adds exam categories (Banking, SSC, TNPSC, ...)
npm run admin:create -- you@example.com "Your Name"
npm run dev                     # http://localhost:3000
```

Without `SMTP_HOST`, login codes are printed in the terminal running `npm run dev`.

## Checks

```bash
npm test          # unit tests (Excel parsing and validation, statuses)
npm run typecheck
npm run lint
npm run build
```

## Deploying

1. Create a managed PostgreSQL database (Mumbai region) and set `DATABASE_URL`, `AUTH_SECRET` and the SMTP
   settings in the hosting provider.
2. Build command: `npm run build`; run `npm run db:deploy` on each release to apply migrations.
3. Point the domain at the host (A record for the root, CNAME for `www`).

## Code map

| Path | What it holds |
| --- | --- |
| `prisma/schema.prisma` | Database tables |
| `src/lib/auth` | Login codes, sessions, roles |
| `src/lib/questions` | Question bank rules, workflow, Excel import |
| `src/app/admin` | Admin panel pages |
| `src/app/(candidate)` | Candidate pages |
