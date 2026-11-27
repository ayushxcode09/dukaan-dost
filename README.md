# 🏪 Dukaan Dost — Your Shop, Simplified.

A voice-first business assistant for small Indian shopkeepers. Manage udhaar, sales and stock by speaking in **Hindi, Hinglish or English**.

Built for the **SCALER × Wispr Flow Build for Bharat** hackathon, Round 2.

## Problem statement
Many small shopkeepers run their business from memory and paper notebooks. Complicated, English-only software that needs typing doesn't fit their day. Udhaar gets forgotten, totals are hard to check and stock runs out unnoticed. Dukaan Dost lets them just say what happened, check it, and confirm.

## Features
- **Dashboard:** today's sales, outstanding udhaar, customers, low stock, 7-day sales chart, highest dues, recent transactions.
- **Udhaar khata:** add, edit, delete and search customers; udhaar, partial and full payments; customer-wise history.
- **Sales:** multi-product bills or a quick amount; cash/UPI or udhaar; automatic totals and stock deduction; edit and delete; search and date filters.
- **Inventory:** add, edit and delete products; stock updates; low-stock thresholds and alerts.
- **History:** sales, udhaar, payments and stock updates, filtered by date, type or text.
- **Voice assistant:** speech input, text fallback, Hindi script support, optional spoken replies, confirmation before every change.
- **Hindi / English** interface, remembered between visits.
- Data saved in the browser, with a JSON backup download.

### Safety rules for money
- Amounts are stored as whole paise, avoiding rounding errors.
- Voice commands never save until you press **Yes, confirm**.
- Unclear commands are rejected: two amounts, "don't"/"nahi", past dates, similar customer names, or unclear money direction.
- A new customer named in an udhaar command is created only after a confirmation that flags them as new.
- A customer's overall balance cannot go below zero, and stock cannot go below zero.
- Customers with transactions cannot be deleted.
- Editing an old sale keeps its original prices.

## Technology stack
React 19, Vite, JavaScript, plain CSS, localStorage, Web Speech API, Node's built-in test runner, Docker with nginx. The command parser is rule-based and local. No AI API, API key or `.env` file is needed.

## Installation
Requires Node.js **22.12 or newer**.

```bash
npm ci
npm run dev
```
Open the address shown (normally http://localhost:5173).

```bash
npm test          # unit tests
npm run build     # production build
npm run preview   # serve the build (normally http://localhost:4173)
```

## Docker
Start Docker Desktop, then run:

```bash
docker compose up --build
```
Open **http://localhost:8080**. Stop with `Ctrl+C`, then `docker compose down`. If port 8080 is busy, change `"8080:80"` in `docker-compose.yml`.

Each address (5173, 4173, 8080) has its own separate browser data.

## Usage examples
The app starts with clearly labelled sample data. Press **Start with my own shop** to clear it.
Press **🎤 Bolo**, then speak or type:

| Command | What happens |
|---|---|
| Ramesh ko 200 rupaye udhaar likh do | Adds ₹200 udhaar (after confirmation) |
| Ramesh ne 100 rupaye de diye | Records ₹100 payment |
| Ramesh ne poora udhaar chuka diya | Settles the full balance |
| Aaj 500 ki sale hui | Records a ₹500 cash sale |
| 2 Maggi bechi | Sells 2 packets and reduces stock |
| Maggi ke 10 packet stock mein add karo | Adds stock |
| Ramesh ka kitna udhaar hai? | Shows the balance |
| Aaj ki total sale kitni hai? | Shows today's sales |
| Maggi ka stock kitna bacha hai? | Shows remaining stock |
| Add customer Suresh | Adds a customer |
| रमेश को 200 रुपये उधार लिख दो | Same as the first command, in Hindi script |

For names or products spoken in Hindi, add the Hindi spelling in **Other names** when creating them. Automatic transliteration doesn't catch every spelling.

## Project structure
```
dukaan-dost/
├── src/
│   ├── lib/
│   │   ├── store.js       # business rules and calculations
│   │   ├── parser.js      # voice/text command parser
│   │   ├── text.js        # Hindi transliteration and tokenizing
│   │   ├── assistant.js   # answers, previews, confirmed actions
│   │   ├── i18n.js        # English and Hindi text
│   │   └── seed.js        # sample data
│   ├── components/        # VoiceAssistant, SaleForm, tables, filters, chart
│   ├── pages/             # Dashboard, Customers, Sales, Inventory, History
│   ├── App.jsx            # layout and navigation
│   ├── useStore.js        # localStorage persistence
│   ├── context.js, main.jsx, styles.css
├── tests/                 # business-rule and parser tests
├── public/favicon.svg
├── Dockerfile, docker-compose.yml, nginx.conf, .dockerignore
└── index.html, package.json, package-lock.json, vite.config.js
```

## Known limitations
- Speech recognition depends on the browser. Use Chrome or Edge; it may need internet, and audio may be processed by the browser vendor's speech service. Text commands are processed locally.
- The parser understands common phrasings, not any sentence. Voice handles one action at a time; use the forms for multi-product, udhaar or past-dated sales.
- Data lives in one browser on one device. There is no login, encryption or cloud sync. The backup can be downloaded, but there is no in-app restore yet.
- Balance checks use the overall total, not the order of back-dated entries.
- Record each credit sale once: as a sale "On udhaar" (counts in sales and udhaar), not also as a separate udhaar entry.
- No GST, invoices or profit reports.
- Typed data (names, products, notes) is not translated.
