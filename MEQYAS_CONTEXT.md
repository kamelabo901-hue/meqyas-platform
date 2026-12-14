# مِقياس (Meqyas) — Project Handoff & Context

> **One-liner:** «منصة مش بتشرح.. بتقيس» — Egyptian 3rd-Secondary (ثانوية عامة — دفعة ٢٠٢٧, **علمي علوم وعلمي رياضة فقط**) diagnostic & remedial EdTech platform.

---

## 1. Founder & Public Production Info (Never use fake placeholders)
- **Founder:** م. محمد كامل
- **Vodafone Cash & WhatsApp Support:** `01033667940`
- **InstaPay Link:** `https://ipn.eg/S/mohamed.mohamed667940/instapay/5BHoCN`
- **Facebook Page:** `https://www.facebook.com/share/1CXRWAAxHg/`
- **GitHub Repo:** `https://github.com/kamelabo901-hue/meqyas-platform.git` (branch `main` -> auto-deploys to Vercel)
- **Pricing:** `49 ج.م / شهر` (30 days) and `129 ج.م / 3 شهور` (90 days) — **NO fake crossed-out anchor prices, NO fake subscriber counters, NO fake student testimonials.**

---

## 2. Tech Stack & Environment Variables
- **Framework:** Next.js 15.5.29 (App Router) + React 19 + Tailwind CSS v3 + TypeScript + Lucide icons.
- **Database & Auth:** Supabase (`Postgres` + automatic `Supabase Storage` private bucket fallback `meqyas-cloud-db/state-v1.json` in `src/lib/serverDb.ts`) + Supabase Google OAuth (`/auth/callback`).
- **Required Env Vars (set in Vercel & `.env.local` — never commit secrets):**
  - `NEXT_PUBLIC_SUPABASE_URL`
  - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
  - `SUPABASE_SERVICE_ROLE_KEY`
  - `ADMIN_PASSWORD` (mandatory in production)
  - Optional: `NEXT_PUBLIC_SITE_URL`, `NEXT_PUBLIC_GA_ID`, `NEXT_PUBLIC_CLARITY_ID`, `NEXT_PUBLIC_META_PIXEL_ID`

---

## 3. Current Content Scale (Verified: 0 Duplicate IDs)
- **1,224 Ministry-grade questions** across **52 lessons** and **6 full subjects** (5 subjects per stream):
  - **Physics (`physics`):** 220 questions (`physicsSeed.ts`, `physicsSeedPart2.ts`, `physicsMinistryPack.ts`, `physicsExpansionPack.ts`, `physicsExpansionPack2.ts`)
  - **Chemistry (`chemistry`):** 220 questions (`chemistrySeed.ts`, `chemistrySeedPart2.ts`, `chemistryMinistryPack.ts`, `chemistryExpansionPack.ts`, `chemistryExpansionPack2.ts`)
  - **Arabic (`arabic`):** 200 questions (`arabicSeed.ts`, `arabicSeedPart2.ts`, `arabicMinistryPack.ts`, `arabicMinistryPack2.ts`)
  - **English (`english`):** 200 questions (`englishSeed.ts`, `englishMinistryPack.ts`, `englishMinistryPack2.ts`)
  - **Biology (`biology`):** 192 questions (`biologySeed.ts`, `biologyMinistryPack.ts`, `biologyMinistryPack2.ts`)
  - **Math (`math`):** 192 questions (`mathSeed.ts`, `mathMinistryPack.ts`, `mathMinistryPack2.ts`)
- **16 Custom SVG Diagrams** in `src/components/QuestionDiagram.tsx`.
- **RTL/LTR Formula Engine:** `src/components/BidiText.tsx` isolates Latin/chemical/physics formulas, negative numbers, units, and renders `X_sub` subscripts cleanly while keeping Arabic math (`ص = هـ^(3س)`) in RTL.

---

## 4. Core Features & Routes
- `/` — Diagnostic launcher (Full Exam or Any 1 Free Chapter per subject), Monthly Contest countdown, Daily Trap, Approved Real Reviews (hidden until approved).
- `/exam/[subjectId]` — 20-question 15-min exam, 2-row question grid, review flags, `sessionStorage` reload persistence, English LTR mode (`A,B,C,D`), skips phone prompt for signed-in Google/Phone users.
- `/results/[attemptId]` — Diagnosis, consistent Top-5 Governorate Podium, **all 20 explanations unlocked free on first exam**, 3-station remedial path, 1v1 Duel launcher, Share Card (`RankShareCardModal.tsx` with LTR score fix), 7-day Study Plan widget.
- `/remedial/[lessonId]` — Summary cards, 4-min capped YouTube rescue clip, PhET/interactive lab, 5-question mastery quiz, route-level VIP lock + server VIP anti-tamper check.
- `/mistakes` — Automatic Mistakes Notebook (records both wrong & skipped questions), global 5-mistake free cap, **"أسئلة جديدة على نفس الأفكار"** unseen-concept quiz mode.
- `/report` — Weighted 320-score forecast (hidden until >= 3 subjects tested), 7-day study plan, WhatsApp Parent Report preview modal, Real Student Review submission box.
- `/contest` — Monthly Contest (`src/config/contestConfig.ts`), `.ics` + Google Calendar export, server-side phone dedup (`HTTP 409`), real registered count badge (shown only when `>= 25`).
- `/subscribe` — Vodafone Cash / InstaPay manual payment + **Beta VIP Promo Code instant redemption** + FAQ + activation hours + approved real student reviews.
- `/summaries` — Video + Notes + PhET library (2 free preview lessons per subject).
- `/admin` — Server-authenticated Admin Dashboard: Payments approval, Contest Registrations + CSV export, Beta Promo Codes manager, Real Reviews moderation, Telegram MCQ importer, YouTube/PhET overrides, Beta launch marketing posts, and Wallet/Pricing settings.

---

## 5. Non-Negotiable Security & Product Rules
1. **NO phone-only login:** `dbAuthLogin` and `dbRecoverStudentByPhone` strictly require a matching 4-digit PIN (hashed with `crypto.scryptSync` + salt) or verified Google OAuth.
2. **Server-verified Google OAuth:** `POST /api/public/sync` (`action: "auth_google"`) strictly verifies the Supabase JWT via `sb.auth.getUser(accessToken)`.
3. **Server-authoritative VIP:** `dbUpsertStudent` never trusts client `isPremium`; `/remedial`, `/summaries`, and `/mistakes` verify VIP with the server on mount.
4. **Rate Limiting:** `src/lib/rateLimit.ts` protects admin login, student login/register/recovery, promo redemption, and review submission.
5. **Single Active Device Session:** `activeSessionToken` prevents VIP account sharing across devices.
6. **Communication Style:** Always reply to the founder in concise, clear **Egyptian Arabic**.
