# retirement-compass

**Retirement Compass**: a demo intermediary workbench for South African retirement and investment products. It helps a financial intermediary check client portfolios against **Regulation 28**, stress-test **living annuity** drawdowns and **fixed-term guarantees**, and produce an AI-assisted client review brief, with a simple compliance audit trail.

## Context
Built as an independent case study for the intermediary experience offered by **Glacier by Sanlam**: Regulation 28 checks, living annuity drawdown planning, fixed-term guarantees and a compliance audit trail. It is **not affiliated with, endorsed by or built with any assets of Glacier or Sanlam**.

> **Demo only.** All clients, figures and ID values are fictional. The FX rate is a fixed demo value. The "API health" latencies are simulated. The role switch and audit log are client-side only and are **not** real access control or a real audit trail.

## Features
- Reg 28 checker: equities, offshore, property and alternatives limits, plus an allocation-sums-to-100% check
- Living annuity projection in real terms (Fisher equation, fees, inflation) with sustainability verdicts
- Fixed-term guarantee maturity schedule
- AI review brief via a small backend proxy (the API key never reaches the browser; client names are not sent, only a reference ID)
- Compliance approval workflow and audit log (simulated)

## Tech stack
React 18, TypeScript, Vite, Tailwind CSS, lucide-react, Vitest. Flask for the AI proxy.

## Project layout
```
src/lib/finance.ts      Reg 28, living annuity and fixed-term calculations (typed, unit-tested)
src/lib/brief.ts        Browser client for the AI proxy
src/data/demoData.ts    Fictional demo clients and audit log
src/App.tsx             UI
server/app.py           Flask proxy that holds the AI API key
```

## Run it
```
npm install
npm test          # unit tests for the calculations
npm run dev       # http://localhost:5173
```

### Optional: enable the AI brief
```
cd server
python -m venv .venv
.venv\Scripts\activate
pip install -r requirements.txt
set GEMINI_API_KEY=your-key-here
python app.py
```
The dev server proxies `/api` to `http://127.0.0.1:5001`. Without a key, everything else works and the brief shows an error message.

## Security notes
- No API keys in the front-end code; the key is read from an environment variable on the server
- The proxy validates the prompt and returns generic errors
- Prompts use a client reference ID instead of a name
- Editable fields are clamped to their allowed ranges

## Known limitations
- Reg 28 caps and clause references should be verified against the current regulation text (for example the extra Africa allowance and the separate hedge fund / private equity limits)
- Roles, audit log and health panel are simulated; production needs server-side auth and an append-only audit store
- `App.tsx` is only loosely typed (non-strict TypeScript); the calculation modules are fully typed
- No live FX feed

## Licence
MIT
