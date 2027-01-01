# Vendor desk

A company cannot pay a new vendor before somebody has checked who it is. This system does that check. A submission goes in, and one of three answers comes out: **approved**, **pending** or **rejected**, always with the reasons and a ready message to the vendor.

It is a running system, not a mockup: a public form, e-mail and API intake, OCR, verification of tax number, PAN and bank account, a queue, a database, a private page for the vendor, a dashboard and KPIs.

## Run it

```bash
npm ci
npm start        # http://localhost:8080
```

Node 22.13 or newer is all it needs. No key, no account, no second service. `docker compose up` starts it with Postgres instead of SQLite.

| Page | For whom |
| --- | --- |
| `/` | The team: new run, cases, KPIs, vendors, connections, rules |
| `/apply` | The form for new vendors |
| `/v/<key>` | The private page of one vendor: what is missing, upload only that |

## What happens to a submission

```mermaid
flowchart LR
  F[Form link] --> Q
  M[E-mail] --> Q
  A[API, CSV list] --> Q
  Q[(Queue)] --> R[Read documents<br/>text, OCR, AI]
  R --> N[Validate numbers<br/>check digits]
  N --> S[Verify at the source<br/>PAN, GSTIN, VAT, bank]
  S --> C[Compare form<br/>and documents]
  C --> K[Check known vendors]
  K --> D{Decide}
  D -->|all good| OK[Approved<br/>vendor number]
  D -->|vendor can fix it| V[Pending on vendor<br/>one message, private link]
  D -->|needs judgement| U[Pending on us<br/>a person decides]
  D -->|something stops it| X[Rejected]
  V -->|sends only what is missing| Q
```

Rules decide. OCR and AI only read. People handle what needs judgement. So every result can be explained, and the same input always gives the same result.

## The edge cases, and why these

| Case | What is special | Result |
| --- | --- | --- |
| Messy but honest | Swapped digits in the VAT number, a quotation named `bank_letter.pdf`, expired insurance | Pending on vendor. One message with all three points, then approved in round two |
| Known vendor, new bank | Every document is fine. Only our own vendor list shows that somebody redirects a known vendor's money | Rejected, with a neutral answer and an internal note |
| Forged bank letter | Form and documents agree. Only the bank knows that the account belongs to somebody else | Rejected |
| Bank account abroad | A German company with an account in Lithuania: an online bank or fraud | Pending on us. A person decides and has to give a reason |

Also prepared: a sole proprietor whose account is in the owner's name, and a bank letter that is only a crooked photo.

## The questions a company asks

**What does a vendor give, how do we know it is right, and where does each thing happen?** One page answers it: [docs/HOW-IT-WORKS.md](docs/HOW-IT-WORKS.md), in the app under "How it works".

**Can it take 10,000 documents a day?** Yes. In the load test one machine with 2 processor cores took 102 seconds for 9,995 documents from 3,425 vendors. Every one of the 3,425 decisions was the expected one. Details and the real bottlenecks: [docs/SCALE.md](docs/SCALE.md).

**How are documents read?** First the text inside the PDF (about 10 ms), then OCR on our own server for photos and scans (about 1 second a page), then AI if a key is set. What nobody can read is asked for again. Nothing is guessed.

**How are PAN, GSTIN and the bank account verified?** First the check digits, which cost nothing. Then the source is asked through a provider: is the PAN valid, is the GSTIN active, and under which name does the bank keep this account? See [docs/VERIFICATION.md](docs/VERIFICATION.md).

**Where is the data?** In one database: SQLite in a single file, or Postgres when `DATABASE_URL` is set. See [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

**How do we know that it works?** Six numbers with targets, counted live from the database: [docs/KPIS.md](docs/KPIS.md).

## Send something in

```bash
# form or any program
curl -F legalName="Acme Ltd" -F country=GB -F files=@vat.pdf -F files=@bank.pdf http://localhost:8080/api/submissions

# a list: every vendor gets a private link to finish the registration
curl -H 'content-type: text/csv' --data-binary @vendors.csv http://localhost:8080/api/intake/csv
```

E-mail arrives at `/api/intake/email` in the inbound format of Postmark. The documents fill the form, and the vendor is asked only for the rest.

## Tests

```bash
npm test                 # 45 tests, the whole process once on SQLite and once on Postgres
npm run load -- 10000    # 10,000 real PDFs over HTTP, every result checked
npm run samples          # writes the sample documents to samples/
```

## Assumptions and limits

- All vendors, banks and documents are invented. Every sample document is marked as a sample.
- In the demo, a stand-in register answers for the tax offices and banks. It speaks the same interface as the real services, so a key switches the real ones on. The live services themselves were not called, because that needs a contract.
- Aadhaar is not asked. If somebody sends a card, it is recognised and deleted at once, and no number is read from it.
- An Indian vendor without GST registration gives the PAN and its card instead. The PAN is verified, and a person confirms the case.
- OCR reads printed English. Handwriting and other scripts go to AI or back to the vendor.
- Documents are kept in the database. Above some 100,000 documents they belong in object storage.
- One password protects the desk (`DESK_PASSWORD`). Single sign-on and roles are not built.

## Where is what

```
core/rules.js        every check and the decision, no network, no database
core/documents.js    sample documents and prepared vendors
server/index.js      pages, API, connectors, live view
server/work.js       queue, rounds, reminders, retries
server/reader.js     PDF text, OCR, AI
server/verify.js     PAN, GSTIN, VAT and bank checks through providers
server/db.js         SQLite and Postgres behind one door
server/kpi.js        the numbers
web/                 desk, vendor form, vendor page
```

How to put it online in five minutes: [docs/DEPLOY.md](docs/DEPLOY.md).

## License

Open source under the [MIT License](LICENSE). The libraries it uses are open source too: pdf.js and Tesseract.js (Apache 2.0), node-postgres, Nodemailer and @napi-rs/canvas (MIT or MIT-0).
