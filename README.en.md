# AUTO Skills

> Let AI do it for you — build a website, clean up your computer, control your hardware, process video, find customers, post a demand, write a hot-topic script.

[![npm version](https://img.shields.io/npm/v/@fore-auto/skills.svg)](https://www.npmjs.com/package/@fore-auto/skills)
[![npm downloads](https://img.shields.io/npm/dm/@fore-auto/skills.svg)](https://www.npmjs.com/package/@fore-auto/skills)
[![license](https://img.shields.io/npm/l/@fore-auto/skills.svg)](./LICENSE)
[![node](https://img.shields.io/node/v/@fore-auto/skills.svg)](https://nodejs.org)

**AUTO brand Agent Skills collection.** Install once, then just describe what you need in your AI assistant's chat — no coding, no commands to memorise.

Website: <https://auto.fore.vip>

[简体中文](./README.md) | [English](./README.en.md)

---

## Quick start

```bash
# See what is available
npx @fore-auto/skills

# Install everything
npx @fore-auto/skills add --all

# Or install just one
npx @fore-auto/skills add auto-geo
```

Once installed, simply state what you need in your AI assistant — for example "clean up my computer", "build me a website", "find me some customers", or "make this video smaller".

---

## Skills

| Skill | Name | What it does |
|-------|------|--------------|
| `auto` | AUTO | The main entry. Give it a topic and get the steps most worth following. Some content requires unlocking. |
| `auto-site-builder` | Website Builder | Walks you from hosting and style choices through to deployment and search engine indexing. Already have a site? Start with a health check, then decide whether to optimise or rebuild. |
| `auto-geo` | GEO | Gets AI search engines to cite your content: source recon → outlet picking → per-platform quotable drafts, plus a GEO status map. |
| `auto-iot` | IoT Control | Controls smart home and maker hardware from your own computer: lights, plugs, air conditioning, curtains, Raspberry Pi, ESP32 and more. |
| `auto-pc-clear` | PC Optimiser | System health check, cache cleanup, disk space, startup items. Anything sensitive is confirmed with you first. Supports macOS / Windows / Linux. |
| `auto-prompt` | AUTO.Prompt | Makes AI think before it acts: strategy first, then execution, fewer wrong turns. |
| `auto-find-customers` | Find Customers | Tell it what you sell, it analyses who might buy and compiles a contactable customer list. Public information only. |
| `auto-video-cli-toolkit` | Video Toolkit | Handles existing video in one sentence: shrink the file, cut a clip, join clips, make it vertical, add or extract subtitles, grab a cover frame, batch process; also generates brand-new videos from text with Remotion. The first run checks your machine and installs what is missing; to send the result to colleagues or friends, it hands over to the cloud storage assistant for an upload link. |
| `auto-hot-script` | Hot-Topic Script | Tell it what you are working on and which platform you publish to. It picks the closest topic from the last three days and writes a spoken script you can read straight to camera: platform banned and traffic-limiting words screened, AI phrasing stripped out, then split into a timestamped segment template for your prompter. If the topic cannot connect to your theme, it stays a pure hot-topic piece instead of forcing a link. |
| `auto-post-need` | Post a Demand | Tell it what you need to buy and it turns that into one structured requirement — spec, quantity, delivery and payment terms — then publishes it to the shared demand pool so suppliers come to you. Without a key you get a demand card you can paste anywhere. |
| `auto-mental-math` | Mental Math Trainer | Eight levels from addition and subtraction within 20 up to a mixed challenge: tell it the level, the number of questions and whether you want answers, and it generates deterministic questions with every answer independently verified, then exports print-ready A4 sheets with separate answer pages, or an Excel question bank. |
| `auto-academic-index` | Academic Index | Give it a topic, keyword or document and it finds literature high-authority-first: top academic sites first, then GitHub and communities if results are thin. Every item is sourced with a weight rationale and never fabricated; foreign-language sources are translated by length with doubts flagged, and it asks whether to expand keywords at the end. |
| `auto-cms-creator` | CMS Creator | Builds a CMS inside WorkBuddy Cloud Service: detect an existing app first and reuse instead of rebuilding; add login only as needed (WeChat / WorkBuddy / email / phone); articles use a Markdown view with one-click copy and cloud-uploaded images; the article list row menu toggles social-posted status, with social channels, categories and images all manageable; a site list and detail modal carry SEO checks and an optimization panel. |
| `auto-product-app` | Product Catalog | Tell it what you sell and who browses, and it builds a catalog where sellers publish their own products and buyers search and filter: detail pages, favorites, inquiries, a per-seller share page with a QR poster; database, login and image storage are hosted, and an empty site can be seeded with real company data under a documented schema. |
| `auto-calendar` | Xiyue Calendar | Builds a TODO calendar on WorkBuddy Cloud: year/month/detailed views, day-click TODO popups (content + priority), shared group calendars (create groups, join by invite code, view every member's TODOs), a frosted-glass hero background and a draggable desktop pet; then attaches a daily schedule automation that self-creates one-off reminders for high-priority items and writes status back. |

Get details for a specific skill:

```bash
npx @fore-auto/skills info auto-geo
```

---

## Install locations

| Option | Location | Scope |
|--------|----------|-------|
| Default | `~/.workbuddy/skills/` | Available in every project |
| With `--project` | `<current dir>/.workbuddy/skills/` | Current project only |

```bash
npx @fore-auto/skills add auto-iot --project
```

---

## Update and uninstall

```bash
# Update to the latest version (overwrites installed skills)
npx @fore-auto/skills add --all --force
```

To uninstall, just delete the skill folder — `~/.workbuddy/skills/` for user-level, or `.workbuddy/skills/` inside the project for project-level.

---

## Manual install

If `npx` is not available to you, grab the zip from <https://skills.fore.vip>:

1. Download the zip you need and unzip it into a `skill-name/` folder;
2. Place it into `~/.workbuddy/skills/` (or `.workbuddy/skills/` inside your project);
3. Make sure the folder contains a `SKILL.md`.

---

## FAQ

**What environment do I need?**

An AI assistant client that supports Skills. Node.js 18 or later is required for the install command only.

**Will skills touch my files?**

Skills only act when you ask them to. Anything destructive or system-level is confirmed with you before it runs.

**Why does `auto` say content needs unlocking?**

The full execution steps in `auto` require unlocking. Visit <https://auto.fore.vip> for details.

---

## Feedback and support

- Issues: [GitHub Issues](https://github.com/fore-auto/skills/issues)
- Email: hi@fore.vip
- Website: <https://auto.fore.vip>

---

## License

[MIT](./LICENSE) © 2026 fore.vip
