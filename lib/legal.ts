// The privacy policy, terms and cookie policy shown in the app. Written to
// match what the app actually does (see docs/privacy-and-legal.md). Keep
// them in step when features change: a policy that says something the app
// doesn't do is worse than no policy. DRAFT: needs review by a lawyer,
// especially because the app holds sensitive information (religious beliefs)
// and allows users from 13.

import { BUSINESS, MINIMUM_AGE, orPlaceholder, POLICIES_UPDATED, SELF_CONSENT_AGE } from '@/constants/business';

/** A paragraph, or a bulleted list. */
export type Block = string | string[];

export interface LegalDoc {
  title: string;
  summary: string;
  sections: { heading: string; body: Block[] }[];
}

export type LegalDocKey = 'privacy' | 'terms' | 'cookies';

const name = BUSINESS.tradingName;
const operator = () => `${orPlaceholder(BUSINESS.legalName)} (ABN ${orPlaceholder(BUSINESS.abn)})`;
const contact = () => orPlaceholder(BUSINESS.supportEmail);

export function legalDoc(key: LegalDocKey): LegalDoc {
  switch (key) {
    case 'privacy':
      return privacy();
    case 'terms':
      return terms();
    case 'cookies':
      return cookies();
  }
}

export const LEGAL_TITLES: Record<LegalDocKey, string> = {
  privacy: 'Privacy policy',
  terms: 'Terms of service',
  cookies: 'Cookies and storage',
};

function privacy(): LegalDoc {
  return {
    title: 'Privacy policy',
    summary: `Updated ${POLICIES_UPDATED}. ${name} holds information about your faith, so we treat it as sensitive: we collect only what the app needs, keep your journal private to you, and never sell, share or advertise with your data.`,
    sections: [
      {
        heading: 'Who we are',
        body: [
          `${name} is run by ${operator()}. We follow the Australian Privacy Principles in the Privacy Act 1988 (Cth). Questions or requests: ${contact()}.`,
        ],
      },
      {
        heading: 'Information about your faith',
        body: [
          'Under Australian privacy law, information about a person’s religious beliefs or affiliations is “sensitive information”. Using this app can reveal your faith: for example, that you belong to a temple, gurdwara or other faith community, the prayer requests you post, and what you write in your journal.',
          'We only collect it with your express consent, which you give when you make an account and can withdraw at any time by deleting your account. We use it only to run the app for you. We never use it for advertising, profiling or analytics, and we never sell it or share it with anyone else.',
        ],
      },
      {
        heading: 'What we collect',
        body: [
          'When you make an account: your name, email address and password, your age group, and the date you agreed to these policies. Passwords are stored as a one-way hash; we can never see them.',
          'When you use the app:',
          [
            'your journal entries, and which daily verse an entry reflects on',
            'the communities you join, the groups you choose within them, and your role in each',
            'prayer requests you post, who you chose to share them with, and which requests you’ve said you’re praying for',
            'announcements and events you post, if you’re an admin or teacher',
          ],
          'When you report a problem: your message, the area of the app, your device type, operating system version and app version.',
          'If you allow community notifications: a push token for your device (an address for sending it notifications) and which kinds you want. The daily reminder is set on your device and nothing about it is sent to us.',
          'Like any online service, our hosting provider records technical information such as IP addresses in its logs, to keep the service secure and working.',
        ],
      },
      {
        heading: 'What we don’t collect',
        body: [
          [
            'No location, contacts, photos, microphone or camera access',
            'No advertising identifiers, ad networks or cross-app tracking',
            'No analytics or session-recording tools',
            'No payment card details (the app doesn’t take payments or donations)',
            'No date of birth or government ID numbers',
          ],
        ],
      },
      {
        heading: 'Who can see what',
        body: [
          [
            'Your journal: only you. Not community admins, not teachers, and not us in the normal running of the app',
            'Your communities: only other members of the same community can see that you belong to it',
            'Prayer requests: you choose for each one. “Leaders only” is seen by that community’s admins and teachers; “Everyone” by its members; “Anonymous” by its members without your name. We can technically see who posted an anonymous request, but other members can’t',
            'Announcements and events: members of that community',
          ],
        ],
      },
      {
        heading: 'How we use it',
        body: [
          [
            'To run the app: show your information to you, and community information to that community’s members according to their role',
            'To send account emails: confirmation codes and password resets',
            'To fix problems you report, and keep the service secure',
          ],
          'We don’t send marketing emails.',
        ],
      },
      {
        heading: 'Where it’s stored and who else handles it',
        body: [
          'Data is stored with Supabase, our database and sign-in provider, in its Sydney (Australia) data centre on Amazon Web Services. Supabase, Inc. is based in the United States, and its staff may access data to provide support or keep the service running, under contract and only as needed. Account emails are sent through our email provider. Community notifications are delivered through Expo’s push service (650 Industries, Inc., United States) and Apple or Google, which receive the device token and the notification text.',
          'We don’t share personal information with anyone else unless the law requires it.',
        ],
      },
      {
        heading: 'How long we keep it',
        body: [
          'Until you delete it. You can delete journal entries and prayer requests at any time, leave a community, or delete your whole account in the app (Settings → Delete account).',
          'Deleting your account removes your login, profile, journal, prayer requests and memberships straight away. If you were the only admin of a community, that community and its content are deleted too. Problem reports are kept with your name removed. Our hosting provider’s backups may hold copies for a short time afterwards before they’re overwritten.',
        ],
      },
      {
        heading: 'Security',
        body: [
          'Data is encrypted in transit (HTTPS) and at rest. Every request is checked against your account and role in the database itself, so one community can never see another’s data and no one else can read your journal. No system is perfectly secure. If a data breach is likely to cause serious harm, we will notify you and the Office of the Australian Information Commissioner, as the law requires.',
        ],
      },
      {
        heading: 'Your choices and rights',
        body: [
          [
            'See your information: it’s all in the app',
            'Correct it: edit your name in Settings → Profile, and edit or delete your entries and requests',
            'Withdraw consent and delete it: Settings → Delete account',
            `Ask us anything, or make a complaint: ${contact()}. We’ll reply within 30 days.`,
          ],
          'If you’re not happy with our answer, you can complain to the Office of the Australian Information Commissioner (oaic.gov.au).',
        ],
      },
      {
        heading: 'Young people',
        body: [
          `You must be at least ${MINIMUM_AGE} to make an account. If you’re ${MINIMUM_AGE} to ${SELF_CONSENT_AGE - 1}, a parent or guardian must read this policy and agree to you using ${name} before you sign up. We record that they agreed and when. If we learn that someone under ${MINIMUM_AGE} has an account, or that a parent didn’t agree, we’ll delete it. Parents and guardians can contact us at ${contact()} to ask about or delete their child’s account.`,
        ],
      },
      {
        heading: 'Changes',
        body: [
          'If we change how we handle personal information, we’ll update this policy and the date at the top, and tell you in the app before significant changes take effect.',
        ],
      },
    ],
  };
}

function terms(): LegalDoc {
  return {
    title: 'Terms of service',
    summary: `Updated ${POLICIES_UPDATED}. The ground rules for using ${name}. By making an account you agree to them.`,
    sections: [
      {
        heading: 'About these terms',
        body: [`These terms are an agreement between you and ${operator()} ("we", "us").`],
      },
      {
        heading: 'Your account',
        body: [
          [
            `You must be at least ${MINIMUM_AGE}, and if you’re under ${SELF_CONSENT_AGE} you need a parent or guardian’s agreement`,
            'Give accurate details, and keep your password private. You’re responsible for what happens under your account',
            'Community admins are responsible for who they share the join code with and the roles they give',
          ],
        ],
      },
      {
        heading: 'What the app is, and isn’t',
        body: [
          `${name} offers a daily reading, a private journal, reminders, and a shared space for communities. It is not a source of religious authority or advice. Teachings and guidance come from your own tradition, teachers and community.`,
          `Daily readings are public-domain translations, credited in the app. ${name} is not a counselling or crisis service. If you or someone you know is in crisis, call Lifeline on 13 11 14, or 000 in an emergency.`,
        ],
      },
      {
        heading: 'Community guidelines',
        body: [
          'When you post in a community:',
          [
            'Be respectful of everyone, including people of other faiths and traditions',
            'Don’t post anything unlawful, hateful, harassing, threatening, sexual or misleading',
            'Don’t share other people’s private information, including in prayer requests, without their permission',
            'Don’t advertise, fundraise or spam',
          ],
          'Community admins and teachers can remove posts in their community. We may remove content or suspend accounts that break these rules, telling you why where we can.',
        ],
      },
      {
        heading: 'Your content',
        body: [
          'You own what you write. You give us permission to store and show it only as needed to run the app, to the people you chose. You can delete it at any time.',
        ],
      },
      {
        heading: 'Fair use',
        body: [
          [
            'Don’t try to access another person’s journal or another community’s data, or get around security or role permissions',
            'Don’t overload, copy, reverse-engineer or resell the service',
          ],
        ],
      },
      {
        heading: 'Price',
        body: [
          `${name} is currently free. If we introduce paid features, we’ll tell you the price clearly in advance and you’ll choose whether to pay; we won’t charge you without your agreement. Nothing will limit your rights under the Australian Consumer Law. The app doesn’t take donations.`,
        ],
      },
      {
        heading: 'Availability and changes',
        body: [
          'The app is new and still being built. We work to keep it running, but can’t promise it will always be available or free of errors.',
          'We may change or stop features. If we ever shut the service down, we’ll give you at least 30 days’ notice.',
        ],
      },
      {
        heading: 'Consumer law and liability',
        body: [
          'Our services come with guarantees that cannot be excluded under the Australian Consumer Law. Nothing in these terms limits those rights.',
          'Otherwise, to the extent the law allows, we aren’t liable for indirect losses, and our total liability is limited to resupplying the service or the amount you paid us in the previous 12 months.',
        ],
      },
      {
        heading: 'Ending',
        body: ['You can stop using the app and delete your account at any time. We can close accounts that break these terms or the law.'],
      },
      {
        heading: 'Law and contact',
        body: [
          `These terms are governed by the laws of ${orPlaceholder(BUSINESS.governingState)}, Australia. Contact: ${contact()}${BUSINESS.address ? `, ${BUSINESS.address}` : ''}.`,
          'If we change these terms, we’ll tell you in the app before the changes take effect.',
        ],
      },
    ],
  };
}

function cookies(): LegalDoc {
  return {
    title: 'Cookies and storage',
    summary: `Updated ${POLICIES_UPDATED}. ${name} uses no tracking or advertising cookies, so there’s nothing to consent to.`,
    sections: [
      {
        heading: 'What we store on your device',
        body: [
          'Only what the app needs to work:',
          [
            'Your sign-in session, so you stay signed in',
            'Your preferences: light or dark mode, vibration, and your daily reminder time',
          ],
          'In the phone app this lives in the app’s private storage. In a web browser it’s kept in local storage rather than cookies.',
        ],
      },
      {
        heading: 'What we don’t use',
        body: [
          'No analytics, advertising, social-media or other third-party cookies or trackers. Because everything stored is strictly necessary for the app to work, we don’t show a cookie consent banner. If that ever changes, we’ll ask for your consent first.',
        ],
      },
      {
        heading: 'Clearing it',
        body: ['Signing out removes your session. Deleting the app, or clearing your browser’s site data, removes everything else.'],
      },
    ],
  };
}
