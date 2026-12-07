// The words behind Settings → Getting started, FAQ and About. Everything
// here describes what the app does today; keep it in step with features.

import { APP_NAME } from '@/constants/app';
import type { LegalDoc } from '@/lib/legal';

export type HelpPageKey = 'getting-started' | 'faq' | 'about';

export const HELP_TITLES: Record<HelpPageKey, string> = {
  'getting-started': 'Getting started',
  faq: 'Questions and answers',
  about: `About ${APP_NAME}`,
};

export function helpPage(key: HelpPageKey): LegalDoc {
  switch (key) {
    case 'getting-started':
      return gettingStarted();
    case 'faq':
      return faq();
    case 'about':
      return about();
  }
}

function gettingStarted(): LegalDoc {
  return {
    title: HELP_TITLES['getting-started'],
    summary: `A few steps to make ${APP_NAME} part of your day.`,
    sections: [
      {
        heading: '1. Read today’s verse',
        body: ['The Today tab shows one verse from the Bhagavad Gita each day. Everyone sees the same verse, and it changes at midnight.'],
      },
      {
        heading: '2. Set a daily reminder',
        body: ['Tap “Set a daily reminder” on Today, or go to Settings → Notifications, and choose a time. The reminder is set on your phone; nothing is sent to us.'],
      },
      {
        heading: '3. Write in your journal',
        body: [
          'Tap “Reflect in your journal” under the verse, or New entry on the Journal tab. Write a thought, a prayer or something you’re grateful for. Only you can ever read it.',
        ],
      },
      {
        heading: '4. Join your community',
        body: [
          'Ask your temple, gurdwara or community group for its join code (it’s often on a poster at the entrance), then tap Join with a code on the Community tab.',
        ],
      },
      {
        heading: '5. Share and support prayer requests',
        body: [
          'If your community has prayer requests turned on, open Community → Prayer requests and share what’s on your heart. For each request choose Leaders only, Everyone or Anonymous. Tap “I’m praying” on others’ requests to let them know.',
        ],
      },
    ],
  };
}

function faq(): LegalDoc {
  return {
    title: HELP_TITLES.faq,
    summary: 'Short answers to common questions.',
    sections: [
      {
        heading: 'Who can read my journal?',
        body: ['Only you. Community admins and teachers can’t, and other members can’t. It’s protected in the database itself, not just hidden in the app.'],
      },
      {
        heading: 'Who sees my prayer requests?',
        body: [
          'You choose each time. Leaders only: the community’s admins and teachers, with your name. Everyone: every member, with your name. Anonymous: every member, without your name.',
        ],
      },
      {
        heading: 'Do I need to join a community?',
        body: ['No. The daily verse, reminder and journal work on their own. Communities add events, announcements and prayer requests.'],
      },
      {
        heading: 'Can I be in more than one community?',
        body: ['Yes. Join another from Community → Members (the people icon), and switch between them there.'],
      },
      {
        heading: 'What do the roles mean?',
        body: [
          [
            'Admin: runs the community: posts notices, shares the join code, manages members, groups and settings',
            'Teacher: adds events, sees leaders-only prayer requests, and can remove requests',
            'Member: reads notices and events, joins groups, and shares prayer requests where they’re turned on',
          ],
        ],
      },
      {
        heading: 'Which translation is the daily verse from?',
        body: ['The English translation of the Bhagavad Gita by Annie Besant, published in 1895, which is in the public domain.'],
      },
      {
        heading: 'Is it free?',
        body: [`Yes. ${APP_NAME} doesn’t show ads, sell data or take donations.`],
      },
      {
        heading: 'How do I delete my account?',
        body: ['Settings → Delete account. Everything you’ve written is deleted straight away.'],
      },
    ],
  };
}

function about(): LegalDoc {
  return {
    title: HELP_TITLES.about,
    summary: `${APP_NAME} is a calm daily companion for spiritual practice, and a simple shared space for your community.`,
    sections: [
      {
        heading: 'What it’s for',
        body: [
          'A verse to start the day, a private place to reflect, and a way for your temple, gurdwara or community group to share notices and events without a busy group chat.',
        ],
      },
      {
        heading: 'Our promises',
        body: [
          [
            'Your journal is yours alone',
            'No ads, no tracking, no selling your data',
            'No streaks or badges to make you feel guilty',
            'Delete everything any time',
          ],
        ],
      },
      {
        heading: 'Starting with the Hindu tradition',
        body: [`${APP_NAME} begins with the Bhagavad Gita and Hindu communities, and is built so other traditions can join later.`],
      },
    ],
  };
}
