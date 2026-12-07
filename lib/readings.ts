// Daily verses from the Bhagavad Gita, English translation by Annie Besant
// (1895), which is in the public domain. Shown with attribution on Today.
//
// TO DO before launch: this is a small starter set for the demo. Replace it
// with the full text imported from a verified public-domain source, and have
// Raj approve the selection and wording.

export const READING_SOURCE = {
  work: 'Bhagavad Gita',
  translator: 'Annie Besant',
  year: 1895,
  note: 'English translation in the public domain.',
};

export interface Verse {
  /** Chapter.verse, e.g. "2.47". */
  ref: string;
  chapter: number;
  text: string;
}

export const VERSES: Verse[] = [
  {
    ref: '2.47',
    chapter: 2,
    text: 'Thy business is with the action only, never with its fruits; so let not the fruit of action be thy motive, nor be thou to inaction attached.',
  },
  {
    ref: '2.14',
    chapter: 2,
    text: 'The contacts of matter, O son of Kunti, giving cold and heat, pleasure and pain, they come and go, impermanent; endure them bravely, O Bharata.',
  },
  {
    ref: '2.20',
    chapter: 2,
    text: 'He is not born, nor doth he die; nor having been, ceaseth he any more to be; unborn, perpetual, eternal and ancient, he is not slain when the body is slaughtered.',
  },
  {
    ref: '3.21',
    chapter: 3,
    text: 'Whatsoever a great man doeth, that other men also do; the standard he setteth up, by that the people go.',
  },
  {
    ref: '6.5',
    chapter: 6,
    text: 'Let him raise the self by the Self, and not let the self become depressed; for verily is the Self the friend of the self, and also the Self the self’s enemy.',
  },
  {
    ref: '9.26',
    chapter: 9,
    text: 'He who offereth to Me with devotion a leaf, a flower, a fruit, water, that I accept from the striving self, offered as it is with devotion.',
  },
  {
    ref: '18.66',
    chapter: 18,
    text: 'Abandoning all duties, come unto Me alone for shelter; sorrow not, I will liberate thee from all sins.',
  },
];

/** Whole days since 1 Jan 2000 in local time, so the verse changes at local midnight. */
export function dayNumber(date: Date) {
  const local = Date.UTC(date.getFullYear(), date.getMonth(), date.getDate());
  return Math.floor((local - Date.UTC(2000, 0, 1)) / 86400000);
}

/** The same verse all day for everyone, moving on one each day. */
export function verseForDate(date: Date, verses: Verse[] = VERSES): Verse {
  const n = verses.length;
  return verses[((dayNumber(date) % n) + n) % n];
}

export function findVerse(ref: string | null | undefined, verses: Verse[] = VERSES) {
  return ref ? verses.find((v) => v.ref === ref) : undefined;
}
