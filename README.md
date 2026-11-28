# 🧠 CODE WARS

**CODE WARS** is a real-time competitive programming platform where users can participate in live debugging contests, improve their coding skills, and climb the leaderboard. It features secure user authentication, interactive battle modes, real-time code evaluation, and performance insights.

---

## 🚀 Features

- 🔐 **User Authentication & Authorization**
  - JWT-based authentication
  - Separate roles for Users and Admins

- ⚔️ **Battle Modes**
  - 1v1 Debugging Battles
  - Solo Debug Practice
  - Timed Code Fix Challenges

- ⚡ **Real-time Problem Solving**
  - Socket.io-powered live code submission and opponent tracking
  - Real-time score updates

- 🛠️ **Admin Panel**
  - Manage users and problems
  - Track platform activity

- 📊 **Leaderboard System**
  - Live global and mode-specific rankings
  - Scoring system based on performance

- 🤖 **AI assistant**: Gemini-powered voice assistant, proxied through the backend

---

## 🧩 Tech Stack

| Part | Stack |
| --- | --- |
| Runtime | **Node.js 26** (see `.nvmrc` in each package) |
| Backend (`backend-cdb`) | Express 5, MongoDB with Mongoose 9, Socket.IO 4, JWT, express-validator, Helmet, express-rate-limit, winston, `@google/genai` |
| Code sandbox | Each submission runs in its own child process under Node's permission model (it can read only vm2, not `.env` or the app; no child processes; empty env; 64 MB heap), inside a vm2 `VM` per test with a CPU timeout, a 15 s total budget, one run per user at a time and a bounded queue |
| Frontend (`frontend-cdb`) | React 19, Vite 8, Tailwind CSS 4, React Router 7, Monaco editor, socket.io-client |
| Quality | ESLint 10, Vitest 5, TypeScript type-checking of the JavaScript (`checkJs`), git pre-commit hook |

Both packages are plain JavaScript (ES modules). TypeScript is used only to type-check them (`npm run typecheck`); nothing is compiled.

---

## 🛠️ Setup

**Requirements:** Node.js 26 (`nvm use` picks it up from `.nvmrc`) and a MongoDB database (MongoDB Atlas or local).

```bash
git clone https://github.com/KaranChavda511/CDB-A-Competitive-Coding-Platform.git
cd CDB-A-Competitive-Coding-Platform
```

### Backend

```bash
cd backend-cdb
npm install
cp .env.example .env      # then fill in MONGO_URI and JWT_SECRET (required)
npm run dev               # http://localhost:2001 (restarts on changes in src/)
```

`.env` is read natively by Node (`process.loadEnvFile`); real environment variables take precedence over it. See `.env.example` for every option.

> On Atlas's free tier the cluster is **paused automatically after a long period of inactivity**. If the backend logs `querySrv ENOTFOUND _mongodb._tcp...`, open the cluster in Atlas and click **Resume**.

### Frontend

```bash
cd frontend-cdb
npm install
npm run dev               # http://localhost:5173
```

No `.env` is needed in development: Vite proxies `/api` and `/socket.io` to the backend on port 2001. Set `VITE_API_URL` / `VITE_SOCKET_URL` only when the built app is served from a different origin than the API (see `frontend-cdb/.env.example`).

---

## 🧪 Scripts (both packages)

| Script | What it does |
| --- | --- |
| `npm run dev` | Start the dev server |
| `npm run lint` | ESLint |
| `npm run typecheck` | `tsc --noEmit` over the JavaScript |
| `npm test` | Vitest (`npm run test:watch` to watch) |
| `npm run build` | Frontend only: production build into `dist/` |
| `npm run check` | Backend only: lint + typecheck + tests |

`npm install` in either package enables the git **pre-commit hook** (`.githooks/pre-commit`), which runs ESLint on the staged files and the type-check for each package you changed. Bypass it in an emergency with `git commit --no-verify`.

---

## ✅ Future Enhancements

* 💡 AI-powered debugging suggestions
* 📱 Mobile-responsive frontend
* 🎯 Ranked matchmaking system
* 🔁 Replay of past battles with performance feedback
