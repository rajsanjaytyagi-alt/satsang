import { Stack, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { Text, View } from 'react-native';
import { DocView } from '@/components/DocView';
import { HELP_TITLES, helpPage, type HelpPageKey } from '@/lib/helpContent';

const isKey = (k: unknown): k is HelpPageKey => typeof k === 'string' && k in HELP_TITLES;

export default function GuideScreen() {
  const { page } = useLocalSearchParams<{ page: string }>();
  if (!isKey(page)) {
    return (
      <View style={{ padding: 16 }}>
        <Stack.Screen options={{ title: 'Not found' }} />
        <Text>That page doesn’t exist.</Text>
      </View>
    );
  }
  return <DocView doc={helpPage(page)} />;
}
