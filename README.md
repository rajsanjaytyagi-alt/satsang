# Satsang

A calm daily companion for spiritual practice (a verse a day, a private
journal, a daily reminder) and a simple shared space for a community
(announcements, events, prayer requests). Hindu first; built so other
traditions can join later. Australia first.

"Satsang" is a working name, set once in `app.json` (`expo.name`).

See `PRODUCT.md` (what and why), `DESIGN.md` (look and feel) and
`docs/privacy-and-legal.md` (privacy, legal and launch checklist).

## Try it without a backend

Start the app and tap **Explore the demo** on the sign-in screen. Every
screen works against an in-memory sample temple and gurdwara (`lib/demo/store.ts`),
reset each time you enter the demo.

## Run the app

```bash
npx expo start --port 8082
```

- **Browser:** http://localhost:8082
- **iPhone / iPad:** open Expo Go (signed in to the `rtyagi` account), on the
  same Wi-Fi as the Mac, and scan the QR code in the terminal.
- The phone app only works while this server is running on the Mac, until
  there's a TestFlight build. If it won't open, check the server is still
  running (it stops when the Mac sleeps or restarts).

## Project layout

| Folder | What's there |
| --- | --- |
| `app/` | Screens (Expo Router). `(tabs)/` Today, Journal, Community, Events; `(auth)/` sign-in, sign-up, verify, reset; `settings/`, `legal/`, `journal/`, `org/` (join, members, groups, organisation settings) |
| `components/ui/` | Building blocks: Button, Card, Sheet, TextField, Screen header… |
| `lib/` | Logic. `lib/data/` is all database access, each function with a demo branch |
| `lib/readings.ts` | Daily verses and attribution |
| `constants/` | Theme tokens, app name, business details |
| `types/database.ts` | Database types (hand-written) |
| `supabase/` | Migrations, auth config, email templates, database tests |

## Set up Supabase (one-time)

1. Create a project at supabase.com in the **Sydney** region.
2. Create `.env` in this folder (it's git-ignored) with the project URL and
   the **anon / publishable** key only. Never the service-role key.
   ```
   EXPO_PUBLIC_SUPABASE_URL=https://<ref>.supabase.co
   EXPO_PUBLIC_SUPABASE_ANON_KEY=<anon key>
   ```
3. Link and push the schema and auth settings:
   ```bash
   npx supabase login --name rajs-macbook-air
   npx supabase link --project-ref <ref>
   npx supabase db push
   npx supabase config push
   ```

### Email

Supabase's built-in sender only delivers to members of your Supabase
organisation (about 2 emails an hour), so **new users won't get their
sign-up code until custom SMTP is set up**. Plan: Gmail SMTP with an App
Password (smtp.gmail.com, port 465) in the Supabase dashboard; later a domain
and Resend. Then uncomment the branded templates in `supabase/config.toml`.
For testing before that: Dashboard → Authentication → Users → confirm the user.

## Checks

```bash
npx tsc --noEmit
npx eslint app components lib constants
npx jest
npm run test:db
```

`test:db` runs every migration in PGlite and checks each security rule as
different users (journal privacy, leaders-only and anonymous requests, roles,
deletion).

## What's built

- Sign up (age band, parent agreement for 13 to 15, terms consent, separate
  faith-information consent), 6-digit email code, sign in, reset password,
  sign out
- Today: greeting, verse of the day with attribution, reminder, community glance
- Journal: private entries, optionally on a verse
- Community: announcements (admins post), optional prayer requests with
  visibility choice and "I'm praying", members and roles (admin, teacher,
  member), groups, invite codes, join by code; platform admins set up orgs
- Events: upcoming events by day
- Daily reminder (local notification), community push notification plumbing
- Settings, guides, legal pages, report a problem, delete account, licences
- Light and dark mode, offline banner

## Known gaps / next steps

- Leaders can't add events in the app yet (needs a date picker)
- Full Gita text import (only a starter set of verses)
- Database triggers that send community push notifications
- App icon and splash artwork, EAS project ID, TestFlight
