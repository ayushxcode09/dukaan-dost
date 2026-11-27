# Dukaan Dost — Your Shop, Simplified.
Local-first shop assistant for small Indian shopkeepers: udhaar khata, cash sales, inventory, history, and Hindi/Hinglish/English text or voice commands. All data stays in the browser (localStorage). No API keys, no backend, no LLM.

## Features
Dashboard (live stats, 7-day chart, low stock, top dues) · Udhaar Khata · Inventory · History · deterministic command parser with confirmation before saving · English/हिन्दी UI toggle · sample data / empty shop / JSON backup & restore.

## Run
`npm install && npm run dev` (http://localhost:5173) or `docker compose up --build` (http://localhost:8080). Tests: `npm test`.

## Voice
Uses the browser Web Speech API (works in Chrome/Edge; Brave often blocks the speech service). Text commands always work.
Examples: `Aaj 10000 rupaye ki sale hui hai` · `Ramesh ko 200 rupaye udhaar likho` · `Ramesh ne 100 rupaye de diye` · `Maggi ke 10 packet stock mein add karo` · `Ramesh ka kitna udhaar hai?`

## Screenshots
_Add screenshots here._

## Demo video
_Link placeholder._
