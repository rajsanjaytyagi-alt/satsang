import { Stack } from 'expo-router';
import React from 'react';
import { FlatList, StyleSheet, Text, View } from 'react-native';
import LICENSES from '@/constants/licenses.json';
import { spacing } from '@/constants/theme';
import { createStyles } from '@/lib/theme';

export default function LicensesScreen() {
  const styles = useStyles();
  return (
    <>
      <Stack.Screen options={{ title: 'Open-source licences' }} />
      <FlatList
        style={styles.screen}
        contentContainerStyle={styles.content}
        data={LICENSES}
        keyExtractor={(p) => p.name}
        ListHeaderComponent={
          <Text style={styles.intro}>
            This app is built with open-source software. Thank you to everyone who made these packages. Icons are
            Ionicons (MIT). Headings are set in Mukta (SIL Open Font License); body text uses your device’s built-in
            font. Daily verses are from Annie Besant’s 1895 English translation of the Bhagavad Gita, in the public domain.
          </Text>
        }
        renderItem={({ item }) => (
          <View style={styles.row}>
            <Text style={styles.name} numberOfLines={1}>
              {item.name}
            </Text>
            <Text style={styles.meta}>
              {item.version} · {item.license}
            </Text>
          </View>
        )}
      />
    </>
  );
}

const useStyles = createStyles(({ colors, type }) =>
  StyleSheet.create({
    screen: { flex: 1, backgroundColor: colors.background },
    content: { padding: spacing.lg, paddingBottom: spacing.xxxl },
    intro: { ...type.small, marginBottom: spacing.lg, lineHeight: 20 },
    row: { paddingVertical: spacing.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: colors.border },
    name: { ...type.body, color: colors.text },
    meta: type.caption,
  })
);
