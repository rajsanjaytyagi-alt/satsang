# Product

## Name

**Satsang** ("gathering in truth"): a working name, set in one place
(`app.json` → `expo.name`, read by `constants/app.ts`). Easy to change.

## Platform

Expo / React Native app for iPhone, iPad and Android, one look everywhere,
native behaviour where it matters (navigation, sheets, haptics, safe areas).
A web build exists for previews and the demo.

## Users

Both, from the start:

- **Individuals** for daily practice: a verse a day, a private prayer
  journal, a reminder at a time they choose.
- **Communities** (a mandir, satsang group or family circle) and their
  members: events, announcements and prayer requests, run by admins and
  leaders.

Hindu first. Other traditions later, so structure (groups, readings,
wording) must not assume one faith. Australia first.

## Product Purpose

A calm daily companion for spiritual practice, plus a simple shared space
for a community. Success: people open it daily for the reading and their
journal, and a community uses it instead of a WhatsApp group for notices,
events and prayer requests.

## First-version features

1. **Daily reading + reminders.** One Bhagavad Gita verse a day, from the
   public-domain 1895 Annie Besant English translation, with attribution.
   Local daily reminder at a time the user picks (no server needed).
2. **Prayer journal.** Private entries only the writer can see, with a
   gentle history (no guilt-trip streaks).
3. **Prayer requests.** Posted to a community. The poster chooses who sees
   each one: whole group, leaders only (default) or anonymous.
4. **Events and announcements.** Leaders post; members see a calendar and
   notices.

## Roles

- Personal features need no group.
- A community has **admin**, **leader** and **member** roles, enforced by
  Supabase Row-Level Security and mirrored in `lib/permissions.ts`.
- Group membership is private by default.

## Constraints

- **Religious belief is sensitive information** (Australian Privacy Act,
  APP 3): express consent at sign-up, collect only what features need,
  never used for ads or analytics, no third-party trackers, easy and
  complete deletion. A lawyer must review before launch.
- **Minimum age 13, with parent or guardian consent for 13–15.** Adds a
  consent step at sign-up; flagged for legal review (Australia's Children's
  Online Privacy Code).
- Scripture: public-domain or licensed texts only, always attributed. Raj
  approves any religious wording.
- AUD, en-AU formatting. Not paid yet. No donations in version one.

## Brand Commitments

None binding. Name and palette are working choices.

## Evidence on Hand

No users, reviews or statistics yet; none may be invented. Demo-mode
community and people are fictional and labelled as demo.

## Product Principles

1. Calm, not compulsive: gentle reminders, no streak pressure, no badges.
2. Private by default: your journal is yours; you choose who sees requests.
3. Respectful: no sacred symbols as decoration, no doctrinal claims in app
   copy.
4. Welcoming to every tradition as it grows.
5. Your data is yours: delete anytime, nothing sold or shared.

## Accessibility & Inclusion

WCAG 2.1 AA: 4.5:1 text contrast in light and dark, 44pt touch targets,
screen-reader labels and states, keyboard navigation on web. Readable for
older users (sensible text sizes, respects system font scaling). Font
choice should support Devanagari for Hindi/Sanskrit later.
