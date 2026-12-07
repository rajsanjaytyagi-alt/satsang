import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { spacing } from '@/constants/theme';
import { useOnline } from '@/lib/connection';
import { isDemoMode } from '@/lib/demo/mode';
import { createStyles, useTheme } from '@/lib/theme';

/** Shown at the top of every screen while the internet is down. */
export function OfflineBanner() {
  const styles = useStyles();
  const { colors } = useTheme();
  const online = useOnline();
  // The demo runs entirely on the device, so it carries on regardless.
  if (isDemoMode() || online) return null;
  return (
    <View style={styles.banner} accessibilityRole="alert" accessibilityLiveRegion="polite">
      <Ionicons name="cloud-offline-outline" size={16} color={colors.onAlert} />
      <Text style={styles.text}>
        <Text style={styles.strong}>No internet. </Text>
        You can still read today’s verse. New entries and posts will save once you’re back online.
      </Text>
    </View>
  );
}

const useStyles = createStyles(({ colors, type }) =>
  StyleSheet.create({
    banner: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      marginHorizontal: spacing.lg,
      marginBottom: spacing.sm,
      paddingHorizontal: spacing.md,
      paddingVertical: spacing.sm,
      borderRadius: 12,
      backgroundColor: colors.alert,
    },
    text: { ...type.caption, color: colors.onAlert, flex: 1, lineHeight: 17 },
    strong: { fontWeight: '700', color: colors.onAlert },
  })
);
