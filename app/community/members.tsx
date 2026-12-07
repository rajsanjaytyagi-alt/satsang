import { router } from 'expo-router';
import React, { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SettingsGroup, SettingsRow } from '@/components/settings/SettingsList';
import { Button } from '@/components/ui/Button';
import { Pill } from '@/components/ui/Pill';
import { Sheet } from '@/components/ui/Sheet';
import { fonts, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/AuthContext';
import { fetchMembers, leaveCommunity, setMemberRole } from '@/lib/data/communities';
import { confirm, showError } from '@/lib/dialog';
import { initials } from '@/lib/format';
import { ROLE_LABEL, usePermission } from '@/lib/permissions';
import { createStyles } from '@/lib/theme';
import { useScreenData } from '@/lib/useScreenData';
import type { CommunityMember, CommunityRole } from '@/types/database';

const ROLES: { role: CommunityRole; detail: string }[] = [
  { role: 'admin', detail: 'Everything leaders can do, plus manage members' },
  { role: 'leader', detail: 'Post announcements and events, see leaders-only requests' },
  { role: 'member', detail: 'Read notices and events, share prayer requests' },
];

export default function MembersScreen() {
  const styles = useStyles();
  const { current, memberships, setCurrentCommunity, refreshProfile, isDemo, setDemoRole } = useAuth();
  const canManage = usePermission('manageMembers');
  const communityId = current?.community.id ?? null;
  const { data: members, setData } = useScreenData<CommunityMember[]>(communityId ? () => fetchMembers(communityId) : null, [], {
    realtime: ['community_members'],
    key: communityId ?? '',
  });
  const [editing, setEditing] = useState<CommunityMember | null>(null);

  if (!current) return null;

  async function changeRole(member: CommunityMember, role: CommunityRole) {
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
      showError(e, 'Couldn’t change the role');
    }
  }

  async function leave() {
    const ok = await confirm({
      title: `Leave ${current!.community.name}?`,
      message: 'Your prayer requests in this community are removed. Your journal isn’t affected.',
      confirmLabel: 'Leave',
      destructive: true,
    });
    if (!ok) return;
    try {
      await leaveCommunity(current!.community.id);
      await refreshProfile({ background: true });
      router.back();
    } catch (e) {
      showError(e, 'Couldn’t leave the community');
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {canManage && (
        <View style={styles.code} accessible accessibilityLabel={`Join code ${current.community.join_code.split('').join(' ')}`}>
          <Text style={styles.codeLabel}>Join code</Text>
          <Text style={styles.codeValue} selectable>
            {current.community.join_code}
          </Text>
          <Text style={styles.codeHint}>Share it with people you’d like to join. Anyone with the code can join.</Text>
        </View>
      )}

      <SettingsGroup title={`${members.length} members`} footer={canManage ? 'Tap someone to change their role.' : undefined}>
        {members.map((m, i) => (
          <Pressable
            key={m.id}
            disabled={!canManage}
            onPress={() => setEditing(m)}
            accessibilityRole={canManage ? 'button' : 'text'}
            accessibilityLabel={`${m.display_name}, ${ROLE_LABEL[m.role]}`}
            style={({ pressed }) => [styles.member, i < members.length - 1 && styles.rule, pressed && { opacity: 0.7 }]}>
            <View style={styles.avatar}>
              <Text style={styles.avatarText}>{initials(m.display_name)}</Text>
            </View>
            <Text style={styles.name} numberOfLines={1}>
              {m.display_name}
              {m.user_id === current.member.user_id ? ' (you)' : ''}
            </Text>
            {m.role !== 'member' && <Pill label={ROLE_LABEL[m.role]} tone={m.role === 'admin' ? 'primary' : 'info'} />}
          </Pressable>
        ))}
      </SettingsGroup>

      {memberships.length > 1 && (
        <SettingsGroup title="Switch community">
          {memberships.map((m, i) => (
            <SettingsRow
              key={m.community.id}
              icon={m.community.id === current.community.id ? 'checkmark-circle' : 'ellipse-outline'}
              title={m.community.name}
              value={ROLE_LABEL[m.member.role]}
              onPress={() => setCurrentCommunity(m.community.id)}
              last={i === memberships.length - 1}
            />
          ))}
        </SettingsGroup>
      )}

      <SettingsGroup>
        <SettingsRow icon="add-circle-outline" title="Join or start another community" href="/community/join" />
        {!isDemo && <SettingsRow icon="exit-outline" title="Leave this community" danger onPress={leave} last />}
      </SettingsGroup>

      <Sheet visible={!!editing} onClose={() => setEditing(null)} title={editing ? editing.display_name : ''} subtitle="Choose a role">
        {ROLES.map(({ role, detail }) => (
          <Pressable
            key={role}
            accessibilityRole="radio"
            aria-checked={editing?.role === role}
            onPress={() => editing && changeRole(editing, role)}
            style={[styles.choice, editing?.role === role && styles.choiceActive]}>
            <Text style={styles.choiceTitle}>{ROLE_LABEL[role]}</Text>
            <Text style={styles.choiceDetail}>{detail}</Text>
          </Pressable>
        ))}
        <Button title="Cancel" variant="ghost" onPress={() => setEditing(null)} />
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
