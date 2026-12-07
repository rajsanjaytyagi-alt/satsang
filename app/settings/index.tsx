import Constants from 'expo-constants';
import { router } from 'expo-router';
import React, { useState } from 'react';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Ionicons from '@expo/vector-icons/Ionicons';
import { DeleteAccountSheet } from '@/components/settings/DeleteAccountSheet';
import { SettingsGroup, SettingsRow } from '@/components/settings/SettingsList';
import { ReportProblemSheet } from '@/components/support/ReportProblemSheet';
import { Button } from '@/components/ui/Button';
import { BUSINESS, SOCIALS } from '@/constants/business';
import { fonts, radius, spacing } from '@/constants/theme';
import { useAuth } from '@/lib/AuthContext';
import { confirm } from '@/lib/dialog';
import { ROLE_LABEL } from '@/lib/permissions';
import { createStyles, useAppearance, useTheme } from '@/lib/theme';

const THEME_LABEL = { system: 'Automatic', light: 'Light', dark: 'Dark' } as const;

function initials(name: string) {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  return ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase() || '?';
}

export default function SettingsScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const { preference } = useAppearance();
  const { profile, current, memberships, isDemo, session, signOut } = useAuth();
  // Admins who'd leave a community with no admin must confirm its deletion.
  const soleAdminOf = memberships.filter((m) => m.member.role === 'admin').map((m) => m.community.name);
  const [reporting, setReporting] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const version = Constants.expoConfig?.version ?? '1.0.0';
  const socials = SOCIALS.filter((s) => s.url.trim());

  async function handleSignOut() {
    const ok = await confirm({
      title: isDemo ? 'Leave the demo?' : 'Sign out?',
      message: isDemo ? 'Changes you made in the demo will be reset.' : undefined,
      confirmLabel: isDemo ? 'Leave demo' : 'Sign out',
    });
    if (ok) signOut();
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {profile && (
        <Pressable
          onPress={() => router.push('/settings/profile')}
          accessibilityRole="button"
          accessibilityLabel={`${profile.display_name}. Edit profile`}
          style={({ pressed }) => [styles.profile, pressed && { opacity: 0.85 }]}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials(profile.display_name)}</Text>
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.name} numberOfLines={1}>
              {profile.display_name}
            </Text>
            {current && (
              <Text style={styles.meta} numberOfLines={1}>
                {ROLE_LABEL[current.member.role]} · {current.community.name}
              </Text>
            )}
            <Text style={styles.meta} numberOfLines={1}>
              {isDemo ? 'Demo account' : session?.user.email}
            </Text>
          </View>
          <Ionicons name="chevron-forward" size={18} color={colors.textSubtle} />
        </Pressable>
      )}

      <SettingsGroup title="Account">
        <SettingsRow icon="person-outline" title="Profile" detail="Your name and sign-in details" href="/settings/profile" />
        <SettingsRow icon="notifications-outline" title="Notifications" detail="Daily reminder and community updates" href="/settings/notifications" />
        <SettingsRow icon="contrast-outline" title="Theme" value={THEME_LABEL[preference]} href="/settings/theme" last />
      </SettingsGroup>

      <SettingsGroup title="Guides">
        <SettingsRow icon="flag-outline" title="Getting started" detail="Your first week with the app" href="/settings/guide/getting-started" />
        <SettingsRow icon="help-circle-outline" title="Questions and answers" href="/settings/guide/faq" last />
      </SettingsGroup>

      <SettingsGroup title="Help">
        <SettingsRow icon="chatbubble-ellipses-outline" title="Report a problem" detail="Tell us what went wrong, in a sentence" onPress={() => setReporting(true)} />
        <SettingsRow icon="mail-outline" title="Contact us" href="/settings/contact" last />
      </SettingsGroup>

      {socials.length > 0 && (
        <SettingsGroup title="Follow us">
          {socials.map((s, i) => (
            <SettingsRow
              key={s.label}
              icon={s.icon}
              title={s.label}
              onPress={() => Linking.openURL(s.url)}
              external
              last={i === socials.length - 1}
            />
          ))}
        </SettingsGroup>
      )}

      <SettingsGroup title="About">
        <SettingsRow icon="information-circle-outline" title={`About ${BUSINESS.tradingName}`} href="/settings/guide/about" />
        <SettingsRow icon="shield-checkmark-outline" title="Privacy policy" href="/legal/privacy" />
        <SettingsRow icon="document-text-outline" title="Terms of service" href="/legal/terms" />
        <SettingsRow icon="server-outline" title="Cookies and storage" href="/legal/cookies" />
        <SettingsRow icon="code-slash-outline" title="Open-source licences" href="/licenses" last />
      </SettingsGroup>

      <SettingsGroup title="Your data">
        <SettingsRow icon="trash-outline" title="Delete account" detail="Permanently remove your account" danger onPress={() => setDeleting(true)} last />
      </SettingsGroup>

      {/* Kept apart from everything else: it ends the session. */}
      <View style={styles.signOut}>
        <Button title={isDemo ? 'Leave the demo' : 'Sign out'} variant="secondary" icon="log-out-outline" onPress={handleSignOut} fullWidth />
      </View>

      <Text style={styles.version}>
        {BUSINESS.tradingName} · version {version}
      </Text>

      <ReportProblemSheet visible={reporting} isDemo={isDemo} onClose={() => setReporting(false)} />
      <DeleteAccountSheet
        visible={deleting}
        adminOf={soleAdminOf}
        isDemo={isDemo}
        onClose={() => setDeleting(false)}
        onDeleted={() => (isDemo ? signOut() : undefined)}
      />
    </ScrollView>
  );
}

const useStyles = createStyles(({ colors, type, shadow }) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: spacing.lg, paddingBottom: spacing.xxxl, gap: spacing.xl, maxWidth: 680, width: '100%', alignSelf: 'center' },
    profile: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.md,
      padding: spacing.lg,
      borderRadius: radius.lg,
      backgroundColor: colors.surface,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
      ...shadow.card,
    },
    avatar: {
      width: 56,
      height: 56,
      borderRadius: 28,
      backgroundColor: colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    avatarText: { fontFamily: fonts.heavy, fontSize: 22, color: colors.primary },
    name: { fontFamily: fonts.heavy, fontSize: 20, color: colors.text },
    meta: { ...type.small, marginTop: 1 },
    signOut: { marginTop: spacing.md },
    version: { ...type.caption, textAlign: 'center' },
  })
);
