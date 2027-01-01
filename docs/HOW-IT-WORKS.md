# How a vendor is checked

The same text as on the page "How it works" of the app.

From the form to the decision: what a vendor gives, how we know that it is right, where each thing happens, and which tools do it.

## What a vendor gives, and in which format

The vendor fills in the page Form for vendors or sends a mail with the documents. PDF or photo, up to 8 files of 15 MB. The form asks only for what this kind of vendor needs.

| What | Standard format | Who | How we check that it is right |
| --- | --- | --- | --- |
| GSTIN | 15 characters: 2 for the state, 10 for the PAN, 2 for the entity, 1 check character, 29 AAHCB4821K 1Z G | India | We calculate the check character. The state must fit the address. Then the GST register: is it active, and under which name? |
| PAN | 10 characters. The 4th letter says the type: C company, P person, F firm, AAHCB4821K | India. It is inside the GSTIN, so the card is optional. Without GST registration, the PAN and its card are enough, and a person confirms it | The type must fit the form. Card, company certificate and GSTIN must show the same PAN. Then the provider: is it valid, and whose is it? |
| GST certificate | Form GST REG-06 | India | We read GSTIN, legal name, trade name, type and address, and compare them with the form |
| Bank account | Account number and IFSC code (4 letters, a zero, 6 characters), or IBAN | Everybody | IBAN check digits or IFSC format. Then the bank: does the account exist, and under which name? |
| Cancelled cheque or bank letter | Shows holder, account number and bank code | Everybody | It must match the form and the answer of the bank. A letter may be 90 days old at most |
| Certificate of incorporation | From the company register. In India with a CIN of 21 characters | Companies | Same company name, same PAN as in the GSTIN |
| Insurance certificate | Public liability | Only for work at our sites | Same name, valid today |
| Tax number abroad | UK: GB and 9 digits. Germany: DE and 9 digits. USA: EIN with 9 digits | Vendors from these countries | Check digits, then the VAT register. For the USA no register is connected, so a person looks |
| Aadhaar | Not asked | Nobody | A business is identified by PAN, GSTIN and bank account. If somebody sends an Aadhaar card, it is recognised and deleted at once |

## Seven questions show if a vendor is legitimate

1. **Is everything there?** All fields, and the documents that this kind of vendor needs.
2. **Is each file what it claims to be?** The text inside decides, never the file name. A quotation called bank_letter.pdf is found.
3. **Can these numbers exist?** Check digits catch typing mistakes and invented numbers, before we pay for any check.
4. **Do the tax office and the bank confirm it?** A document can be forged. The source cannot. If the bank names another holder than the letter, the case stops.
5. **Do form and documents tell one story?** Names, numbers and dates are compared with each other. “Pvt Ltd” and “Private Limited” count as the same.
6. **Do we know something like this already?** Same tax number with a new bank account, an account of another vendor, a look-alike e-mail domain, a name on the watch list.
7. **Does it need judgement?** Then a person decides and writes down the reason. A number that nobody could confirm is never approved by itself.

## What happens where

| Where | Step | What happens | With |
| --- | --- | --- | --- |
| Browser | The form | The vendor types and attaches. Nothing is decided here. | HTML, CSS, JavaScript |
| Our server | Receive and store | The server looks at the first bytes of each file: only real PDFs and pictures pass. It stores everything first, then gives a case number and a private link. | Node.js, database |
| Our server | Queue | The case waits for a free worker. Eight run at the same time. What fails is tried again. | Table in the database |
| Our server | Read the documents | Text comes straight out of a PDF. Scans and photos go through OCR. In this demo no document leaves our server. | pdf.js, Tesseract OCR |
| Our server | Test the numbers | Check digits and formats of tax number, PAN and bank account. | Our own rules |
| Outside | Ask the source | PAN, GSTIN and bank account through a verification provider, EU VAT numbers through the register of the European Commission. Only the numbers are sent, not the documents. | Provider API. In this demo: a stand-in register |
| Our server | Compare and decide | More than 20 rules in a fixed order. Each one leaves a finding with a reason. | Our own rules |
| Browser | Answer | The vendor gets one message and a private page. The team sees every step, the cases and the KPIs. | Live from the server |

## Models and tools

| Job | What does it | AI? | Why this one |
| --- | --- | --- | --- |
| Text in PDFs | pdf.js | No | Exact and fast, about 10 ms a document |
| Scans and photos | Tesseract OCR with its English neural network model | Yes, for reading | Runs on our own server, costs nothing, and says how sure it is. Below 55% the document counts as not readable |
| Unknown layouts | Gemini Flash or Claude Haiku, with a key | Yes, for reading | Last resort, switched off in this demo. A person confirms a bank document that AI has read |
| Comparing names | Word by word text similarity (Jaro-Winkler) | No | From a 92% match it is the same name, from 75% a person looks |
| Decision | Fixed rules, see the page Rules | No | Same input, same result, and every result has a reason |
| Backend | Node.js 22, without a framework | No | One program for web server, queue and workers |
| Database | SQLite here, Postgres for daily use | No | The same code and the same tests on both |

## What is real in this demo, and what is not

- Real: form, e-mail and API intake, queue, reading, OCR, all rules, decisions, the vendor's page, database and KPIs.
- Stand-in: the tax offices and banks. They answer with invented records through the same interface as the real service. Mails are written, not sent.
