<div align="center">

<img src="assets/avatar.png" width="170" alt="Global Peace Dashboard avatar" style="border-radius: 50%; border: 3px solid #1e293b; box-shadow: 0 0 32px rgba(56, 189, 248, 0.15);" />

# 🚀 CyberShield – AI Scam Protection System

**Proactive, real-time scam detection—before money leaves your account.**

<br />
<img src="assets/dashboard-badge.png" width="420" alt="CyberShield Dashboard Badge" style="border-radius: 18px; border: 2px solid #1e293b; box-shadow: 0 0 24px rgba(56, 189, 248, 0.12);" />

<br />

[![React](https://img.shields.io/badge/React-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-646CFF?style=for-the-badge&logo=vite&logoColor=white)](https://vitejs.dev/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-38B2AC?style=for-the-badge&logo=tailwind-css&logoColor=white)](https://tailwindcss.com/)
[![Flask](https://img.shields.io/badge/Flask-000000?style=for-the-badge&logo=flask&logoColor=white)](https://flask.palletsprojects.com/)
[![Python](https://img.shields.io/badge/Python-3776AB?style=for-the-badge&logo=python&logoColor=white)](https://www.python.org/)
[![Groq](https://img.shields.io/badge/Groq_LLaMA_3-FF6B35?style=for-the-badge)](https://groq.com/)

[![License](https://img.shields.io/badge/License-MIT-22c55e?style=for-the-badge)](LICENSE)
[![Repo](https://img.shields.io/badge/GitHub-cybershield-181717?style=for-the-badge&logo=github)](https://github.com/atharvachaudhari1/cybershield)

<br />

</div>

---

## 🧠 Problem Statement

India has seen a sharp rise in **digital fraud**—especially **“digital arrest”** scams where criminals impersonate police, CBI, or banks. Victims get urgent calls or messages: verify KYC, share OTPs, or **transfer money** to “safe” accounts. By the time someone realizes it is fake, the transfer is gone.

Most people only learn after the damage. There is little **proactive, real-time** help at the moment someone reads a suspicious chat or answers a strange call.

---

## 💡 Solution

**CyberShield** is a full-stack, AI-assisted guardrail. It analyzes messages **as you type or paste them**, scores risk with **keyword logic + LLM reasoning (Groq / LLaMA 3)**, and surfaces **clear alerts**—so users pause **before** they share OTPs or send money.

Think of it as **real-time protection** with a **hackathon-ready** demo: a polished dashboard, a **WhatsApp-style simulator** for judges, and simulated voice / privacy modules that show where the product goes next.

---

## ✨ Features

| Module | What it does |
|--------|----------------|
| **Chat Shield** | NLP-style analysis: risk score, AI explanation, **red highlights** on scam-related terms. |
| **WhatsApp mock UI** | Realistic chat chrome—**no real WhatsApp API**. One tap inserts a demo scam line and runs analysis. |
| **Voice Shield** | **Simulated** “AI-generated voice probability” for incoming-call demos. |
| **Privacy Shield** | **Static** exposure checklist (MVP) with risk % and issue list. |
| **Panic Mode** | One-tap **emergency** UI flow for demos (education / simulation only). |
| **Dashboard** | Unified **system status**, overall risk feel, and entry points to every shield. |

---

## 🏗️ Tech Stack

| Layer | Choices |
|--------|---------|
| **Frontend** | React 18, **Vite**, **Tailwind CSS**, React Router, Axios |
| **Backend** | **Python Flask**, REST JSON APIs, **Flask-CORS** |
| **AI** | **Groq** OpenAI-compatible API (**LLaMA 3** family); graceful fallback if no key |
| **Deployment** | Frontend: Vercel / static host · Backend: Render, Railway, or similar |

---

## ⚙️ How It Works

1. The user opens **Chat Shield** (or triggers **Simulate Scam** in the mock WhatsApp UI).  
2. The browser sends the text to **`POST /api/chat/analyze`**.  
3. The Flask service runs **keyword-based scoring** and calls **Groq** for a short, actionable explanation.  
4. The UI shows **risk %**, **matched terms** (highlighted), and a **high-risk banner** when the score crosses the threshold.  
5. **Voice** and **privacy** routes return **demo data** for the hackathon storyboard.

```text
User message → Flask API → scam_logic + Groq → risk score + analysis → alert UI
```

---

## 📱 Demo Flow (for judges)

1. Open the app → **Dashboard** — point out overall posture and shield status.  
2. Go to **Chat Shield** → show the **WhatsApp-style** layout.  
3. Tap **Simulate Scam Message** → watch **risk spike**, **red banner**, and **keyword highlights**.  
4. Read the **AI explanation** from Groq (or fallback copy without a key).  
5. Open **Voice Shield** → **Incoming Call** → show **simulated AI voice probability**.  
6. Run **Privacy Shield** → **Scan** → show static risk and issues.  
7. Return to **Dashboard** → **Panic Mode** → walk through the **emergency demo** messaging.  

**Pitch line:** *“We detect coercion and impersonation patterns before the victim completes a transfer—not after.”*

---

## 🧪 API Endpoints

Base URL (local): `http://127.0.0.1:5001` (default port; configurable via `PORT` in `.env`).

| Method | Path | Purpose |
|--------|------|---------|
| `POST` | `/api/chat/analyze` | Body: `{ "text": "..." }` → `risk_score`, `analysis`, `matched_keywords`, `high_risk` |
| `GET` | `/api/voice/analyze` | Simulated `ai_probability` (integer %). |
| `GET` | `/api/privacy/scan` | Static `risk_score` + `issues[]` (MVP). |
| `GET` | `/api/health` | Quick health check + whether `GROQ_API_KEY` is set. |

---

## 🖥️ Setup Instructions

### Prerequisites

- **Node.js** (LTS) and npm  
- **Python 3.10+**  
- A **Groq API key** ([Groq Console](https://console.groq.com/)) — optional; app runs in demo mode without it  

### Backend

```bash
cd backend
python -m pip install -r requirements.txt
cp .env.example .env   # Windows: copy .env.example .env
# Edit .env: set GROQ_API_KEY=... and optionally PORT=5001
python app.py
```

Server listens on **`PORT`** (default **5001**). On some Windows setups port **5000** is blocked—we default to **5001**.

### Frontend

```bash
cd frontend
npm install
npm run dev
```

Open the URL Vite prints (usually **http://localhost:5173**). Dev server **proxies `/api`** to the Flask host/port in `vite.config.js`—keep backend URL in sync if you change ports.

### Production API URL

Set **`VITE_API_BASE`** (e.g. `https://your-api.onrender.com/api`) if the frontend is not served with a proxy.

---

## 🚧 Limitations (honest)

- **No real WhatsApp (or messaging platform) integration**—the UI is a **simulation** for demos and UX testing.  
- **Voice “detection”** is **randomized / simulated**, not audio ML.  
- **Privacy scan** returns **static MVP data**, not a live OS or account audit.  
- **Panic mode** is a **UI demonstration**, not a production emergency service.  

---

## 🔮 Future Scope

- **Real** channel integrations (WhatsApp Business API where allowed, SMS, email).  
- **On-device** or edge models for lower latency and privacy.  
- **Bank / UPI** fraud signals and issuer APIs (where available and compliant).  
- **National / institutional** fraud reporting APIs and shared blocklists.  
- Continuous training on **localized** scam phrases and new modus operandi.  

---

## 👥 Team

CyberShield is built as a **hackathon MVP**. Present **names, roles, and institution** on your slide deck or video walkthrough; keep this README focused on the product and how to run it.

**Repository:** [github.com/atharvachaudhari1/cybershield](https://github.com/atharvachaudhari1/cybershield)

---

## 📄 License

This project is licensed under the **MIT License** — see the [`LICENSE`](LICENSE) file for details.

---

<div align="center">

<sub>Built for judges who care about **proactive detection**, **real-time UX**, and honest scope · Stay safe online 🛡️</sub>

</div>
