import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SettingsGroup, SettingsRow, SettingsToggle } from '@/components/settings/SettingsList';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { TextField } from '@/components/ui/TextField';
import { fonts, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/AuthContext';
import { createInvite, fetchInvites, revokeInvite, updateOrgSettings } from '@/lib/data/orgs';
import { confirm, notify, showError } from '@/lib/dialog';
import { successFeedback } from '@/lib/haptics';
import { useTranslation } from '@/lib/i18n';
import { usePermission } from '@/lib/permissions';
import { createStyles } from '@/lib/theme';
import { useScreenData } from '@/lib/useScreenData';
import type { Invite } from '@/types/database';

/** Admins only: the org's details, optional features and extra invite codes. */
export default function OrgSettingsScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  const { current, isDemo, refreshProfile } = useAuth();
  const isAdmin = usePermission('manageOrg');
  const org = current?.org;
  const [name, setName] = useState(org?.name ?? '');
  const [suburb, setSuburb] = useState(org?.suburb ?? '');
  const [requestsOn, setRequestsOn] = useState(org?.prayer_requests_enabled ?? false);
  const [busy, setBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const invites = useScreenData<Invite[]>(org && !isDemo ? () => fetchInvites(org.id) : null, [], { key: org?.id ?? '' });

  if (!org || !isAdmin) return null;

  async function reloadOrg() {
    // The demo store changed in place; real orgs reload from the server.
    await refreshProfile({ background: true });
  }

  async function saveDetails() {
    setBusy(true);
    setSaved(false);
    try {
      await updateOrgSettings(org!.id, { name: name.trim(), suburb: suburb.trim() || null });
      await reloadOrg();
      successFeedback();
      setSaved(true);
    } catch (e) {
      showError(e, t('orgSettings.failed'));
    } finally {
      setBusy(false);
    }
  }

  async function toggleRequests(on: boolean) {
    setRequestsOn(on);
    try {
      await updateOrgSettings(org!.id, { prayer_requests_enabled: on });
      await reloadOrg();
    } catch (e) {
      setRequestsOn(!on);
      showError(e, t('orgSettings.failed'));
    }
  }

  async function newInvite() {
    if (isDemo) return notify(t('common.demoTitle'), t('orgSettings.demoInvites'));
    try {
      await createInvite(org!.id, { validDays: 7 });
      invites.reload();
    } catch (e) {
      showError(e, t('orgSettings.failed'));
    }
  }

  async function revoke(invite: Invite) {
    const ok = await confirm({ title: t('orgSettings.revokeTitle'), message: t('orgSettings.revokeMessage'), confirmLabel: t('orgSettings.revoke'), destructive: true });
    if (!ok) return;
    try {
      await revokeInvite(invite.id);
      invites.reload();
    } catch (e) {
      showError(e, t('orgSettings.failed'));
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Card style={styles.card}>
        <Text style={styles.heading}>{t('orgSettings.details')}</Text>
        <TextField label={t('orgSettings.nameLabel')} value={name} onChangeText={setName} maxLength={80} />
        <TextField label={t('orgSettings.suburbLabel')} value={suburb} onChangeText={setSuburb} maxLength={80} hint={saved ? t('orgSettings.saved') : undefined} />
        <Button title={t('common.save')} variant="secondary" onPress={saveDetails} loading={busy} disabled={name.trim().length < 3} />
      </Card>

      <SettingsGroup title={t('orgSettings.features')}>
        <SettingsToggle
          icon="heart-outline"
          title={t('orgSettings.prayerRequests')}
          detail={t('orgSettings.prayerRequestsDetail')}
          value={requestsOn}
          onChange={toggleRequests}
          last
        />
      </SettingsGroup>

      <SettingsGroup title={t('orgSettings.invites')} footer={t('orgSettings.invitesFooter')}>
        {invites.data.map((inv) => (
          <SettingsRow
            key={inv.id}
            icon="ticket-outline"
            title={inv.code}
            detail={[
              t('orgSettings.inviteUses', { uses: inv.uses }),
              inv.expires_at ? t('orgSettings.inviteExpires', { date: new Date(inv.expires_at).toLocaleDateString() }) : null,
            ]
              .filter(Boolean)
              .join(' · ')}
            value={t('orgSettings.revoke')}
            onPress={() => revoke(inv)}
          />
        ))}
        <SettingsRow icon="add-circle-outline" title={t('orgSettings.newInvite')} onPress={newInvite} last />
      </SettingsGroup>
      {invites.data.length === 0 && (
        <View style={styles.note}>
          <Text style={styles.small}>{t('orgSettings.noInvites')}</Text>
        </View>
      )}
    </ScrollView>
  );
}

const useStyles = createStyles(({ colors, type }) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: spacing.lg, paddingBottom: spacing.xxxl, gap: spacing.xl, maxWidth: 680, width: '100%', alignSelf: 'center' },
    card: { gap: spacing.md },
    heading: { ...type.subheading, fontFamily: fonts.bold },
    note: { paddingHorizontal: spacing.sm, marginTop: -spacing.md },
    small: { ...type.small },
  })
);
