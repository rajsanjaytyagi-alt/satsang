import Ionicons from '@expo/vector-icons/Ionicons';
import React from 'react';
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { SettingsGroup } from '@/components/settings/SettingsList';
import { spacing } from '@/constants/theme';
import { createStyles, useAppearance, useTheme, type AppearancePreference } from '@/lib/theme';

const OPTIONS: { value: AppearancePreference; title: string; detail: string; icon: React.ComponentProps<typeof Ionicons>['name'] }[] = [
  { value: 'system', title: 'Automatic', detail: 'Follows your phone’s light or dark setting', icon: 'phone-portrait-outline' },
  { value: 'light', title: 'Light', detail: 'Best in bright kitchens and daylight', icon: 'sunny-outline' },
  { value: 'dark', title: 'Dark', detail: 'Easier on the eyes in a dim dining room', icon: 'moon-outline' },
];

export default function ThemeScreen() {
  const styles = useStyles();
  const { colors } = useTheme();
  const { preference, setPreference } = useAppearance();
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <SettingsGroup footer="Saved on this device.">
        <View accessibilityRole="radiogroup">
          {OPTIONS.map((o, i) => {
            const on = o.value === preference;
            return (
              <Pressable
                key={o.value}
                onPress={() => setPreference(o.value)}
                accessibilityRole="radio"
                aria-checked={on}
                style={({ pressed }) => [styles.row, i < OPTIONS.length - 1 && styles.rowRule, pressed && styles.rowPressed]}>
                <Ionicons name={o.icon} size={20} color={colors.text} />
                <View style={{ flex: 1 }}>
                  <Text style={styles.title}>{o.title}</Text>
                  <Text style={styles.detail}>{o.detail}</Text>
                </View>
                {on ? <Ionicons name="checkmark-circle" size={22} color={colors.text} /> : <View style={styles.radio} />}
              </Pressable>
            );
          })}
        </View>
      </SettingsGroup>
    </ScrollView>
  );
}

const useStyles = createStyles(({ colors, type }) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: spacing.lg, paddingBottom: spacing.xxxl, gap: spacing.xl, maxWidth: 680, width: '100%', alignSelf: 'center' },
    row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md, paddingVertical: spacing.md, minHeight: 56 },
    rowRule: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
    rowPressed: { backgroundColor: colors.surfaceMuted },
    title: { ...type.body, color: colors.text },
    detail: { ...type.caption, marginTop: 1 },
    radio: { width: 20, height: 20, borderRadius: 10, borderWidth: 2, borderColor: colors.borderStrong, marginRight: 1 },
  })
);
