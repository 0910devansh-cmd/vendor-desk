# Architecture

```mermaid
flowchart TB
  subgraph In
    F["/apply form"]
    E["/api/intake/email"]
    P["/api/submissions"]
    L["/api/intake/csv"]
  end
  subgraph Server
    W[Work queue] --> RD[Readers<br/>PDF threads, OCR workers]
    W --> RU[core/rules.js]
    W --> VE[Verification adapters]
  end
  DB[(SQLite or Postgres)]
  In --> DB
  DB --> W
  W --> DB
  VE <--> PR[Cashfree, VIES, bank<br/>or demo register]
  W --> O[Mail, Slack, private vendor page]
  DB --> UI[Desk: live run, cases, KPIs]
```

One Node process holds the web server and the workers. It can run several times next to each other on one Postgres.

## What is stored

| Table | Content |
| --- | --- |
| `cases` | One row per vendor registration: status, whose turn it is, source, log |
| `rounds` | What was sent in each round, every step with its findings, the decision and the message |
| `documents`, `files` | Type, reading method, confidence, and the file under its SHA-256 fingerprint |
| `findings` | Every problem by code. The KPIs count from here |
| `vendors` | Approved vendors, with indexes on tax number, account and domain |
| `checks` | Answers of the providers, kept for 30 days |
| `messages` | Everything we told the vendor, and whether it was sent |
| `jobs` | The queue: waiting, running, done, failed, number of tries |

## Decisions behind it

- **The rules have no network and no database.** They can be tested alone, and a new country is one function.
- **All checks run before we answer.** The vendor gets one message with everything, not three in a row.
- **Pending has two sides.** "Pending on vendor" and "pending on us" are different work for different people.
- **No tip-off.** When fraud is likely, the sender gets a neutral answer. The reasons stay inside.
- **A scan that differs from the form goes to a person first.** The mistake may be ours.
- **Plain Node instead of a framework.** Six libraries in production: PDF reading, drawing, OCR with its language file, Postgres and mail.

## Privacy

Account numbers are masked in lists. The private link is a random 128-bit key. `KEEP_DAYS` deletes files after that time. OCR runs on our own server. Only AI reading, if it is switched on, sends a picture to another service.
