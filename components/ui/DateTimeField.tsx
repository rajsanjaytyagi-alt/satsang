import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { IconButton } from '@/components/ui/IconButton';
import { SegmentedControl } from '@/components/ui/SegmentedControl';
import { LOCALE } from '@/constants/app';
import { fonts, radius, spacing } from '@/constants/theme';
import { monthGrid, sameDay, startOfDay, weekdayLabels, withDay, withTime } from '@/lib/calendarGrid';
import { createStyles, useTheme } from '@/lib/theme';
import { formatTime } from '@/lib/when';

const MINUTES = ['0', '15', '30', '45'] as const;
const WEEKDAYS = weekdayLabels(LOCALE);

interface Props {
  label: string;
  value: Date;
  onChange: (value: Date) => void;
  /** Days before this can't be picked. */
  minDate?: Date;
  /** Labels for screen readers and buttons. */
  strings: { previousMonth: string; nextMonth: string; earlier: string; later: string; done: string };
}

/** A date and time picker drawn in the app (works on phones and the web):
 * tap the field to open a month calendar and an hour/minute picker. */
export function DateTimeField({ label, value, onChange, minDate, strings }: Props) {
  const styles = useStyles();
  const { colors } = useTheme();
  const [open, setOpen] = useState(false);
  const [month, setMonth] = useState(() => new Date(value.getFullYear(), value.getMonth(), 1));
  const min = minDate ? startOfDay(minDate) : null;
  const minute = String(Math.floor(value.getMinutes() / 15) * 15) as (typeof MINUTES)[number];
  const summary = `${value.toLocaleDateString(LOCALE, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' })}, ${formatTime(value.toISOString())}`;

  function shiftMonth(by: number) {
    setMonth((m) => new Date(m.getFullYear(), m.getMonth() + by, 1));
  }
  function shiftHour(by: number) {
    onChange(withTime(value, (value.getHours() + by + 24) % 24, value.getMinutes()));
  }
  const canGoBack = !min || new Date(month.getFullYear(), month.getMonth(), 0) >= min;

  return (
    <View style={styles.wrap}>
      <Text style={styles.label}>{label}</Text>
      <Pressable
        onPress={() => setOpen((o) => !o)}
        accessibilityRole="button"
        accessibilityLabel={`${label}: ${summary}`}
        aria-expanded={open}
        style={({ pressed }) => [styles.field, open && styles.fieldOpen, pressed && { opacity: 0.8 }]}>
        <Ionicons name="calendar-outline" size={18} color={colors.primary} />
        <Text style={styles.value}>{summary}</Text>
        <Ionicons name={open ? 'chevron-up' : 'chevron-down'} size={16} color={colors.textSubtle} />
      </Pressable>

      {open && (
        <View style={styles.panel}>
          <View style={styles.monthRow}>
            <IconButton icon="chevron-back" size={18} accessibilityLabel={strings.previousMonth} onPress={() => shiftMonth(-1)} disabled={!canGoBack} />
            <Text style={styles.monthTitle} accessibilityRole="header">
              {month.toLocaleDateString(LOCALE, { month: 'long', year: 'numeric' })}
            </Text>
            <IconButton icon="chevron-forward" size={18} accessibilityLabel={strings.nextMonth} onPress={() => shiftMonth(1)} />
          </View>
          <View style={styles.week}>
            {WEEKDAYS.map((d, i) => (
              <Text key={i} style={styles.weekday} aria-hidden>
                {d}
              </Text>
            ))}
          </View>
          {monthGrid(month.getFullYear(), month.getMonth()).map((week, w) => (
            <View key={w} style={styles.week}>
              {week.map((day, i) => {
                if (!day) return <View key={i} style={styles.cell} />;
                const disabled = !!min && day < min;
                const selected = sameDay(day, value);
                const today = sameDay(day, new Date());
                return (
                  <Pressable
                    key={i}
                    disabled={disabled}
                    onPress={() => onChange(withDay(value, day))}
                    accessibilityRole="button"
                    aria-selected={selected}
                    aria-disabled={disabled}
                    accessibilityLabel={day.toLocaleDateString(LOCALE, { weekday: 'long', day: 'numeric', month: 'long' })}
                    style={styles.cell}>
                    <View style={[styles.day, selected && styles.daySelected, today && !selected && styles.dayToday]}>
                      <Text style={[styles.dayText, selected && styles.dayTextSelected, disabled && styles.dayTextDisabled]}>{day.getDate()}</Text>
                    </View>
                  </Pressable>
                );
              })}
            </View>
          ))}

          <View style={styles.timeRow}>
            <IconButton icon="remove" size={18} accessibilityLabel={strings.earlier} onPress={() => shiftHour(-1)} />
            <Text style={styles.time}>{formatTime(value.toISOString())}</Text>
            <IconButton icon="add" size={18} accessibilityLabel={strings.later} onPress={() => shiftHour(1)} />
          </View>
          <SegmentedControl
            options={MINUTES.map((m) => ({ value: m, label: `:${m.padStart(2, '0')}` }))}
            value={minute}
            onChange={(m) => onChange(withTime(value, value.getHours(), Number(m)))}
          />
          <Pressable onPress={() => setOpen(false)} accessibilityRole="button" style={styles.done}>
            <Text style={styles.doneText}>{strings.done}</Text>
          </Pressable>
        </View>
      )}
    </View>
  );
}

const useStyles = createStyles(({ colors, type }) =>
  StyleSheet.create({
    wrap: { gap: spacing.xs },
    label: { ...type.caption, fontWeight: '600', color: colors.text },
    field: {
      flexDirection: 'row',
      alignItems: 'center',
      gap: spacing.sm,
      minHeight: 48,
      paddingHorizontal: spacing.md,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    fieldOpen: { borderColor: colors.primary },
    value: { ...type.body, flex: 1, fontVariant: ['tabular-nums'] },
    panel: {
      padding: spacing.md,
      gap: spacing.xs,
      borderRadius: radius.md,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
    },
    monthRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    monthTitle: type.subheading,
    week: { flexDirection: 'row' },
    weekday: { ...type.caption, flex: 1, textAlign: 'center', paddingVertical: 4 },
    cell: { flex: 1, alignItems: 'center', justifyContent: 'center', minHeight: 40 },
    day: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
    daySelected: { backgroundColor: colors.primary },
    dayToday: { borderWidth: 1, borderColor: colors.primary },
    dayText: { fontFamily: fonts.semibold, fontSize: 15, color: colors.text, fontVariant: ['tabular-nums'] },
    dayTextSelected: { color: colors.textOnPrimary },
    dayTextDisabled: { color: colors.textSubtle, opacity: 0.5 },
    timeRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: spacing.lg, marginTop: spacing.sm },
    time: { fontFamily: fonts.bold, fontSize: 22, color: colors.text, minWidth: 110, textAlign: 'center', fontVariant: ['tabular-nums'] },
    done: { alignSelf: 'flex-end', minHeight: 40, justifyContent: 'center', paddingHorizontal: spacing.md },
    doneText: { fontFamily: fonts.bold, fontSize: 15, color: colors.primary },
  })
);
