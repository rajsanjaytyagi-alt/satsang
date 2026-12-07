import Ionicons from '@expo/vector-icons/Ionicons';
import { router } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { fonts, LINE_ICON, spacing, type Line } from '@/constants/theme';
import { useAuth } from '@/lib/AuthContext';
import { createStyles, useTheme } from '@/lib/theme';
import { OfflineBanner } from './OfflineBanner';

/** Root container for every tab screen: safe-area top inset + app background. */
export function Screen({ children }: { children: React.ReactNode }) {
  const styles = useStyles();
  const { scheme } = useTheme();
  return (
    <SafeAreaView style={styles.safeArea} edges={['top']}>
      <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} />
      {children}
    </SafeAreaView>
  );
}

interface HeaderProps {
  /** Which area (tab) this screen belongs to. */
  line: Line;
  title: string;
  subtitle?: string;
  right?: React.ReactNode;
}

/** A screen's title: the area's icon in a soft tile, the name, a live status line. */
export function ScreenHeader({ line, title, subtitle, right }: HeaderProps) {
  const styles = useStyles();
  return (
    <>
      <View style={styles.header}>
        {/* Top row: the area's mark, then actions and settings. The title
            gets the full width below, so long community names never truncate. */}
        <View style={styles.topRow}>
          <RouteBadge line={line} size={32} />
          <View style={styles.right}>
            {right}
            <SettingsButton />
          </View>
        </View>
        <Text style={styles.title} numberOfLines={2} accessibilityRole="header">
          {title}
        </Text>
        {subtitle ? (
          <Text style={styles.subtitle} numberOfLines={2}>
            {subtitle}
          </Text>
        ) : null}
      </View>
      <OfflineBanner />
    </>
  );
}

/** The round avatar at the top right of every screen: your initials,
 * opening Settings (profile, notifications, theme, help, legal). */
function SettingsButton() {
  const styles = useStyles();
  const { colors } = useTheme();
  const { profile } = useAuth();
  const parts = (profile?.display_name ?? '').trim().split(/\s+/).filter(Boolean);
  const letters = ((parts[0]?.[0] ?? '') + (parts.length > 1 ? parts[parts.length - 1][0] : '')).toUpperCase();
  return (
    <Pressable
      onPress={() => router.push('/settings')}
      hitSlop={6}
      accessibilityRole="button"
      accessibilityLabel="Settings"
      style={({ pressed }) => [styles.settings, pressed && { opacity: 0.7 }]}>
      {letters ? <Text style={styles.settingsText}>{letters}</Text> : <Ionicons name="settings-outline" size={18} color={colors.primary} />}
    </Pressable>
  );
}

/** An area's mark: its icon on a soft tile of its colour. */
export function RouteBadge({ line, size = 24, solid = false }: { line: Line; size?: number; solid?: boolean }) {
  const { lines } = useTheme();
  const paint = lines[line];
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={{
        width: size,
        height: size,
        borderRadius: Math.round(size * 0.32),
        backgroundColor: solid ? paint.color : paint.soft,
        alignItems: 'center',
        justifyContent: 'center',
      }}>
      <Ionicons
        name={LINE_ICON[line].active as React.ComponentProps<typeof Ionicons>['name']}
        size={Math.round(size * 0.55)}
        color={solid ? paint.onColor : paint.color}
      />
    </View>
  );
}

const useStyles = createStyles(({ colors, type }) =>
  StyleSheet.create({
    safeArea: { flex: 1, backgroundColor: colors.background },
    header: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.md, gap: 2 },
    topRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', minHeight: 40, marginBottom: spacing.sm },
    title: { ...type.title, fontSize: 30, letterSpacing: -0.6 },
    subtitle: { ...type.small, fontVariant: ['tabular-nums'] },
    right: { flexDirection: 'row', alignItems: 'center', gap: spacing.sm },
    settings: {
      width: 36,
      height: 36,
      borderRadius: 18,
      backgroundColor: colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    settingsText: { fontFamily: fonts.bold, fontSize: 13, color: colors.primary },
  })
);
