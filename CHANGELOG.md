# Changelog

All notable changes to My OS are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/), and the project adheres to
[Semantic Versioning](https://semver.org/). Dates are ISO-8601.

## [Unreleased]

### Added

- Other people can have an account (`MYOS_OPEN_SIGNUP=true`), each in a separate database, up to
  `MYOS_MAX_ACCOUNTS`. They start with nine everyday pages and can switch on the rest in Settings.
  Linked accounts and the server console stay with the owner. Nothing about the owner's data moves.
- Anyone can add their own AI key in AI Settings. It is checked, stored encrypted, and used only for them.
  The server's own keys are only ever used for the owner.
- Delete my account, in the app and at `/delete-account`. Public privacy policy and terms,
  linked from the bottom of Settings.
- An access code for Google's review team (`MYOS_REVIEW_CODE`).
- Android: offline screen with Try again, back button, room for the Android 15 system bars, notification icon.
- A daily, locked copy of the server's backups on a Windows PC (`scripts/ops/windows/pc-backup.ps1`), and
  `scripts/ops/restore-offsite.sh` to bring everything back from one.
- Fewer pages: the menu goes from 38 to 26. Orchestration, AI diagnostics, Signals, Predictions, What it
  learned, Autopilot, Overview and Collaboration are out (old links redirect; code and data stay).
  Tomorrow, Nutrition, Timeline and Internship are now tabs beside Planner, Health, Analytics and College.
- "slept 7 hours" in the Add box logs sleep instead of making a task.
- `scripts/ops/set-encryption-key.sh` gives a server its own encryption key and re-locks saved entries with it.
- `scripts/ops/open-signup.sh` opens sign-up in one step.
- Play Store guide, listing text and pictures in `docs/play-store`.
- One simple Today page: add box ("call mom tomorrow 6pm", "drank 500ml water", "spent 250 on lunch"),
  the day's tasks and events, one-tap habits, water glasses and energy. The old page is `/today/briefing`.
- Habits page (`/habits`) and an Ask AI button at the top of the menu.
- Ask AI calls the configured provider (Groq → Gemini → OpenAI → Anthropic) and can propose a change that
  runs only after Accept. Without a working key it falls back to the built-in answers and says so.

- Goals have steps: add them, tick them off, and progress follows. Before, nothing could move a goal off 0%.
- Ready-made routines to start from, and a length for each routine step.
- Automation really runs. Rules fire at a time of day, when a calendar event starts or ends, or when you
  finish a task, a focus session or a plan. Make one by filling in a sentence, or tap a ready-made one.
- Life balance: rate the eight parts of your life from 1 to 10 and compare with last time.
- Habits: a week to tap between, ready-made sets, and habits on chosen days only.
- Routines: tick the steps off, stays done for the day, can be deleted.
- Analytics: the last seven days in plain counts against the week before.
- Planner: shows the tasks and events it will work with, and takes new tasks right there.
- Finance: add budgets, subscriptions and savings goals on the page. Before, there was no way to add them.
- Knowledge: edit and delete notes.

### Changed

- Focus has one timer instead of two, and shows the week once there are sessions.
- Notes: list and note side by side, one at a time on a phone, with outlines to start from.
- Goals, Knowledge, Routines & care, Resources and Analytics: zeros are hidden, rarely used tabs are under
  More, and an empty page says what to do first.
- Analytics scores only what you log. Unused areas no longer show a red score or pull the overall one down.
- Menu reduced to six everyday items; everything else is under More, with the technical pages in Advanced.
- The same clean-up on every other page: empty pages offer one thing to do, search and filters wait until
  there is something to search, zeros are hidden, and wording is plain.
- Readiness, habit consistency and life balance stay blank until there is data for them.
- "Decisions waiting" counts only what something real triggered.
- Settings that did nothing are gone (locale, currency, date format, compact mode, sounds, desktop alerts).
  Focus length and Reduced motion now work.
- AI Settings no longer shows a daily spending limit, because nothing enforced it.

### Fixed

- Every Google Calendar sync added all events again. Times are now compared as moments, copies from earlier
  syncs are removed, and events deleted or moved in Google follow. If Google can't be reached, nothing changes
  (it used to add made-up events).
- The built-in automation rules were never set off by anything, and "Remind me" ignored its text.
- Finished focus sessions were refused by Timeline, so the focus score in Analytics stayed empty.
- The Add window was wider than the phone, which cut off its send button.
- "Save something" in Inbox made a task instead of an inbox item.
- The same alert popped up again each time the app was opened, and grouped alerts didn't say what about.
- Prediction titles were cut to a letter or two on phones; untitled journal entries all looked alike.
- Tasks, habits, water and spending added from Today or Ask AI were missing from Timeline and Analytics.
- Spending inside a budget lowered the finance score; a goal set today was already "behind".
- Headings and descriptions ran together on many pages.
- Background jobs were redirected to the sign-in page and never ran; snoozed and scheduled notifications
  never came back.
- Overdue tasks were forecast as "on track"; finished tasks were still counted as open.
- Dates and times in typed text were dropped or read in the server's time zone.
- The planner moved meetings.
- Text colour or size was silently lost wherever both were set (`cn`).
- `useRegisterShortcut` looped forever when given inline options.
- Android sign-in hands its code over with PKCE; signing out clears offline data.

## [1.0.0] — 2026-07-22

The first stable release. Phases 1–6 complete. Architecture frozen (ADR-010).

### Added — Phase 6: Autonomous Intelligence

- **Event Intelligence Engine** (6.1) — `@myos/core/events`; environment changes → ranked, explainable,
  immutable Signals feeding the Chief. Deterministic ranking (the AI never ranks). Migration 0035
  (8 signal tables). `/signals` dashboard.
- **Predictive Intelligence Engine** (6.2) — `@myos/core/prediction`; 8 forecast models → confidence-
  scored, immutable Predictions → Prediction Signals. No AI, no randomness; predictions never mutate or
  trigger. Migration 0036 (8 tables). `/prediction` center.
- **Proposal-First Automation Engine** (6.3) — `@myos/core/autopilot`; propose → approve → execute →
  verify → rollback → audit. Every mutation reversible, verified, idempotent, auditable. The AI never
  executes. Migration 0037 (12 `autopilot_*` tables). `/autopilot` center.
- **External Ecosystem & Connector Platform** (6.4) — `@myos/core/connectors`; Google Calendar / Gmail /
  GitHub / Drive / Slack / Weather become normalized event sources feeding the unchanged intelligence
  stack. Credential vault (AES-256-GCM, server-only, AI-inaccessible). Migration 0038 (12 `connector_*`
  tables). `/connectors` center. New env `MYOS_CONNECTOR_SECRET`.
- **Adaptive Personal Intelligence Engine** (6.5) — `@myos/core/adaptation`; a deterministic Personal
  Profile learned from behaviour + feedback (preferences, habits, routines, decision styles). Every
  learned value is confidence-scored, evidence-backed, user-editable, reversible. The AI never learns
  on its own. Migrations 0039 + 0040 (12 tables). `/adaptation` center. The Chief consumes the profile
  as an additional read model.

### Changed

- Bumped all workspace packages and the application from `1.0.0-rc.1` to `1.0.0`.
- Navigation grew from 27 to 32 routes across Phase 6.
- Refreshed the root README, architecture doc, and release documentation to reflect Phases 1–6.

### Removed

- Unused `SESSION_SECRET` environment variable (Clerk owns authentication via the IdentityService; the
  variable was never read). Removed from `packages/shared/src/env.ts`, `.env.example`, and the
  architecture doc.

### Security

- Documented `MYOS_CONNECTOR_SECRET` in `.env.example` — the AES-256-GCM key for connector credentials,
  kept distinct from `MYOS_AI_CREDENTIALS_SECRET` so connector secrets remain isolated from the AI
  subsystem. See the [v1.0.0 security review](docs/security/release-review-v1.0.0.md).

## [1.0.0-rc.1] — Phase 5 finale

- Architecture freeze and Release Candidate. Developer tooling (export / migration / package-health /
  docs / repository validators), the full documentation set (ADRs, diagrams, guides, standards), and
  the RC version. No user-facing features.

## [0.5.0] — Phase 5: AI

- AI Core Platform, AI Chief of Staff, Conversational Chief, AI Production Readiness. Provider-agnostic
  and offline-capable (Local provider). Migrations 0031–0034.

## [0.4.0] — Phase 4: Knowledge, Life, Resource, Intelligence

- Knowledge platform, Personal Life platform, Resource & Relationship platform, Intelligence Dashboard.
  Migrations 0022–0030.

## [0.3.0] — Phase 3: Orchestration

- Tomorrow Studio, Focus Mode, Notification, Automation, Orchestration engines. Migrations 0016–0021.

## [0.2.0] — Phase 2: Core Life OS

- Today, Morning Briefing, Decision, Inbox, Task, Planner, Calendar, Project, Health, Journal, Finance,
  Goal, Timeline, Analytics engines. Migrations 0003–0015.

## [0.1.0] — Phase 1: Foundation

- Monorepo, identity (Clerk behind IdentityService), command palette, PWA / platform layer.
  Migrations 0000–0002.

[1.0.0]: #100--2026-07-22
[1.0.0-rc.1]: #100-rc1--phase-5-finale
