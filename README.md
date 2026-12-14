<div align="center">

<img src="src/app/icon.svg" width="96" alt="Gekonstruct logo" />

# Gekonstruct

**You vibe-coded it. Now own it.**

Turn any public GitHub repo into a gamified, plain-English guidebook — narrated by Geko the chameleon. Every explanation, trace, and quiz question points at your real files.

[🌐 **gekonstruct.dev**](https://gekonstruct.dev) · [Pricing](https://gekonstruct.dev/pricing) · [Telegram](https://t.me/gekonstruct) · [Issues](https://github.com/wayne-14e/Gekonstruct/issues)

[![Next.js](https://img.shields.io/badge/Next.js-16-000000?style=flat-square&logo=nextdotjs&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-19-149ECA?style=flat-square&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?style=flat-square&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)](https://tailwindcss.com/)
[![Firebase](https://img.shields.io/badge/Firebase-Auth_%26_Firestore-DD2C00?style=flat-square&logo=firebase&logoColor=white)](https://firebase.google.com/)
[![Paddle](https://img.shields.io/badge/Billing-Paddle-5be000?style=flat-square)](https://www.paddle.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-5be000?style=flat-square)](LICENSE)

</div>

---

## 🧭 The three pathways

- 🗺️ **Architecture Map** — An interactive skill map, request walkthroughs, and key concepts linked to real files.
- 📚 **Foundations** — Your codebase in reading order, in a Monaco split workspace with highlighted code and server-graded quizzes.
- 🐛 **Debug & Learn** — Describe a bug: get a signal trace across files, ranked causes with code evidence, fix steps, a copy-paste agent prompt, and a quiz.

Plus 🔁 **Share & Remix** (others can preview or remix a map and lessons at 0 progress), 🤖 **CONTEXT.md & PDF export** (Builder / Flex), and 🦎 **XP, badges & Repo Roast**.

## ⚙️ How it works

1. 🔐 Sign in with Google and paste a public repo URL.
2. 🔍 Gekonstruct reads up to 60 files / 150k chars — skipping `node_modules`, lockfiles, binaries, and `.env*` — and detects your stack.
3. 🧱 The pipeline builds your Architecture Map, then Foundations lessons, in ordered stages.
4. 🎮 Explore, pass quizzes for XP, or run Debug & Learn when something breaks.

**Read-only by design** — it never commits, opens PRs, or edits your repository.

## 💳 Plans

| Plan | Price | Includes |
|---|---|---|
| **Free** | $0 | 3 repos · Architecture Map · Foundations · 2 debug sessions/project |
| **Flex** | From $2 one-time | +1 / +2 / +5 permanent slots · 5 debug sessions/project · PDF export (30 days) |
| **Builder** | $12/mo or $120/yr | 10 repos · unlimited debug sessions · `CONTEXT.md` generation · PDF export |

Billing runs on **Paddle** (Merchant of Record). While checkout is in early access, `/pricing` collects feedback through a short intent survey.

## 🚀 Run locally

**Requirements:** Node.js 22.x + npm, a Firebase project with Google Auth + Firestore, and a DeepSeek API key.

```bash
git clone https://github.com/wayne-14e/Gekonstruct.git
cd Gekonstruct
npm install
cp .env.example .env.local
npm run dev
```

Fill `.env.local` (Firebase, DeepSeek, optional GitHub/Paddle), then open [localhost:3000](http://localhost:3000).

## 🔑 Environment variables

See [`.env.example`](.env.example) for the annotated template. Never commit `.env.local` or expose server-only keys.

| Variable | Scope | Purpose |
|---|---|---|
| `NEXT_PUBLIC_APP_URL` | Public | Base URL for metadata and redirects |
| `NEXT_PUBLIC_FIREBASE_*` | Public | Firebase client SDK config |
| `FIREBASE_SERVICE_ACCOUNT` | Server | Firebase Admin JSON credential |
| `DEEPSEEK_API_KEY` | Server | DeepSeek API key (`DEEPSEEK_MODEL`, `DEEPSEEK_BASE_URL` optional) |
| `GITHUB_TOKEN` | Server | Optional; raises the GitHub rate limit |
| `SUPPORT_EMAIL` | Server | Support inbox (defaults to `support@gekonstruct.dev`) |
| `PADDLE_API_KEY` / `PADDLE_WEBHOOK_SECRET` | Server | Paddle Billing key and webhook signing secret |
| `NEXT_PUBLIC_PADDLE_CLIENT_TOKEN` | Public | Paddle.js token (`test_…` or `live_…`) |
| `PADDLE_*_PRICE_ID` | Server | Five price IDs (`FLEX_1`, `FLEX_2`, `FLEX_5`, `BUILDER_MONTHLY`, `BUILDER_ANNUAL`) |

## 🧪 Scripts

```bash
npm run dev        # Next.js dev server
npm run lint       # ESLint
npm run typecheck  # tsc --noEmit
npm test           # Vitest unit tests
npm run build      # Production build
npm start          # Serve the production build
```

## 💬 Community & links

- 🌐 Website: [gekonstruct.dev](https://gekonstruct.dev)
- 📣 Telegram updates: [@gekonstruct](https://t.me/gekonstruct)
- 🗣️ Feedback chat: [@gekonstruct_chat](https://t.me/gekonstruct_chat)
- 💼 LinkedIn: [Gekonstruct](https://www.linkedin.com/company/gekonstruct/)
- 🧪 Validation checklist: [`docs/TEST_PLAN.md`](docs/TEST_PLAN.md)
- ✉️ Support: [support@gekonstruct.dev](mailto:support@gekonstruct.dev)

## 📄 License

Released under the [MIT License](LICENSE).
