# Verification of tax number, PAN and bank account

Three levels, from free to paid. A later level is asked only if the earlier one is fine.

| Level | Question | How |
| --- | --- | --- |
| 1. Check digit | Can this number exist? | Own rules: GSTIN, UK VAT, German VAT ID, IBAN, IFSC format, US routing number |
| 2. Documents | Do form, certificate and bank letter say the same? | Comparison of names, numbers and dates |
| 3. Source | What do the tax office and the bank say? | Provider, see below |

## PAN card and GSTIN

- Characters 3 to 12 of a GSTIN are the PAN. So every GSTIN gives us the PAN to verify, even without the card.
- The fourth letter of the PAN says what the vendor is: C is a company, P a person, F a firm. It has to match the form.
- The first two digits of the GSTIN are the state. It has to match the address.
- If the vendor sends a photo of the PAN card, OCR reads it. The number has to be the PAN inside the GSTIN, and the name has to match.
- The provider then says whether the PAN is valid and the GSTIN active, and under which name.

## Documents it knows

GST certificate (Form GST REG-06), certificate of incorporation with CIN, cancelled cheque or bank letter, PAN card, VAT certificates, insurance certificate. An Aadhaar card is recognised and deleted at once.

## Bank account

A letter can be forged, so the letter is not enough. The provider asks the bank for the name on the account (name check, with or without a 1 rupee transfer). This name is compared with the letter:

- same name: confirmed
- similar name: a person looks
- other name: stopped as possible forgery, with a neutral answer to the sender

For IBAN accounts the same question goes to the payee check of the bank.

## Providers

| Check | Adapter | Switch on with |
| --- | --- | --- |
| PAN, GSTIN, Indian bank account | Cashfree Verification Suite: `/pan`, `/gstin`, `/bank-account/sync` | `CASHFREE_CLIENT_ID`, `CASHFREE_CLIENT_SECRET`, `CASHFREE_ENV` |
| VAT in the EU | VIES of the European Commission, free | `VIES_LIVE=1` |
| UK VAT | HMRC, so far only in the demo register. Live, a person looks | – |
| IBAN accounts | Payee check of your bank | `PAYEE_BASE`, `PAYEE_TOKEN` |

Without keys the demo register answers (`server/demo-register.js`). It has invented records and the same interface. The adapters are written after the public documentation of the providers and tested against the demo register. Before going live, run them once against the test environment of the provider. Cashfree also wants the address of the server on its allow list.

## When there is no answer

Two quick tries, then the case goes back to the queue, up to four rounds. After that a person gets it with the note which check is missing. No answer never means yes.
