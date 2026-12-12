# Satsang

**A daily practice companion and a home for faith communities.**

[![Expo SDK 58](https://img.shields.io/badge/Expo-SDK%2058-000020?logo=expo&logoColor=white)](https://docs.expo.dev/)
[![React Native 0.88](https://img.shields.io/badge/React%20Native-0.88-61DAFB?logo=react&logoColor=black)](https://reactnative.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-strict-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres%20%2B%20Auth-3FCF8E?logo=supabase&logoColor=white)](https://supabase.com/)
[![Status: Beta](https://img.shields.io/badge/status-beta-orange)](#roadmap)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue)](LICENSE)

> **Status: Beta.** Satsang is a working prototype that runs on Expo Go
> today, with a full demo community built in. It is being shaped into a
> multi-organisation platform for temples, gurdwaras and community groups.

## Overview

Most temples, gurdwaras and satsang groups run on WhatsApp groups and
paper noticeboards. Notices get buried, events are hard to plan around, and
there's nowhere calm for members' own daily practice.

Satsang does two jobs in one app:

- **For individuals:** a verse a day, a private journal and a gentle daily
  reminder, with no streaks or guilt.
- **For communities:** notices for the right groups, events with RSVPs,
  and optional prayer requests, run by the organisation's admins and
  teachers.

It starts with Hindu and Sikh communities in Australia, and is designed so
other traditions and languages can join without restructuring.

## Screenshots

<!--
  Screens to capture (375 × 812, from "Explore the demo" on the sign-in screen),
  saved to docs/screenshots/, then uncomment this table:

| Today | Journal | Community | Events |
| :---: | :---: | :---: | :---: |
| <img src="docs/screenshots/today.png" width="190" alt="Today: verse of the day" /> | <img src="docs/screenshots/journal.png" width="190" alt="Private journal" /> | <img src="docs/screenshots/community.png" width="190" alt="Community notices" /> | <img src="docs/screenshots/events.png" width="190" alt="Upcoming events" /> |

| Event and RSVP | Add an event | Members and roles | Dark mode |
| :---: | :---: | :---: | :---: |
| <img src="docs/screenshots/event-detail.png" width="190" alt="Event page with RSVP" /> | <img src="docs/screenshots/add-event.png" width="190" alt="Adding an event" /> | <img src="docs/screenshots/members.png" width="190" alt="Members and roles" /> | <img src="docs/screenshots/dark-mode.png" width="190" alt="Today in dark mode" /> |
-->

_Screenshots coming shortly. In the meantime, run the app and tap
**Explore the demo** to see every screen._

## Key features

**Daily practice**
- **Verse of the day** from the Bhagavad Gita (public-domain 1895 Annie
  Besant translation), with attribution.
- **Private journal**: entries only the writer can see, optionally linked
  to a verse.
- **Daily reminder** at a time each person chooses (local notification).

**Community**
- **Organisations and roles**: admin, teacher and member, enforced by
  Postgres Row Level Security. Join by invite code.
- **Groups**: target notices and events at chosen groups (youth, volunteers,
  a class).
- **Notices**: scheduled or immediate, weekly or monthly repeats, pinning,
  "New" markers and "read by X of Y".
- **Events**: in-app date and time picker, repeating series, optional
  capacity, Going / Maybe / Can't go with adult and child counts, a
  who's-coming list for leaders, and add to calendar (.ics).
- **Prayer requests** (a per-organisation switch): the poster chooses who
  sees it, anonymous posting, and "I'm praying".

**Everywhere**
- **Sign-up built for a mixed-age community**: age band, parent agreement
  for ages 13 to 15, separate consent for faith information, 6-digit email
  codes.
- Light and dark themes, offline banner, account deletion, legal pages and
  in-app help.
- **Translation-ready**: app text goes through i18next, so new languages
  are a file each.
- **Demo mode**: a sample mandir and gurdwara with a role switcher, no
  backend needed.

### Coming soon

- Push delivery for notices and event reminders, with quiet hours
- The full Bhagavad Gita text (a starter set of verses ships today)
- Hindi, Punjabi and other languages
- Kids' learning content
- Web dashboard for organisation admins

## Tech stack

| Layer | Technology |
| --- | --- |
| App | React Native 0.88, React 19, Expo SDK 58 |
| Language | TypeScript (strict) |
| Navigation | Expo Router (file-based routes, declarative auth guards) |
| Backend | Supabase: Postgres, Auth, Row Level Security, pg_cron for scheduled notices |
| Notifications | Expo Notifications (local daily reminder; push plumbing in place) |
| Localisation | i18next, react-i18next, expo-localization |
| Testing | Jest (jest-expo) for app logic; PGlite to run every migration and test each security rule as different users |
| Tooling | ESLint (eslint-config-expo), EAS Build |

## Architecture

```
satsang/
├── app/                  # Screens (Expo Router: every file is a route)
│   ├── (auth)/           #   sign in, sign up, email code, reset
│   ├── (tabs)/           #   Today, Journal, Community, Events
│   ├── events/ journal/  #   detail pages
│   ├── org/              #   join, members, groups, organisation settings
│   └── settings/ legal/  #   preferences, help, policies
├── components/
│   ├── ui/               # Design system: Button, Card, Sheet, DateTimeField…
│   └── auth/ settings/ support/
├── lib/
│   ├── data/             # All data access (Supabase or demo store)
│   ├── demo/             # In-memory demo mandir and gurdwara
│   ├── i18n/             # Translations (English today)
│   ├── __tests__/        # Unit tests
│   └── *.ts              # Auth, theme, readings, reminders, calendar (.ics)…
├── constants/            # Theme tokens, app and business settings
├── types/database.ts     # Typed Supabase schema
├── supabase/
│   ├── migrations/       # Tables, RLS policies and functions, in order
│   ├── templates/        # Email templates
│   └── tests/            # Migration and RLS tests (PGlite)
└── docs/                 # Product plan, privacy and legal notes
```

**Design decisions**

- **Privacy is enforced in the database.** Journals, leaders-only prayer
  requests and role permissions are Row Level Security policies, each tested
  as different users, so a modified client can't read what it shouldn't.
- **Multi-tenant from the start.** Every community record belongs to an
  organisation, and nothing assumes a single faith or language.
- **One data layer, two back ends.** Every function in `lib/data/` routes to
  Supabase or to the demo store, so the whole app can be explored without
  an account.
- **Each event date is its own row.** Repeating events are a series of rows,
  so one date can be changed or cancelled without touching the rest.

## Getting started

### Prerequisites

- [Node.js](https://nodejs.org/) 20.19 or newer
- The **Expo Go** app on your phone
  ([iOS](https://apps.apple.com/app/expo-go/id982107779) /
  [Android](https://play.google.com/store/apps/details?id=host.exp.exponent)),
  or an iOS simulator / Android emulator
- Optional: a free [Supabase](https://supabase.com) project for the real
  backend

### Install

```bash
git clone https://github.com/rajsanjaytyagi-alt/satsang.git
cd satsang
npm install
```

### Environment variables

```bash
cp .env.example .env
```

Fill in your Supabase **Project URL** and **anon / publishable key**
(Supabase dashboard → Project Settings → API). These are public client
values; data is protected by Row Level Security. Never put the
`service_role` key in the app. You can skip this and use the demo.

To create the database, link the Supabase CLI and push the migrations and
auth settings:

```bash
npx supabase login
npx supabase link --project-ref <your-project-ref>
npx supabase db push
npx supabase config push
```

Supabase's built-in email sender only delivers to your own team, so set up
custom SMTP (Authentication → Emails) before inviting other people, then
uncomment the branded templates in `supabase/config.toml`.

### Run

```bash
npx expo start
```

Scan the QR code with **Expo Go** (Android) or the Camera app (iOS). Press
`i` or `a` for a simulator, or `w` to open it in the browser.

### Try the demo

On the sign-in screen, tap **Explore the demo**. You get a sample mandir and
gurdwara with notices, events, groups and members, and a role switcher to see
the app as an admin, teacher or member. Demo changes reset each time.

### Checks

```bash
npm test            # unit tests (Jest)
npm run test:db     # applies every migration in PGlite and tests RLS as different users
npm run typecheck   # TypeScript
npm run lint        # ESLint
```

## Roadmap

- [x] Sign-up with age band, parent agreement and consent; email codes
- [x] Verse of the day, private journal and daily reminder
- [x] Organisations, roles, groups and invite codes
- [x] Notices: targeted, scheduled, repeating, with read counts
- [x] Events: series, capacity, RSVPs and add to calendar
- [x] Prayer requests with visibility choice
- [x] Light and dark themes, demo mode, translation layer
- [ ] Push delivery and event reminders
- [ ] Full Gita text and more scriptures
- [ ] Hindi and Punjabi
- [ ] Pilot with partner communities
- [ ] Web dashboard for admins
- [ ] App Store and Google Play release

## Author

**Raj Tyagi**

- LinkedIn: [linkedin.com/in/raj-tyagi-b33736293](https://www.linkedin.com/in/raj-tyagi-b33736293)
- Website: [sytenest.com](https://sytenest.com)

## License

Released under the [MIT License](LICENSE).
