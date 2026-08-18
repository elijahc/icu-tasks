# ICU Tasks

A small local-first ICU census and task tracker.

## Run

Open `index.html` directly in a browser, or run the tiny Node server:

```sh
npm start
```

Then visit:

```text
http://127.0.0.1:4173
```

Routes:

- `/` opens the task board.
- `/cover` opens the dense cover sheet.
- `/json` opens JSON mode for room-level patient files.

## JSON Mode

JSON mode is a landscape-oriented dashboard for one JSON file per room. The left rail lists scaffolded rooms `256` through `265`; selecting a room loads `patient-json/<room>.json`, renders a read-focused patient dashboard, and keeps a collapsed raw JSON editor available on the far right.

Seed room files live in `patient-json/`. The current scaffold uses:

```json
{
  "room": "256",
  "label": "Room 256",
  "acuity": "Watcher",
  "tags": [],
  "ioGoal": "",
  "ioReadings": [],
  "summary": "",
  "tasks": [],
  "createdAt": "2026-08-18T00:00:00.000Z",
  "updatedAt": "2026-08-18T00:00:00.000Z"
}
```

## Notes

Task board data is stored in the browser with `localStorage`. The home page includes structured editing for patient name, room, acuity, IO goal, and special tags. Use the export/import buttons for backups. JSON mode writes room files through the local Node server, so saving raw JSON edits requires `npm start`. Avoid patient-identifying details on shared devices.
