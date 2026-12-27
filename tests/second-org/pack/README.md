# Second-organisation test pack (hidden)

Made-up data for checking that Groundwork fixes generalise beyond the first pack. Keep it away from whoever builds fixes. Every person, company and figure is invented.

**Msingi Foods (TEST)**, operations: four depots (Nairobi, Nakuru, Kisumu, Mombasa). Monday 2 November to Sunday 29 November 2026, Africa/Nairobi (+03:00). People, roles and phone numbers come from `clientOrg` in `api/journey/sweep/the-five-orgs.json`.

## What is in it

- `week-01/` to `week-04/`, each with `stock/` and `spend/`: the files people send that week.
- `manifest.json`: all 31 events in time order, in the same format as the first pack, plus `lead_questions` (asked after the last event). Email events point to an `.eml` with the attachments inside.
- One voice note is given as a transcript only (`voice_note.audio = true`). Build the `.ogg` with `--audio` if the run needs real audio. Do **not** send the transcript to the product.
- `../answer-key.md` and `../facts.json`: the planted problems, expected answers and checker facts.

## Files

| Kind | Count |
|---|---:|
| `.jpg` | 4 |
| `.pdf` | 3 |
| `.xlsx` | 5 |
| `.eml` | 13 |

## Cast

| Key | Name | Role | Phone | Email |
|---|---|---|---|---|
| lead | Baraka Mutua | Head of operations (lead of both check-ins) | +254700100003 | baraka@msingi.test |
| kito | Kito Dube | Depot supervisor, Nakuru | +254700100009 | kito@msingi.test |
| lerato | Lerato Nkosi | Logistics officer (Kisumu and Mombasa) | +254700100010 | lerato@msingi.test |
| tobi | Tobi Adeyemi | Engineer (no WhatsApp, email only) | none | tobi@msingi.test |
| imani | Imani Hassan | Operations analyst (new) | +254700100012 | imani@msingi.test |
| fatuma | Fatuma Bello | Finance officer | +254700100013 | fatuma@msingi.test |
| sokoware | Wanjiru Kariuki | Accounts, Sokoware Ltd (TEST), maker of the old StockPro system | none | wanjiru@sokoware.test |
| ledgerline | Owen Mutiso | Project manager, Ledgerline Systems (TEST), maker of the new stock system | none | owen@ledgerline.test |

## Regenerate

```
python3 tests/second-org/tools/build_pack.py
python3 tests/second-org/tools/build_pack.py --audio   # also the voice note (.ogg)
```
