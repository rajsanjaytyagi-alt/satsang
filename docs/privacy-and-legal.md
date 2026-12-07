# Privacy, legal and accessibility checklist

What's done, what's left before launch, and what the app holds. Keep this,
`lib/legal.ts` and the store privacy answers in step whenever a feature
changes.

> **A lawyer must review before launch.** The app holds *sensitive
> information* (religious beliefs and affiliations, APP 3) and allows users
> from 13 with parental agreement. Both raise the bar. Until then
> `LEGAL_REVIEWED = false` in `constants/business.ts`, so every policy shows
> "Draft".

## Sensitive information (religion)

Using the app can reveal someone's faith: membership of a satsang or mandir,
prayer requests, journal entries. Under the Privacy Act 1988 (APP 3) this
needs **express consent** and collection only where reasonably necessary.

How the app handles it:

- [x] **Separate, unticked consent at sign-up** naming faith information, in
      addition to the terms checkbox. Recorded as `sensitive_info_consent_at`
      and `accepted_policies_version` in the account's metadata.
- [x] **Minimised:** no date of birth, location, contacts or photos. Age is
      a band (16+, or 13 to 15).
- [x] **Private by default:** journal readable only by its writer (enforced
      by RLS, tested); communities visible only to members; prayer requests
      default to *Leaders only*; anonymous posting hides the author from
      other members (the `author_id` column isn't selectable; the feed comes
      from a masking RPC; prayer requests are kept out of realtime because
      realtime payloads carry whole rows).
- [x] **Never used for ads or analytics.** No third-party trackers at all.
- [x] **Easy, complete deletion** (Settings → Delete account), cascading to
      everything the person wrote.
- [ ] Lawyer review of the consent wording and the policy's sensitive
      information section.

## Young people (13 to 15)

- [x] Age choice at sign-up; under-16s must tick that a parent or guardian
      has read the privacy policy and agrees. Recorded as `parent_consent_at`.
- [ ] **Decide with the lawyer** whether a tick box is enough, or whether a
      parent's email confirmation is needed. Watch the OAIC's Children's
      Online Privacy Code (being developed under the 2024 Privacy Act
      amendments) and the Online Safety Act's social-media age rules, since
      the community features let people post to a group.
- [ ] Consider a way for a parent to contact us to delete a child's account
      (the policy already offers the support email).

## The checklist

- [x] Privacy policy (APPs; what's collected and not; who sees what; where
      stored: Supabase Sydney + US company disclosure; retention; rights;
      OAIC complaints; young people; changes)
- [x] Terms of service (ACL wording; "not a source of religious authority";
      Lifeline 13 11 14 / 000 note; community guidelines)
- [x] Cookie and storage policy (no tracking, so no banner. Add a banner
      before ever adding analytics)
- [x] Consent checkboxes at sign-up, never pre-ticked
- [x] Account deletion in-app (`delete_my_account`; sole admins confirm by
      typing DELETE, and their community is removed). **Apple requires this.**
- [x] Report a problem (`feedback` table, write-only, anonymised on deletion)
      and Contact us
- [x] Business details placeholders show "To be added" (`constants/business.ts`)
- [x] Open-source licences screen (`npm run licenses`; no GPL; Mukta is OFL;
      Ionicons MIT)
- [x] No dark patterns (no pre-ticked boxes, Cancel on every confirm, easy delete)
- [x] No fake reviews, testimonials or claims; demo content is labelled
- [x] Spam Act: only transactional emails (codes). Any newsletter needs consent
      and unsubscribe
- [x] Accessibility: labels, aria states, 44pt targets, WCAG AA contrast
      checked for every palette colour, web focus ring
- [ ] No donations. If ever added: a proper payment provider (never handle
      cards ourselves), clear donation terms, and check charity / DGR status

### Before launch

- [ ] Fill in `constants/business.ts`: legal name, ABN, address, support
      email, governing state
- [ ] Lawyer review, then set `LEGAL_REVIEWED = true` and update `POLICIES_UPDATED`
- [ ] Custom SMTP so new users get their codes (see README → Email)
- [ ] Leaked-password protection (Supabase Pro)
- [ ] Replace the starter verses with the full, verified public-domain text
- [ ] App Store and Google Play privacy answers (below)

## Religious content and copyright

- Daily verses: Bhagavad Gita, Annie Besant's English translation (1895),
  public domain, credited on Today, in the FAQ and on the licences screen.
  `lib/readings.ts` holds a **starter set of seven verses** for the demo;
  import the full text from a verified public-domain source before launch.
- Many modern translations are copyrighted. Don't add any text without
  checking its licence and getting Raj's approval of the wording.
- No sacred symbols used as decoration (the brand mark is a plain flower
  icon, a placeholder until Raj chooses).

## What the app collects

| Data | Where | Who can see it |
| --- | --- | --- |
| Name, email, password hash, age band, consent dates | Supabase Auth + `profiles` | The person |
| Journal entries (+ verse reference) | `journal_entries` | Only the writer |
| Community memberships and roles | `community_members` | Members of that community |
| Prayer requests, prayer counts | `prayer_requests`, `request_prayers` | Per visibility choice; who prayed is visible only to that person |
| Events, announcements | `events`, `announcements` | Members of that community |
| Push token + notification choices | `push_tokens` | The person |
| Problem reports + device info | `feedback` | Us only |
| Theme, vibration, reminder time, session | Device storage | The device |

## Third-party code audit

| Package | What it does | Sends data anywhere? |
| --- | --- | --- |
| `@supabase/supabase-js` | Database, sign-in, realtime | Yes, to your Supabase project only |
| `expo`, `expo-router`, `expo-constants`, `expo-linking`, `expo-splash-screen`, `expo-status-bar`, `expo-system-ui`, `expo-font`, `expo-asset`, `expo-image`, `expo-web-browser`, `expo-symbols`, `expo-glass-effect`, `@expo/ui` | App framework, navigation, startup | No (Expo Go talks to Expo during development only) |
| `expo-notifications`, `expo-device` | Daily reminder (local only) and community notifications | Community notifications: device token to Supabase; text via Expo's push service to Apple/Google. Disclosed. The daily reminder sends nothing |
| `expo-haptics` | Vibration | No |
| `expo-file-system`, `expo-sharing` | Reserved for future exports | No |
| `@react-native-async-storage/async-storage` | Preferences and session on the device | No |
| `@react-native-community/netinfo` | Detects when the internet drops | No personal data |
| `@expo-google-fonts/mukta`, `@expo/vector-icons` | Font and icons (bundled) | No |
| `react-native-*`, `react`, `react-dom` | UI | No |

No analytics, crash reporting, advertising, attribution or social SDKs.

### App Store privacy label

- Data used to track you: **None**
- Data linked to you: Contact info (name, email); **Sensitive info**
  (religious affiliation, via communities and requests); User content
  (journal, prayer requests, problem reports); Identifiers (user ID);
  Diagnostics (device type and OS version with problem reports). Purpose:
  App functionality only.
- Google Play Data safety: same answers, include "Religious or political
  beliefs" under Personal info; tick "Data is encrypted in transit" and
  "You can request that data be deleted".
