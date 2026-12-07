import { APP_NAME } from '@/constants/app';

/**
 * Your business details, shown on the Help & legal page and in the privacy
 * policy and terms. Fill these in before launch; anything left empty shows
 * as "To be added" so it's obvious what's missing.
 */
export const BUSINESS = {
  /** The legal entity that runs the app, e.g. your name (sole trader) or "Example Pty Ltd". */
  legalName: '',
  /** Australian Business Number, e.g. "12 345 678 901". */
  abn: '',
  /** A postal address for legal notices (a PO box is fine). */
  address: '',
  /** Where support requests and privacy questions go. */
  supportEmail: '',
  /** State or territory whose laws govern the terms, e.g. "New South Wales". */
  governingState: '',
  /** The name people see. Comes from app.json. */
  tradingName: APP_NAME,
};

/**
 * Social accounts shown under Settings → Follow us. Put the full link
 * (https://...). Leave a link empty to hide it; with none set, the section
 * doesn't appear.
 */
export const SOCIALS: { label: string; icon: 'logo-instagram' | 'logo-tiktok' | 'logo-facebook' | 'logo-linkedin' | 'logo-youtube' | 'logo-x' | 'globe-outline'; url: string }[] = [
  { label: 'Instagram', icon: 'logo-instagram', url: '' },
  { label: 'TikTok', icon: 'logo-tiktok', url: '' },
  { label: 'Facebook', icon: 'logo-facebook', url: '' },
  { label: 'LinkedIn', icon: 'logo-linkedin', url: '' },
  { label: 'YouTube', icon: 'logo-youtube', url: '' },
  { label: 'Website', icon: 'globe-outline', url: '' },
];

/** Flip to true once a lawyer has reviewed the policies. Until then the
 * documents say they're drafts. */
export const LEGAL_REVIEWED = false;

/** Update when you change any policy. */
export const POLICIES_UPDATED = '8 December 2026';

/** Minimum age to make an account (see the privacy policy). */
export const MINIMUM_AGE = 13;

/** From this age people consent for themselves; younger users (13 up to
 * this) need a parent or guardian's agreement at sign-up. Legal review needed. */
export const SELF_CONSENT_AGE = 16;

export const orPlaceholder = (value: string) => value.trim() || 'To be added';
