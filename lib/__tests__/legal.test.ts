import { LEGAL_TITLES, legalDoc, type LegalDocKey } from '@/lib/legal';

const text = (key: LegalDocKey) => JSON.stringify(legalDoc(key));

it('builds every document with content', () => {
  for (const key of Object.keys(LEGAL_TITLES) as LegalDocKey[]) {
    const doc = legalDoc(key);
    expect(doc.title).toBe(LEGAL_TITLES[key]);
    expect(doc.sections.length).toBeGreaterThan(2);
  }
});

it('shows a visible placeholder until business details are filled in', () => {
  expect(text('privacy')).toContain('To be added');
});

it('keeps the promises the app relies on', () => {
  expect(text('privacy')).toContain('Delete account');
  expect(text('privacy')).toContain('oaic.gov.au');
  expect(text('terms')).toContain('Australian Consumer Law');
  expect(text('cookies')).toContain('No analytics');
});

it('treats faith information as sensitive and keeps the journal private', () => {
  expect(text('privacy')).toContain('sensitive information');
  expect(text('privacy')).toContain('express consent');
  expect(text('privacy')).toContain('Your journal: only you');
  expect(text('privacy')).toContain('parent or guardian');
  expect(text('terms')).toContain('not a source of religious authority');
});
