<p align="center">
  <a href="https://effectdraft.com"><img src="docs/readme-banner.svg" alt="EffectDraft — Every effect starts as a draft" width="100%"></a>
</p>

<p align="center">
  <a href="https://effectdraft.com"><img src="https://img.shields.io/badge/Website-effectdraft.com-09090B?style=for-the-badge" alt="Website"></a>
  <a href="https://effectdraft.com/ar/"><img src="https://img.shields.io/badge/%D8%A7%D9%84%D8%B9%D8%B1%D8%A8%D9%8A%D8%A9-effectdraft.com%2Far-09090B?style=for-the-badge" alt="العربية"></a>
  <a href="https://account.effectdraft.com"><img src="https://img.shields.io/badge/Account-account.effectdraft.com-09090B?style=for-the-badge" alt="Account"></a>
  <a href="https://get.effectdraft.com"><img src="https://img.shields.io/badge/Downloads-get.effectdraft.com-09090B?style=for-the-badge" alt="Downloads"></a>
  <a href="https://fonts.effectdraft.com"><img src="https://img.shields.io/badge/Fonts-fonts.effectdraft.com-09090B?style=for-the-badge" alt="Fonts"></a>
</p>

![EffectDraft](https://effectdraft.com/assets/brand/og-image.png)

EffectDraft is a creative software suite by **Ahmed Qassim**. One account gives access to 19 focused applications for video, design, audio, color, fonts, and production — with **Draft AI**, an assistant inside the apps, helping creators move from first draft to final delivery.

🌐 **Live website:** [effectdraft.com](https://effectdraft.com) · [العربية](https://effectdraft.com/ar/)

## The Suite

![EffectDraft applications](https://effectdraft.com/assets/brand/email-apps.png)

| Area | Applications |
| --- | --- |
| Video & Audio | FilmDraft Pro, MotionDraft Pro, AudioDraft, DraftEncoder, CharacterDraft |
| Photo | FotoDraft |
| Design | VectorDraft, DrawDraft, InterfaceDraft, ColorDraft, QuickDraft |
| Documents | LayoutDraft, DocumentDraft, PDFDraft |
| 3D | ModelDraft, TextureDraft, MaterialDraft, SceneDraft |
| Utilities | AssetDraft |

## Plans

| Plan | Price | Trial |
| --- | --- | --- |
| **Standard** | $3 / month | 7-day free trial, payment method confirmed first |
| **Pro** | $7 / month | Paid from day one — all features |

Downloads and program activation open only with an active subscription or trial. Each account can activate up to two devices. Cancellation is immediate and final: remaining days are lost, downloads and activation stop, and devices are signed out.

## Website Architecture

This repository contains the complete EffectDraft website, deployed on **Cloudflare Workers** with Static Assets.

| Part | Technology |
| --- | --- |
| Website | Static EN/AR pages generated from `src3/` (Arabic is full RTL) |
| API & accounts | Cloudflare Worker in `src/worker.js` |
| Database | Cloudflare D1 (`effectdraft-db`, schema in `migrations/`) |
| Downloads | Private Cloudflare R2 bucket (`effectdraft-downloads`) |
| Email | Resend, designed AR/EN templates in `emails/` |
| Protection | Turnstile, strict CSP, HSTS, rate limits, hashed sessions |

### Domains

| Domain | Purpose |
| --- | --- |
| [effectdraft.com](https://effectdraft.com) | Main website |
| [account.effectdraft.com](https://account.effectdraft.com) | Sign-in and account |
| [get.effectdraft.com](https://get.effectdraft.com) | Downloads |
| [fonts.effectdraft.com](https://fonts.effectdraft.com) | Font library |
| [checkout.effectdraft.com](https://checkout.effectdraft.com) | Checkout |

## Repository Layout

```text
src3/          Website source — pages, styles, scripts, assets
src/           Cloudflare Worker (API, auth, billing, licensing, admin)
migrations/    D1 database migrations
emails/        Transactional email templates (AR + EN, HTML + text)
licensing/     C++ license activation example for the desktop programs
server/        Reference security headers (nginx)
wrangler.jsonc Cloudflare Worker configuration
```

## Build & Deploy

Requirements: Node.js, Python 3.

```bash
npm install
npm run build    # builds dist/ from src3/
npm run deploy   # builds, then deploys the Worker with Wrangler
```

Database schema changes only:

```bash
npx wrangler d1 migrations apply effectdraft-db --remote
```

### Cloudflare Workers Builds (GitHub auto-deploy)

Connect this repository to the existing Worker **`effectdraft-site`**:

| Setting | Value |
| --- | --- |
| Production branch | `main` |
| Root directory | `/` |
| Build command | `npm run build` |
| Deploy command | `npx wrangler deploy` |

Binary assets (568 font files, images, screenshots — 686 files at full size) are stored in `assets-archive/` as a base64 zip with a SHA-256 manifest, because the publishing connector only accepts text. `npm run build` restores and verifies them automatically before building. To work with the real files locally, run `python3 scripts/restore-assets.py` once.

Secrets (API keys, OAuth secrets, signing keys) are **never** stored in this repository. They live in Cloudflare Worker secrets.

## Contact

**support@effectdraft.com**

© EffectDraft — Ahmed Qassim. All rights reserved.
