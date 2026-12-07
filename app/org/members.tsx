import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SettingsGroup, SettingsRow } from '@/components/settings/SettingsList';
import { Button } from '@/components/ui/Button';
import { Pill } from '@/components/ui/Pill';
import { Sheet } from '@/components/ui/Sheet';
import { fonts, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/AuthContext';
import { fetchMembers, leaveOrg, setMemberRole } from '@/lib/data/orgs';
import { confirm, showError } from '@/lib/dialog';
import { initials } from '@/lib/format';
import { usePermission } from '@/lib/permissions';
import { useTranslation } from '@/lib/i18n';
import { createStyles } from '@/lib/theme';
import { useScreenData } from '@/lib/useScreenData';
import type { Member, OrgRole } from '@/types/database';

const ROLES: OrgRole[] = ['admin', 'teacher', 'member'];

export default function MembersScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  const { current, memberships, setCurrentOrg, refreshProfile, isDemo, setDemoRole } = useAuth();
  const canManage = usePermission('manageMembers');
  const canManageOrg = usePermission('manageOrg');
  const orgId = current?.org.id ?? null;
  const { data: members, setData } = useScreenData<Member[]>(orgId ? () => fetchMembers(orgId) : null, [], {
    realtime: ['memberships'],
    key: orgId ?? '',
  });
  const [editing, setEditing] = useState<Member | null>(null);

  if (!current) return null;

  async function changeRole(member: Member, role: OrgRole) {
    setEditing(null);
    setData((list) => list.map((m) => (m.id === member.id ? { ...m, role } : m)));
    try {
      await setMemberRole(member.id, role);
      if (member.user_id === current?.member.user_id) {
        if (isDemo) setDemoRole(role);
        else await refreshProfile({ background: true });
      }
    } catch (e) {
      setData((list) => list.map((m) => (m.id === member.id ? member : m)));
      showError(e, t('members.roleFailed'));
    }
  }

  async function leave() {
    const ok = await confirm({
      title: t('members.leaveTitle', { name: current!.org.name }),
      message: t('members.leaveMessage'),
      confirmLabel: t('members.leaveConfirm'),
      destructive: true,
    });
    if (!ok) return;
    try {
      await leaveOrg(current!.org.id);
      await refreshProfile({ background: true });
      router.back();
    } catch (e) {
      showError(e, t('members.leaveFailed'));
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {canManage && (
        <View style={styles.code} accessible accessibilityLabel={`${t('members.joinCode')} ${current.org.join_code.split('').join(' ')}`}>
          <Text style={styles.codeLabel}>{t('members.joinCode')}</Text>
          <Text style={styles.codeValue} selectable>
            {current.org.join_code}
          </Text>
          <Text style={styles.codeHint}>{t('members.joinCodeHint')}</Text>
        </View>
      )}

      <SettingsGroup>
        <SettingsRow icon="pricetags-outline" title={t('members.groups')} detail={t('members.groupsDetail')} href="/org/groups" last={!canManageOrg} />
        {canManageOrg && (
          <SettingsRow icon="options-outline" title={t('members.settings')} detail={t('members.settingsDetail')} href="/org/settings" last />
        )}
      </SettingsGroup>

      <SettingsGroup title={t('members.count', { count: members.length })} footer={canManage ? t('members.tapToChange') : undefined}>
        {members.map((m, i) => (
          <Pressable
            key={m.id}
            disabled={!canManage}
            onPress={() => setEditing(m)}
            accessibilityRole={canManage ? 'button' : 'text'}
            accessibilityLabel={`${m.display_name}, ${t(`roles.${m.role}`)}`}
            style={({ pressed }) => [styles.member, i < members.length - 1 && styles.rule, pressed && { opacity: 0.7 }]}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initials(m.display_name)}</Text>
            </View>
            <Text style={styles.name} numberOfLines={1}>
              {m.display_name}
              {m.user_id === current.member.user_id ? t('members.you') : ''}
            </Text>
            {m.role !== 'member' && <Pill label={t(`roles.${m.role}`)} tone={m.role === 'admin' ? 'primary' : 'info'} />}
          </Pressable>
        ))}
      </SettingsGroup>

      {memberships.length > 1 && (
        <SettingsGroup title={t('members.switchHeading')}>
          {memberships.map((m, i) => (
            <SettingsRow
              key={m.org.id}
              icon={m.org.id === current.org.id ? 'checkmark-circle' : 'ellipse-outline'}
              title={m.org.name}
              value={t(`roles.${m.member.role}`)}
              onPress={() => setCurrentOrg(m.org.id)}
              last={i === memberships.length - 1}
            />
          ))}
        </SettingsGroup>
      )}

      <SettingsGroup>
        <SettingsRow icon="add-circle-outline" title={t('members.joinAnother')} href="/org/join" last={isDemo} />
        {!isDemo && <SettingsRow icon="exit-outline" title={t('members.leave')} danger onPress={leave} last />}
      </SettingsGroup>

      <Sheet visible={!!editing} onClose={() => setEditing(null)} title={editing ? editing.display_name : ''} subtitle={t('members.chooseRole')}>
        {ROLES.map((role) => (
          <Pressable
            key={role}
            accessibilityRole="radio"
            aria-checked={editing?.role === role}
            onPress={() => editing && changeRole(editing, role)}
            style={[styles.choice, editing?.role === role && styles.choiceActive]}>
            <Text style={styles.choiceTitle}>{t(`roles.${role}`)}</Text>
            <Text style={styles.choiceDetail}>{t(`roles.${role}Detail`)}</Text>
          </Pressable>
        ))}
        <Button title={t('common.cancel')} variant="ghost" onPress={() => setEditing(null)} />
      </Sheet>
    </ScrollView>
  );
}

const useStyles = createStyles(({ colors, type, shadow }) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: spacing.lg, paddingBottom: spacing.xxxl, gap: spacing.xl, maxWidth: 680, width: '100%', alignSelf: 'center' },
    code: {
      padding: spacing.lg,
      borderRadius: radius.lg,
      backgroundColor: colors.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
      alignItems: 'center',
      gap: spacing.xs,
      ...shadow.card,
    },
    codeLabel: type.overline,
    codeValue: { fontFamily: fonts.bold, fontSize: 30, letterSpacing: 4, color: colors.primary },
    codeHint: { ...type.small, textAlign: 'center' },
    member: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm, minHeight: 56 },
    rule: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
    avatar: { width: 36, height: 36, borderRadius: 18, backgroundColor: colors.primarySoft, alignItems: 'center', justifyContent: 'center' },
    avatarText: { fontFamily: fonts.bold, fontSize: 13, color: colors.primary },
    name: { ...type.body, flex: 1 },
    choice: { padding: spacing.md, borderRadius: radius.md, borderWidth: 1, borderColor: colors.border, backgroundColor: colors.surface, gap: 2 },
    choiceActive: { borderColor: colors.primary, backgroundColor: colors.primarySoft },
    choiceTitle: type.bodyStrong,
    choiceDetail: type.small,
  })
);
