# CurrencyAPI Argentina Fullstack

A complete Full Stack solution built with **Python (FastAPI)** and **React (TypeScript)** to track Argentine currency exchange rates (Official, Blue, MEP, CCL and more), explore historical prices, and perform universal conversions.

![FastAPI](https://img.shields.io/badge/FastAPI-005571?style=for-the-badge&logo=fastapi)
![Python](https://img.shields.io/badge/python-3670A0?style=for-the-badge&logo=python&logoColor=ffdd54)
![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-007ACC?style=for-the-badge&logo=typescript&logoColor=white)
![Vite](https://img.shields.io/badge/Vite-B73BFE?style=for-the-badge&logo=vite&logoColor=FFD62E)
![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg?style=for-the-badge)

## 🚀 Features

### Backend (Python)
- **Real-time Rates**: Live buy/sell prices for every dollar type and for EUR, BRL, CLP and UYU via [dolarapi.com](https://dolarapi.com).
- **Historical Analysis**: Average, min, max and the daily series over any range within the **last 4 years**, via [argentinadatos.com](https://argentinadatos.com). History is cached in memory for 1 hour per dollar type.
- **Universal Converter**: Converts between ARS, USD, EUR, BRL, CLP and UYU, using the chosen dollar type for USD legs.
- **Friendly aliases**: `mep` → `bolsa`, `ccl` → `contadoconliqui`, accepted everywhere.
- **Clear errors**: `422` for invalid input, `404` when there's no data, `502`/`504` when an upstream service fails or times out.
- **Async Core**: Shared `httpx` client for non-blocking performance.

### Frontend (React + TS)
- **Global dollar type**: Pick Oficial, Blue, MEP, CCL, etc. once; every view uses it (remembered between visits).
- **Rates dashboard**: Highlighted card for the selected dollar, plus every type with its gap against the official rate.
- **Historical chart**: Presets (1M to 4A) or a custom range, key stats and a lightweight SVG chart with tooltip and keyboard navigation.
- **Live converter**: Converts as you type (accepts `1.500,50`), showing the unit rate used.
- **Light / dark theme**, responsive layout, accessible tabs and controls, subtle animations that respect *reduced motion*.

## 🛠️ Tech Stack

* **Backend:** FastAPI, Python 3.10+, httpx, Uvicorn, Pytest.
* **Frontend:** React 19, TypeScript, Vite, plain CSS (design tokens), Vitest + Testing Library. No chart/UI libraries.

---

## ⚙️ Setup & Installation

This project is organized as a **Monorepo**:
* `/backend`: Python API
* `/frontend`: React Application

### 1. Clone the repo
```bash
git clone https://github.com/gafederico/currency-api-arg.git
cd currency-api-arg
```

### 2. Backend Setup

```bash
cd backend
python -m venv .venv

# Activate Virtual Environment
# Windows:
.venv\Scripts\activate
# Linux/macOS:
source .venv/bin/activate

# Install Dependencies
pip install -r requirements.txt
```

### 3. Frontend Setup

Open a new terminal in the root folder:

```bash
cd frontend
npm install
```

The frontend calls the API at `http://127.0.0.1:8000` by default. To point it elsewhere, copy `frontend/.env.example` to `frontend/.env.local` and set `VITE_API_URL`.

---

## 🏃 Running the App

You need to run both the backend and frontend terminals simultaneously.

### Terminal 1: Backend API

```bash
cd backend
# Runs on http://127.0.0.1:8000
uvicorn main:app --reload
```

### Terminal 2: Frontend Client

```bash
cd frontend
# Runs on http://localhost:5173
npm run dev
```

Visit **`http://localhost:5173`** to use the application.

---

## 📖 API Documentation

The API provides auto-generated documentation via Swagger UI at `http://127.0.0.1:8000/docs`.

**Dollar types:** `oficial`, `blue`, `bolsa` (alias `mep`), `contadoconliqui` (alias `ccl`), `mayorista`, `cripto`, `tarjeta`. Case-insensitive.

### GET `/current`

Returns current rates.

* `type`: (Optional, default `oficial`) A dollar type, or a currency: `eur`, `brl`, `clp`, `uyu`.
* **Tip:** Use `type=usd` to get **all** dollar rates at once.

### GET `/average`

Returns stats for a date range (only the **last 4 years** are available).

* `dateStart`: (Required) `YYYY-MM-DD`. Must not be older than 4 years.
* `dateEnd`: (Required) `YYYY-MM-DD`. Must be on or after `dateStart`.
* `type`: (Optional, default `oficial`) Dollar type.

```json
{
  "average": 1475.65,
  "days": 366,
  "type": "oficial",
  "min": 1380.0,
  "max": 1570.0,
  "series": [{ "date": "2025-11-16", "value": 1420.0 }, "..."]
}
```

### GET `/convert`

Universal currency converter (goes through ARS: the origin is sold at its buy price, the target is bought at its sell price).

* `amount`: Number greater than 0.
* `origin` / `target`: `ARS`, `USD`, `EUR`, `BRL`, `CLP`, `UYU`.
* `dollar_type`: (Optional, default `oficial`) Dollar type used for USD legs.

```json
{ "from": "100.0 USD", "to": "152500.0 ARS", "result": 152500.0, "using_dollar_type": "oficial" }
```

---

## 🧪 Testing

### Backend

Most tests are integration tests that call dolarapi.com and argentinadatos.com, so they need an internet connection. Validation, cache and error-handling tests mock the upstream services.

```bash
cd backend
pip install pytest
pytest -s
```

### Frontend

Unit and component tests with Vitest + Testing Library (no backend needed; the API is mocked).

```bash
cd frontend
npm test            # single run
npm run test:watch  # watch mode
npm run lint
```
