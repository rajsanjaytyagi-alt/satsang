import { router } from 'expo-router';
import React, { useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Button } from '@/components/ui/Button';
import { Card } from '@/components/ui/Card';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { TextField } from '@/components/ui/TextField';
import { spacing } from '@/constants/theme';
import { useAuth } from '@/lib/AuthContext';
import { createOrg, fetchTraditions, joinOrg } from '@/lib/data/orgs';
import { notify } from '@/lib/dialog';
import { successFeedback } from '@/lib/haptics';
import { useTranslation } from '@/lib/i18n';
import { createStyles } from '@/lib/theme';
import { useScreenData } from '@/lib/useScreenData';
import type { OrgKind, Tradition } from '@/types/database';

const SETUP_KINDS: OrgKind[] = ['temple', 'gurdwara', 'centre', 'community'];

export default function JoinOrgScreen() {
  const styles = useStyles();
  const { t } = useTranslation();
  const { isDemo, isPlatformAdmin, refreshProfile } = useAuth();
  const [code, setCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function join() {
    if (isDemo) {
      notify(t('common.demoTitle'), t('join.demoMessage'));
      return;
    }
    setError(null);
    if (!code.trim()) return setError(t('join.codeMissing'));
    setBusy(true);
    try {
      await joinOrg(code);
      await refreshProfile({ background: true });
      successFeedback();
      router.back();
    } catch (e) {
      const message = e instanceof Error ? e.message : '';
      setError(/valid|not found/i.test(message) ? t('join.codeWrong') : message || t('common.somethingWrong'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
      <Card style={styles.card}>
        <Text style={styles.heading}>{t('join.heading')}</Text>
        <Text style={styles.text}>{t('join.intro')}</Text>
        <TextField
          label={t('join.codeLabel')}
          value={code}
          onChangeText={(v) => setCode(v.toUpperCase())}
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={12}
          placeholder="SHANTI7"
          returnKeyType="go"
          onSubmitEditing={join}
          error={error}
        />
        <Button title={t('join.joinButton')} onPress={join} loading={busy} />
      </Card>

      {isPlatformAdmin && <SetUpOrgCard />}

      <View style={styles.note}>
        <Text style={styles.small}>{t('join.privacyNote')}</Text>
      </View>
    </ScrollView>
  );
}

/** Platform team only: concierge set-up of a new org. */
function SetUpOrgCard() {
  const styles = useStyles();
  const { t } = useTranslation();
  const { refreshProfile, setCurrentOrg } = useAuth();
  const { data: traditions } = useScreenData<Tradition[]>(fetchTraditions, []);
  const [name, setName] = useState('');
  const [suburb, setSuburb] = useState('');
  const [tradition, setTradition] = useState('hindu');
  const [kind, setKind] = useState<OrgKind>('temple');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function create() {
    setError(null);
    if (name.trim().length < 3) return setError(t('join.nameMissing'));
    setBusy(true);
    try {
      const org = await createOrg({ name, tradition, kind, suburb });
      await refreshProfile({ background: true });
      setCurrentOrg(org.id);
      successFeedback();
      router.replace('/org/members');
    } catch (e) {
      setError(e instanceof Error && e.message ? e.message : t('common.somethingWrong'));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Card style={styles.card}>
      <Text style={styles.heading}>{t('join.setupHeading')}</Text>
      <Text style={styles.text}>{t('join.setupIntro')}</Text>
      <TextField label={t('join.nameLabel')} value={name} onChangeText={setName} maxLength={80} placeholder={t('join.namePlaceholder')} error={error} />
      {traditions.length > 0 && (
        <View style={styles.field}>
          <Text style={styles.label}>{t('join.traditionLabel')}</Text>
          <SegmentedControl options={traditions.map((x) => ({ value: x.slug, label: x.name }))} value={tradition} onChange={setTradition} />
        </View>
      )}
      <View style={styles.field}>
        <Text style={styles.label}>{t('join.kindLabel')}</Text>
        <SegmentedControl options={SETUP_KINDS.map((k) => ({ value: k, label: t(`orgKind.${k}`) }))} value={kind} onChange={setKind} />
      </View>
      <TextField label={t('join.suburbLabel')} value={suburb} onChangeText={setSuburb} maxLength={80} />
      <Button title={t('join.setupButton')} variant="secondary" onPress={create} loading={busy} />
    </Card>
  );
}

const useStyles = createStyles(({ colors, type }) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: spacing.lg, gap: spacing.lg, maxWidth: 680, width: '100%', alignSelf: 'center' },
    card: { gap: spacing.md },
    heading: type.heading,
    text: { ...type.body, color: colors.textMuted, lineHeight: 22 },
    field: { gap: spacing.xs },
    label: { ...type.caption, fontWeight: '600', color: colors.text },
    note: { paddingHorizontal: spacing.sm },
    small: { ...type.small, textAlign: 'center' },
  })
);
