# CarePath AI

A mobile web app for the moment something hurts and you don't know what to do about it. You describe the symptom, point to it on a body map, answer nine questions and get an urgency level with the reasons behind it.

> **This is a portfolio demo, not medical advice.** It sorts answers with fixed rules. It doesn't use an AI model, no clinician has reviewed it, and it must not be used to make decisions about anyone's health. In an emergency, call your local emergency number.

## What works

- Symptom input by text, voice (in browsers that support it) or suggested chips
- Tappable body map
- Nine-question interview that stops and shows emergency help as soon as a warning sign appears
- Four urgency levels, each with its reasons
- A report you can print, save as PDF or share
- Links to real nearby care in Google Maps
- Larger text, reduced motion and high contrast
- Installs to the home screen and opens offline

## Privacy

There is no server, account or tracking. Checks are stored only in the browser on the device, and Settings can delete them. Voice input may send audio to the browser's own speech service.

## Files

| File | What it does |
| --- | --- |
| `index.html` | The page that loads the app |
| `styles.css` | Colours, type and layout |
| `app.js` | Screens, interview and saved data |
| `triage.js` | The rules behind the urgency level |
| `sw.js` | Offline support. Change `VERSION` after each update |
| `manifest.webmanifest`, `icons/` | Name and icons for the installed app |
| `fonts/` | Inter, under the SIL Open Font License |

## Where the warning signs come from

The rules are a simplified reading of public guidance, and they pick the more urgent level when in doubt.

- [MedlinePlus: Recognizing medical emergencies](https://medlineplus.gov/ency/article/001927.htm)
- [NHS: Chest pain](https://www.nhs.uk/symptoms/chest-pain)
- [NHS: Stomach ache](https://www.nhs.uk/symptoms/stomach-ache/)

## Design

Designed in Figma by Hyeryn as a solo UI/UX project, July 2026.
