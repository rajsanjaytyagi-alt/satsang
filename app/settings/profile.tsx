import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { SettingsGroup } from '@/components/settings/SettingsList';
import { Button } from '@/components/ui/Button';
import { TextField } from '@/components/ui/TextField';
import { spacing } from '@/constants/theme';
import { useAuth } from '@/lib/AuthContext';
import { ROLE_LABEL } from '@/lib/permissions';
import { showError } from '@/lib/dialog';
import { successFeedback } from '@/lib/haptics';
import { createStyles } from '@/lib/theme';

const MAX_NAME = 80;

export default function ProfileScreen() {
  const styles = useStyles();
  const { profile, memberships, session, isDemo, renameSelf } = useAuth();
  const [name, setName] = useState(profile?.display_name ?? '');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const changed = !!profile && name.trim() !== profile.display_name;

  async function save() {
    setError(null);
    setSaved(false);
    if (!name.trim()) return setError('Enter your name.');
    setSaving(true);
    try {
      await renameSelf(name);
      successFeedback();
      setSaved(true);
    } catch (e) {
      showError(e, 'Couldn’t save your name');
    } finally {
      setSaving(false);
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <View style={{ gap: spacing.md }}>
        <TextField
          label="Your name"
          value={name}
          onChangeText={(v) => {
            setName(v);
            setSaved(false);
          }}
          autoComplete="name"
          textContentType="name"
          maxLength={MAX_NAME}
          returnKeyType="done"
          onSubmitEditing={() => changed && save()}
          hint={saved ? 'Saved. Your communities see the new name.' : 'The name people in your communities see.'}
          error={error}
        />
        <Button title="Save name" onPress={save} loading={saving} disabled={!changed} />
      </View>

      <SettingsGroup title="Account" footer="To change your password, sign out and use “Forgot password?”.">
        <Detail label="Email" value={isDemo ? 'Demo account' : (session?.user.email ?? '')} last />
      </SettingsGroup>

      <SettingsGroup
        title="Your communities"
        footer={memberships.length ? 'Only people in a community can see that you belong to it. An admin can change your role.' : 'You haven’t joined a community. Your journal and daily verse work without one.'}>
        {memberships.map((m, i) => (
          <Detail key={m.community.id} label={m.community.name} value={ROLE_LABEL[m.member.role]} last={i === memberships.length - 1} />
        ))}
      </SettingsGroup>
    </ScrollView>
  );
}

function Detail({ label, value, last }: { label: string; value: string; last?: boolean }) {
  const styles = useStyles();
  return (
    <View style={[styles.detail, !last && styles.detailRule]} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue} numberOfLines={1} selectable>
        {value}
      </Text>
    </View>
  );
}

const useStyles = createStyles(({ colors, type }) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: spacing.lg, paddingBottom: spacing.xxxl, gap: spacing.xl, maxWidth: 680, width: '100%', alignSelf: 'center' },
    detail: { flexDirection: 'row', justifyContent: 'space-between', gap: spacing.lg, paddingHorizontal: spacing.md, paddingVertical: spacing.md },
    detailRule: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
    detailLabel: type.small,
    detailValue: { ...type.body, color: colors.text, flexShrink: 1, textAlign: 'right' },
  })
);
