# 🌿 LekhaVaani – Voice-Based Accounting Assistant

> **"Your Shop Accounts, Just a Voice Away."**

LekhaVaani helps small shopkeepers, kirana store owners and street vendors in India maintain daily sales, customer credit and payment records using natural voice commands.

---

## ✨ Features

| Feature | Details |
|---------|---------|
| 🎙️ **Voice Commands** | Speak to record sales and payments in English, Hindi, Telugu, Tamil or Kannada |
| 📊 **Dashboard** | Today's sales, cash, credit, pending balances and weekly chart |
| 👥 **Customer Management** | Add, search, edit, delete customers; view full transaction history |
| 💳 **Transactions** | Cash sales, credit sales, partial/full payments with auto-balance calculation |
| 📈 **Reports** | Daily, weekly, monthly summaries + pending balance tracker |
| 🔊 **Text-to-Speech** | Spoken confirmations after every transaction |
| 💾 **Persistent Storage** | SQLite database — data survives server restarts |
| 🐳 **Docker ready** | One command to start everything |

---

## 🚀 Quick Start

### Option 1 — Docker (recommended)

```bash
# Clone / download the project
cd lekhavaani

# Build & start (seeds demo data automatically)
docker-compose up --build
```

Open **http://localhost:5000** in your browser.

---

### Option 2 — Local Development

**Prerequisites:** Node.js 18+

#### 1. Start the backend

```bash
cd server
npm install
node seed.js      # populate demo data (run once)
npm start         # starts on http://localhost:5000
```

#### 2. Start the frontend (new terminal)

```bash
cd client
npm install
npm start         # starts on http://localhost:3000
```

The React dev server proxies API requests to `http://localhost:5000`.

Open **http://localhost:3000** in your browser.

---

## 📁 Project Structure

```
lekhavaani/
├── server/                  # Node.js / Express backend
│   ├── index.js             # Express server entry point
│   ├── db.js                # SQLite schema & connection
│   ├── repositories.js      # Data access layer (customers, transactions)
│   ├── seed.js              # Demo data seeder
│   └── package.json
│
├── client/                  # React frontend
│   └── src/
│       ├── App.js           # Router & layout
│       ├── Layout.js        # Sidebar navigation
│       ├── api.js           # Fetch wrapper for all API calls
│       ├── utils.js         # Helpers: formatINR, parseVoiceCommand, speak…
│       ├── ToastContext.js  # Global toast notifications
│       ├── index.css        # Design system (all styles)
│       └── pages/
│           ├── Dashboard.js
│           ├── VoiceAssistant.js
│           ├── Customers.js
│           ├── Transactions.js
│           └── Reports.js
│
├── Dockerfile
├── docker-compose.yml
└── README.md
```

---

## 🎙️ Voice Command Examples

| You say | LekhaVaani does |
|---------|----------------|
| `Ravi bought groceries worth 250 rupees on credit` | Credit sale ₹250 for Ravi |
| `Priya paid 500 rupees` | Records payment of ₹500 from Priya |
| `Cash sale 300 rupees` | Records walk-in cash sale ₹300 |
| `Suresh ₹150 credit` | Credit entry ₹150 for Suresh |
| `Meena diya 200 rupees` | Records ₹200 payment from Meena |

**Before saving**, LekhaVaani always shows a confirmation screen where you can:
- Review and correct the parsed details
- Change the transaction type
- Link or change the customer
- Cancel the entry entirely

---

## 🌐 API Reference

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/api/customers` | List all customers (`?q=name` to search) |
| POST | `/api/customers` | Add a customer |
| GET | `/api/customers/:id` | Customer + full transaction history |
| PUT | `/api/customers/:id` | Update customer |
| DELETE | `/api/customers/:id` | Delete customer |
| GET | `/api/transactions` | List transactions (`?date=YYYY-MM-DD`) |
| POST | `/api/transactions` | Record a transaction |
| GET | `/api/reports/daily` | Daily summary (`?date=YYYY-MM-DD`) |
| GET | `/api/reports/weekly` | Last 7 days breakdown |
| GET | `/api/reports/monthly` | Month-wise totals |

---

## 🔒 Security Notes

- No credentials or API keys are stored in the codebase.
- The SQLite database file (`lekhavaani.db`) is excluded from version control via `.gitignore`.
- In production, serve behind HTTPS and restrict CORS origins in `server/index.js`.

---

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Frontend | React 19, React Router 6, Web Speech API |
| Backend | Node.js, Express 4 |
| Database | SQLite (via `better-sqlite3`) |
| Containerisation | Docker, Docker Compose |

---

## 🇮🇳 Built for India

LekhaVaani is designed with Indian small businesses in mind:
- Rupee (₹) formatting using Indian locale
- Indian language support for voice recognition
- Simple UI requiring no technical expertise
- Works on mobile and desktop browsers

---

*Made with ❤️ for Indian shopkeepers*
