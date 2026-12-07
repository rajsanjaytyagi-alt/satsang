import React, { useState } from 'react';
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SettingsGroup, SettingsRow } from '@/components/settings/SettingsList';
import { ReportProblemSheet } from '@/components/support/ReportProblemSheet';
import { BUSINESS, orPlaceholder } from '@/constants/business';
import { spacing } from '@/constants/theme';
import { useAuth } from '@/lib/AuthContext';
import { createStyles } from '@/lib/theme';

export default function ContactScreen() {
  const styles = useStyles();
  const { isDemo } = useAuth();
  const [reporting, setReporting] = useState(false);
  const email = BUSINESS.supportEmail.trim();
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <SettingsGroup title="Get in touch" footer="For anything broken or confusing, a problem report is quickest: it arrives with your app version and device attached.">
        <SettingsRow icon="chatbubble-ellipses-outline" title="Report a problem" onPress={() => setReporting(true)} last={!email} />
        {email ? (
          <SettingsRow icon="mail-outline" title="Email us" detail={email} onPress={() => Linking.openURL(`mailto:${email}`)} external last />
        ) : null}
      </SettingsGroup>

      <SettingsGroup title="Business details">
        <Detail label="Operated by" value={orPlaceholder(BUSINESS.legalName)} />
        <Detail label="ABN" value={orPlaceholder(BUSINESS.abn)} />
        <Detail label="Address" value={orPlaceholder(BUSINESS.address)} />
        <Detail label="Email" value={orPlaceholder(BUSINESS.supportEmail)} last />
      </SettingsGroup>

      <ReportProblemSheet visible={reporting} isDemo={isDemo} onClose={() => setReporting(false)} />
    </ScrollView>
  );
}

function Detail({ label, value, last }: { label: string; value: string; last?: boolean }) {
  const styles = useStyles();
  const missing = value === 'To be added';
  return (
    <View style={[styles.detail, !last && styles.detailRule]} accessible accessibilityLabel={`${label}: ${value}`}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={[styles.detailValue, missing && styles.missing]} selectable>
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
    missing: { color: colors.warning, fontWeight: '600' },
  })
);
