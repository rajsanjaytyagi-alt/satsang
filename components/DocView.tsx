import { Stack } from 'expo-router';
import React from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { spacing } from '@/constants/theme';
import type { Block, LegalDoc } from '@/lib/legal';
import { createStyles } from '@/lib/theme';

/** A readable long-form page: policies, guides, FAQ. */
export function DocView({ doc, note }: { doc: LegalDoc; note?: string }) {
  const styles = useStyles();
  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: doc.title }} />
      <Text style={styles.summary}>{doc.summary}</Text>
      {note ? <Text style={styles.note}>{note}</Text> : null}
      {doc.sections.map((section) => (
        <View key={section.heading} style={styles.section}>
          <Text style={styles.heading} accessibilityRole="header">
            {section.heading}
          </Text>
          {section.body.map((block, i) => (
            <BlockView key={i} block={block} />
          ))}
        </View>
      ))}
    </ScrollView>
  );
}

function BlockView({ block }: { block: Block }) {
  const styles = useStyles();
  if (typeof block === 'string') return <Text style={styles.paragraph}>{block}</Text>;
  return (
    <View style={styles.list} accessibilityRole="list">
      {block.map((item) => (
        <View key={item} style={styles.item}>
          <Text style={styles.bullet} importantForAccessibility="no" accessibilityElementsHidden>
            •
          </Text>
          <Text style={[styles.paragraph, { flex: 1 }]}>{item}</Text>
        </View>
      ))}
    </View>
  );
}

const useStyles = createStyles(({ colors, type }) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: spacing.lg, paddingBottom: spacing.xxxl, gap: spacing.lg, maxWidth: 680, width: '100%', alignSelf: 'center' },
    summary: { ...type.body, color: colors.text, lineHeight: 23 },
    note: { ...type.caption, color: colors.warning, fontWeight: '600' },
    section: { gap: spacing.sm, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.borderStrong, paddingTop: spacing.md },
    heading: type.subheading,
    paragraph: { ...type.body, color: colors.text, lineHeight: 23 },
    list: { gap: spacing.xs },
    item: { flexDirection: 'row', gap: spacing.sm },
    bullet: { ...type.body, color: colors.textMuted, lineHeight: 23 },
  })
);
