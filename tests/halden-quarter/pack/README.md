# Halden quarter test pack

Made-up data for testing Groundwork over one quarter (Tue 1 Sep to Mon 30 Nov 2026) at **Halden Abuja Office (TEST)**, the
Abuja office of Halden Group (business units Halden Cement, Halden Fertilizer, Halden Sugar). Every person, company, account and figure is invented.

## What is in it

- `week-01/` to `week-13/`, each with `finance/`, `idec/`, `federal/`, `nass/`: the files people send that week (folder = the week the file is sent).
- `manifest.json`: all 101 events in time order, for the replay script. Each event has who, when (+01:00), channel (WhatsApp or email), kind, the words they write, attachments (paths relative to this folder), the answer-key ids it carries and a note for the tester. Email events also point to an `.eml` with the attachments inside.
- `../answer-key.md`: every planted problem, the success measures, and the expected answers to the lead's questions.
- `*.transcript.txt` next to each voice note are for the key only. Do **not** send them to the product.

Weeks start on Monday: week 1 is 31 Aug to 6 Sep; week 13 is 23 to 29 Nov plus 30 Nov.

## Files

| Kind | Count |
|---|---:|
| `.csv` | 2 |
| `.eml` | 7 |
| `.jpg` | 33 |
| `.ogg` | 4 |
| `.pdf` | 5 |
| `.png` | 5 |
| `.transcript.txt` | 4 |
| `.xlsx` | 29 |

## Cast

| Key | Name | Role | Phone | Email |
|---|---|---|---|---|
| lead | Ebele Tamuno | Head of the Abuja office | +2347000100001 | ebele@halden-abuja.test |
| patience | Patience Okoro | Finance and admin | +2347000100002 | patience@halden-abuja.test |
| musa | Musa Bello | IDEC desk officer | +2347000100003 | musa@halden-abuja.test |
| chinedu | Chinedu Eze | Federal liaison officer | +2347000100004 | chinedu@halden-abuja.test |
| zainab | Zainab Yusuf | Federal liaison officer | +2347000100005 | zainab@halden-abuja.test |
| ibrahim | Ibrahim Danladi | National Assembly liaison officer | +2347000100006 | ibrahim@halden-abuja.test |
| abubakar | Abubakar Sani | Follow-up officer and finance reviewer | +2347000100007 | abubakar@halden-abuja.test |
| amal | Amal Haruna | Follow-up officer | +2347000100008 | amal@halden-abuja.test |
| cement | Tunde Adeyemi | Halden Cement contact | +2347000100009 | tunde@halden-cement.test |
| fertilizer | Ngozi Okafor | Halden Fertilizer contact | +2347000100010 | ngozi@halden-fertilizer.test |
| sugar | Garba Lawal | Halden Sugar contact | +2347000100011 | garba@halden-sugar.test |

## Regenerate

```
python3 tools/build_pack.py              # everything (voice notes use macOS `say` and ffmpeg)
python3 tools/build_pack.py --no-audio   # keep the existing voice notes
```

All figures come from `tools/data.py`; events and words from `tools/events.py`; file generators from `tools/files.py`; rendering helpers from `tools/render.py`.
Voice notes use English voices (Daniel, Reed, Tessa, Rocko); no Nigerian English voice is installed.
