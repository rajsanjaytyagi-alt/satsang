import i18n from '@/lib/i18n';
import en from '@/lib/i18n/en';

describe('app text', () => {
  it('fills in names and plurals', () => {
    expect(i18n.t('members.count', { count: 1 })).toBe('1 member');
    expect(i18n.t('members.count', { count: 7 })).toBe('7 members');
    expect(i18n.t('members.leaveTitle', { name: 'Shanti Mandir' })).toBe('Leave Shanti Mandir?');
  });

  it('has a label for every role and org type', () => {
    for (const role of ['admin', 'teacher', 'member'] as const) {
      expect(en.roles[role]).toBeTruthy();
      expect(en.roles[`${role}Detail`]).toBeTruthy();
    }
    for (const kind of Object.keys(en.orgKind)) expect(i18n.t(`orgKind.${kind}` as 'orgKind.temple')).not.toMatch(/^orgKind\./);
  });
});
