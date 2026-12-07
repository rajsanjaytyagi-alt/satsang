import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { RouteBadge } from '@/components/ui/Screen';
import { fonts, radius, spacing, type Line } from '@/constants/theme';
import { createStyles, useTheme } from '@/lib/theme';

export function BrandMark({ size = 56 }: { size?: number }) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={[styles.mark, { width: size, height: size, borderRadius: size * 0.22 }]}>
      <Ionicons name="flower-outline" size={size * 0.55} color={colors.brandMark} />
    </View>
  );
}

interface Props {
  title: string;
  subtitle?: string;
  showMark?: boolean;
  children: React.ReactNode;
  footer?: React.ReactNode;
}

/** The app's four areas, shown under the title on sign-in. */
const NETWORK: { line: Line; name: string }[] = [
  { line: 'today', name: 'Today' },
  { line: 'journal', name: 'Journal' },
  { line: 'community', name: 'Community' },
  { line: 'events', name: 'Events' },
];

/** The four areas joined by a soft line. */
function NetworkStrip() {
  const styles = useStyles();
  return (
    <View style={styles.network} accessible accessibilityLabel={`Includes ${NETWORK.map((n) => n.name).join(', ')}`}>
      <View style={styles.networkRail} />
      {NETWORK.map((n) => (
        <View key={n.line} style={styles.networkStop}>
          <RouteBadge line={n.line} size={30} />
          <Text style={styles.networkName}>{n.name}</Text>
        </View>
      ))}
    </View>
  );
}

export function AuthShell({ title, subtitle, showMark, children, footer }: Props) {
  const styles = useStyles();
  return (
    <SafeAreaView style={styles.safeArea} edges={['top', 'bottom']}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled">
          <View style={styles.header}>
            {showMark && <BrandMark />}
            <Text style={[styles.title, showMark && { marginTop: spacing.xl }]}>{title}</Text>
            {subtitle && <Text style={styles.subtitle}>{subtitle}</Text>}
            {showMark && <NetworkStrip />}
          </View>
          <View style={styles.form}>{children}</View>
          {footer && <View style={styles.footer}>{footer}</View>}
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const useStyles = createStyles(({ colors, type }) =>
  StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: colors.background },
    scroll: { flexGrow: 1, justifyContent: 'center', padding: spacing.xxl, maxWidth: 440, width: '100%', alignSelf: 'center' },
    header: { marginBottom: spacing.xxxl },
    mark: {
      backgroundColor: colors.primary,
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: type.display,
    subtitle: { ...type.body, color: colors.textMuted, marginTop: spacing.sm, lineHeight: 22 },
    form: { gap: spacing.lg },
    footer: { marginTop: spacing.xxl, gap: spacing.md },
    network: { flexDirection: 'row', justifyContent: 'space-between', marginTop: spacing.xl, paddingHorizontal: spacing.sm },
    networkRail: { position: 'absolute', left: 40, right: 40, top: 14, height: 2, backgroundColor: colors.borderStrong },
    networkStop: { alignItems: 'center', gap: spacing.xs, minWidth: 64 },
    networkName: { fontFamily: fonts.semibold, fontSize: 11, color: colors.textMuted },
  })
);

export const useAuthStyles = createStyles(({ colors, type }) =>
  StyleSheet.create({
    formError: {
      ...type.small,
      color: colors.danger,
      fontWeight: '600',
      backgroundColor: colors.surface,
      borderWidth: 1.5,
      borderColor: colors.danger,
      padding: spacing.md,
      borderRadius: radius.md,
      overflow: 'hidden',
    },
    divider: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, marginVertical: spacing.xs },
    dividerLine: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.borderStrong },
    dividerText: type.caption,
    linkRow: { flexDirection: 'row', justifyContent: 'center', gap: spacing.xs },
    linkMuted: { ...type.small },
    link: { ...type.small, color: colors.primary, fontWeight: '600' },
    consent: { ...type.small, color: colors.text, lineHeight: 20 },
    // Underlined so links don't rely on colour alone (WCAG 1.4.1).
    inlineLink: { color: colors.primary, fontWeight: '600', textDecorationLine: 'underline' },
    legalRow: { flexDirection: 'row', justifyContent: 'center', flexWrap: 'wrap', gap: spacing.lg },
    legalLink: { ...type.caption, textDecorationLine: 'underline' },
    notice: {
      flexDirection: 'row',
      gap: spacing.sm,
      padding: spacing.md,
      borderRadius: radius.md,
      backgroundColor: colors.alert,
    },
    noticeText: { ...type.small, color: colors.onAlert, flex: 1, lineHeight: 18 },
  })
);
