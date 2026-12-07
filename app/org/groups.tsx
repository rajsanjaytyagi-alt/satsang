import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SettingsGroup, SettingsRow, SettingsToggle } from '@/components/settings/SettingsList';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { TextField } from '@/components/ui/TextField';
import { spacing } from '@/constants/theme';
import { useAuth } from '@/lib/AuthContext';
import { createSegment, deleteSegment, fetchMySegmentIds, fetchSegments, joinSegment, leaveSegment } from '@/lib/data/orgs';
import { confirm, showError } from '@/lib/dialog';
import { useTranslation } from '@/lib/i18n';
import { usePermission } from '@/lib/permissions';
import { createStyles } from '@/lib/theme';
import { useScreenData } from '@/lib/useScreenData';
import type { Segment, SegmentKind } from '@/types/database';

/** Members choose the open groups they belong to; admins add and remove groups. */
export default function GroupsScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  const { current } = useAuth();
  const isAdmin = usePermission('manageOrg');
  const orgId = current?.org.id ?? '';
  const membershipId = current?.member.id ?? '';
  const segments = useScreenData<Segment[]>(orgId ? () => fetchSegments(orgId) : null, [], { key: orgId });
  const mine = useScreenData<string[]>(membershipId ? () => fetchMySegmentIds(membershipId) : null, [], { key: membershipId });

  if (!current) return null;

  async function toggle(segment: Segment, on: boolean) {
    mine.setData((ids) => (on ? [...ids, segment.id] : ids.filter((id) => id !== segment.id)));
    try {
      if (on) await joinSegment(segment.id, membershipId);
      else await leaveSegment(segment.id, membershipId);
    } catch (e) {
      mine.reload();
      showError(e, t('groups.failed'));
    }
  }

  async function remove(segment: Segment) {
    const ok = await confirm({
      title: t('groups.removeTitle', { name: segment.name }),
      message: t('groups.removeMessage'),
      confirmLabel: t('common.remove'),
      destructive: true,
    });
    if (!ok) return;
    try {
      await deleteSegment(segment.id);
      segments.reload();
    } catch (e) {
      showError(e, t('groups.failed'));
    }
  }

  const open = segments.data.filter((s) => s.kind === 'open');
  const assigned = segments.data.filter((s) => s.kind === 'assigned');

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Text style={styles.intro}>{t('groups.intro', { org: current.org.name })}</Text>

      <SettingsGroup title={t('groups.yours')} footer={open.length ? t('groups.yoursFooter') : t('groups.none')}>
        {open.map((s, i) => (
          <SettingsToggle
            key={s.id}
            icon="people-outline"
            title={s.name}
            value={mine.data.includes(s.id)}
            onChange={(on) => toggle(s, on)}
            last={i === open.length - 1}
          />
        ))}
      </SettingsGroup>

      {assigned.length > 0 && (
        <SettingsGroup title={t('groups.assigned')} footer={t('groups.assignedFooter')}>
          {assigned.map((s, i) => (
            <SettingsRow
              key={s.id}
              icon={mine.data.includes(s.id) ? 'checkmark-circle' : 'lock-closed-outline'}
              title={s.name}
              detail={mine.data.includes(s.id) ? t('groups.member') : undefined}
              chevron={false}
              last={i === assigned.length - 1}
            />
          ))}
        </SettingsGroup>
      )}

      {isAdmin && (
        <>
          <AddGroupCard orgId={orgId} onAdded={segments.reload} />
          {segments.data.length > 0 && (
            <SettingsGroup>
              {segments.data.map((s, i) => (
                <SettingsRow
                  key={s.id}
                  icon="trash-outline"
                  title={t('groups.removeRow', { name: s.name })}
                  danger
                  onPress={() => remove(s)}
                  last={i === segments.data.length - 1}
                />
              ))}
            </SettingsGroup>
          )}
        </>
      )}
    </ScrollView>
  );
}

function AddGroupCard({ orgId, onAdded }: { orgId: string; onAdded: () => void }) {
  const styles = useStyles();
  const { t } = useTranslation();
  const [name, setName] = useState('');
  const [kind, setKind] = useState<SegmentKind>('open');
  const [busy, setBusy] = useState(false);

  async function add() {
    if (!name.trim()) return;
    setBusy(true);
    try {
      await createSegment(orgId, name, kind);
      setName('');
      onAdded();
    } catch (e) {
      showError(e, t('groups.failed'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card style={styles.card}>
      <Text style={styles.heading}>{t('groups.manageHeading')}</Text>
      <TextField label={t('groups.nameLabel')} value={name} onChangeText={setName} maxLength={40} placeholder={t('groups.namePlaceholder')} />
      <View>
        <SegmentedControl
          options={[
            { value: 'open', label: t('groups.open') },
            { value: 'assigned', label: t('groups.adminOnly') },
          ]}
          value={kind}
          onChange={setKind}
        />
      </View>
      <Button title={t('groups.add')} variant="secondary" icon="add" onPress={add} loading={busy} disabled={!name.trim()} />
    </Card>
  );
}

const useStyles = createStyles(({ colors, type }) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: spacing.lg, paddingBottom: spacing.xxxl, gap: spacing.xl, maxWidth: 680, width: '100%', alignSelf: 'center' },
    intro: { ...type.body, color: colors.textMuted, lineHeight: 22 },
    card: { gap: spacing.md },
    heading: type.subheading,
  })
);
