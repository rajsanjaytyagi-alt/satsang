import Ionicons from '@expo/vector-icons/Ionicons';
import { router, type Href } from 'expo-router';
import React from 'react';
import { Pressable, StyleSheet, Switch, Text, View } from 'react-native';
import { fonts, radius, spacing } from '@/constants/theme';
import { createStyles, useTheme } from '@/lib/theme';

type IconName = React.ComponentProps<typeof Ionicons>['name'];

/** A titled group of settings rows. */
export function SettingsGroup({ title, footer, children }: { title?: string; footer?: string; children: React.ReactNode }) {
  const styles = useStyles();
  return (
    <View style={styles.groupWrap}>
      {title ? (
        <Text style={styles.groupTitle} accessibilityRole="header">
          {title}
        </Text>
      ) : null}
      {React.Children.toArray(children).length > 0 && <View style={styles.group}>{children}</View>}
      {footer ? <Text style={styles.footer}>{footer}</Text> : null}
    </View>
  );
}

interface RowProps {
  icon: IconName;
  title: string;
  detail?: string;
  /** Shown on the right, before the chevron (e.g. the current theme). */
  value?: string;
  href?: Href;
  onPress?: () => void;
  danger?: boolean;
  external?: boolean;
  /** Hide the chevron on a row that only shows information. */
  chevron?: boolean;
  last?: boolean;
}

/** A tappable settings row: icon, title, optional detail and value. */
export function SettingsRow({ icon, title, detail, value, href, onPress, danger, external, chevron = true, last }: RowProps) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <Pressable
      onPress={href ? () => router.push(href) : onPress}
      accessibilityRole={href || external ? 'link' : onPress ? 'button' : 'text'}
      disabled={!href && !onPress}
      accessibilityLabel={value ? `${title}, ${value}` : title}
      accessibilityHint={detail}
      style={({ pressed }) => [styles.row, !last && styles.rowRule, pressed && styles.rowPressed]}>
      <View style={[styles.iconBox, danger && { backgroundColor: colors.dangerSoft }]}>
        <Ionicons name={icon} size={17} color={danger ? colors.danger : colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={[styles.title, danger && { color: colors.danger }]}>{title}</Text>
        {detail ? <Text style={styles.detail}>{detail}</Text> : null}
      </View>
      {value ? <Text style={styles.value}>{value}</Text> : null}
      {!danger && chevron && <Ionicons name={external ? 'open-outline' : 'chevron-forward'} size={16} color={colors.textSubtle} />}
    </Pressable>
  );
}

/** A settings row with a switch. */
export function SettingsToggle({
  icon,
  title,
  detail,
  value,
  onChange,
  last,
}: {
  icon: IconName;
  title: string;
  detail?: string;
  value: boolean;
  onChange: (value: boolean) => void;
  last?: boolean;
}) {
  const styles = useStyles();
  const { colors } = useTheme();
  return (
    <View style={[styles.row, !last && styles.rowRule]}>
      <View style={styles.iconBox}>
        <Ionicons name={icon} size={17} color={colors.primary} />
      </View>
      <View style={{ flex: 1 }}>
        <Text style={styles.title}>{title}</Text>
        {detail ? <Text style={styles.detail}>{detail}</Text> : null}
      </View>
      <Switch
        value={value}
        onValueChange={onChange}
        accessibilityLabel={title}
        trackColor={{ false: colors.borderStrong, true: colors.primary }}
        thumbColor={colors.surface}
        ios_backgroundColor={colors.borderStrong}
      />
    </View>
  );
}

const useStyles = createStyles(({ colors, type }) =>
  StyleSheet.create({
    groupWrap: { gap: spacing.sm },
    groupTitle: { ...type.overline, marginLeft: spacing.xs },
    group: {
      backgroundColor: colors.surface,
      borderRadius: radius.lg,
      borderWidth: StyleSheet.hairlineWidth,
      borderColor: colors.border,
      overflow: 'hidden',
    },
    footer: { ...type.caption, marginHorizontal: spacing.xs, lineHeight: 17 },
    row: { flexDirection: 'row', alignItems: 'center', gap: spacing.md, paddingHorizontal: spacing.md, paddingVertical: spacing.sm + 2, minHeight: 54 },
    rowRule: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
    rowPressed: { backgroundColor: colors.surfaceMuted },
    iconBox: {
      width: 32,
      height: 32,
      borderRadius: 9,
      backgroundColor: colors.primarySoft,
      alignItems: 'center',
      justifyContent: 'center',
    },
    title: { ...type.body, color: colors.text },
    detail: { ...type.caption, marginTop: 1 },
    value: { fontFamily: fonts.semibold, fontSize: 14, color: colors.textMuted },
  })
);
