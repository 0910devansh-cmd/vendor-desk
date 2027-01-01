# 10,000 documents a day

## Measured

`npm run load -- 10000` sends real PDFs over HTTP and compares every decision with the expected one. Result of 1 January 2027 on one machine with 2 processor cores, two readers and two OCR workers, SQLite, 3% of the vendors with a scan instead of a PDF ([raw numbers](load-test.json)):

| | |
| --- | --- |
| Vendors / documents | 3,425 / 9,995 |
| Time for all of them | 102 seconds (5,879 documents a minute) |
| Work for one vendor | 63 ms median, 264 ms for the slowest 5% |
| Wrong decisions | 0 |
| Failed jobs | 0 |
| Database afterwards | 92 MB |

10,000 documents a day are 7 a minute on average. Even if a whole day arrives within one hour, that is 167 a minute, about 3% of what was measured.

The verification answers came from the stand-in register inside the same machine. A real provider needs longer for each answer. That makes a single case slower, but 8 cases run at the same time, so at one second per answer there is still room for several hundred vendors a minute.

## If everything is a scan

OCR needs about 1 second a page and worker. 10,000 scanned pages are then about 10,000 seconds of work: under 3 hours with one OCR worker, about 42 minutes with four (`OCR_WORKERS=4`, needs 4 cores).

## What really becomes tight

1. **People.** 10,000 documents are about 3,400 vendors. If 5% of them need a person and each takes 3 minutes, that is 8.5 hours, one full-time colleague. With 20% it is four colleagues. That is why "decided without a person" is the first KPI. (3 minutes is an assumption.)
2. **Paid checks.** Three checks per Indian vendor are about 10,000 a day. The process asks only when the check digits are right, and it remembers every answer for 30 days, so nothing is paid twice.
3. **Limits of the provider.** An answer like "too many requests" or "bank offline" puts the case back into the queue. It is tried again after 4, 8 and 16 seconds, then a person gets it. It is never approved without an answer.
4. **Storage.** At 300 KB a document, 10,000 a day are 3 GB a day. Then the files move from the database to object storage. The database already knows each file only by its fingerprint, so only `files` in `server/work.js` changes. This step is not built.

## How it grows

| Load | Setup |
| --- | --- |
| Demo to some thousand a day | One machine, SQLite |
| 10,000 a day, must not stop | Two machines, one Postgres (`DATABASE_URL`). Every job goes to exactly one of them (`FOR UPDATE SKIP LOCKED`) |
| 100,000 a day | More machines of the same kind, object storage for files |

## What keeps it safe under load

- A submission is stored before anything is checked, so a crash loses nothing. Jobs that hang are freed after 10 minutes.
- The same submission twice within a day is one case. The same file is stored once.
- Two cases with the same new tax number at the same moment give one vendor, not two. The database enforces it.
- Visitors can send 40 submissions a minute, files up to 15 MB, only PDFs and pictures. The first bytes decide, not the file name.
