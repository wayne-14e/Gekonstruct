# Gekonstruct 🦎

**You vibe-coded it. Now own it.**

[![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Firebase](https://img.shields.io/badge/Firebase-Auth_%26_Firestore-DD2C00?style=flat-square&logo=firebase&logoColor=white)](https://firebase.google.com/)
[![Paddle](https://img.shields.io/badge/Billing-Paddle-5be000?style=flat-square)](https://www.paddle.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-5be000?style=flat-square)](LICENSE)

Gekonstruct turns any public GitHub repository into a gamified, plain-English guidebook to your own code — narrated by Geko the chameleon. Every explanation, trace, and quiz question is grounded in real files from your repo.

---

## What you can do

- **Architecture Map** — Explore an interactive React Flow skill map, step through request flows, and read key concepts linked to real repo files.
- **Foundations** — Learn your codebase in reading order inside a Monaco split workspace with highlighted code and server-graded quizzes.
- **Debug & Learn** — Describe a bug to get a signal trace across your files, ranked causes with code evidence, fix steps, a one-click **Fix it in your coding agent** prompt, and a quiz.
- **Share & Remix** — Share any ready project via `/remix/[shareId]` so others can preview or remix the map and lessons without touching your progress.
- **CONTEXT.md & PDF Export** — Generate an agent-ready `CONTEXT.md` (Builder) or export Architecture Map and Foundations summaries as PDFs (Flex & Builder).
- **Repo Roast & Progress** — Get one file-backed roast per project, shareable progress cards, XP, and badges (`map-reader`, `foundation-builder`, `bug-whisperer`).

## How it works

1. Sign in with Google and paste a public GitHub repository URL.
2. Gekonstruct reads a bounded snapshot (up to 60 files / 150k chars — skipping `node_modules`, lockfiles, binaries, and `.env*`) and detects your stack.
3. The pipeline builds your Architecture Map and Foundations lessons in ordered stages.
4. Explore the pathways, pass quizzes for XP, or run Debug & Learn when something breaks.

Gekonstruct is **read-only**: it never commits, opens PRs, or edits your repository.

---

## Plans

| Plan | Price | Includes |
|---|---|---|
| **Free** | $0 | 3 connected repos, Architecture Map, Foundations, 2 Debug sessions/project |
| **Flex** | From $2 (one-time) | +1 / +2 / +5 permanent repo slots, 5 Debug sessions/project, PDF export (30 days) |
| **Builder** | $12/mo or $120/yr | 10 repo slots, unlimited Debug sessions, `CONTEXT.md` generation, PDF export |

Billing is built on **Paddle** (Merchant of Record). While checkout is in early-access mode, `/pricing` collects quick pricing feedback via an intent survey.

---

## Run locally

### Requirements

- **Node.js 22.x** and **npm**
- A **Firebase** project with Google Auth + Firestore enabled
- A **DeepSeek** API key

### Setup

```bash
git clone https://github.com/wayne-14e/Gekonstruct.git
cd Gekonstruct
npm install
cp .env.example .env.local
```

Fill `.env.local` with your Firebase, DeepSeek, and (optionally) GitHub / Paddle variables, then start the dev server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Environment variables

See [`.env.example`](.env.example) for the complete annotated template. Never commit `.env.local` or expose server-only keys.

| Variable | Scope | Purpose |
|---|---|---|
| `NEXT_PUBLIC_APP_URL` | Public | Base URL for metadata and redirects |
| `NEXT_PUBLIC_FIREBASE_*` | Public | Firebase client SDK config |
| `FIREBASE_SERVICE_ACCOUNT` | Server | Firebase Admin JSON credential |
| `DEEPSEEK_API_KEY` | Server | DeepSeek API key (`DEEPSEEK_MODEL`, `DEEPSEEK_BASE_URL` optional) |
| `GITHUB_TOKEN` | Server | Optional; raises GitHub API rate limit |
| `SUPPORT_EMAIL` | Server | Support contact email (defaults to `support@gekonstruct.dev`) |
| `PADDLE_API_KEY` / `PADDLE_WEBHOOK_SECRET` | Server | Paddle Billing API key & webhook signing secret |
| `NEXT_PUBLIC_PADDLE_CLIENT_TOKEN` | Public | Paddle.js client token (`test_…` or `live_…`) |
| `PADDLE_*_PRICE_ID` | Server | Five catalog price IDs (`FLEX_1`, `FLEX_2`, `FLEX_5`, `BUILDER_MONTHLY`, `BUILDER_ANNUAL`) |

## Scripts

```bash
npm run dev        # Start Next.js dev server
npm run lint       # Run ESLint
npm run typecheck  # Run TypeScript (tsc --noEmit)
npm test           # Run Vitest unit tests
npm run build      # Production build
npm start          # Serve production build
```

---

## Community & Links

- Telegram updates: [@gekonstruct](https://t.me/gekonstruct)
- Feedback chat: [@gekonstruct_chat](https://t.me/gekonstruct_chat)
- LinkedIn: [Gekonstruct](https://www.linkedin.com/company/gekonstruct/)
- Validation checklist: [`docs/TEST_PLAN.md`](docs/TEST_PLAN.md)
- Support: [support@gekonstruct.dev](mailto:support@gekonstruct.dev)

## License

Released under the [MIT License](LICENSE).
