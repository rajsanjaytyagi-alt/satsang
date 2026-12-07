import { Stack, useLocalSearchParams } from 'expo-router';
import React from 'react';
import { Text, View } from 'react-native';
import { DocView } from '@/components/DocView';
import { LEGAL_REVIEWED } from '@/constants/business';
import { LEGAL_TITLES, legalDoc, type LegalDocKey } from '@/lib/legal';

const isKey = (k: unknown): k is LegalDocKey => typeof k === 'string' && k in LEGAL_TITLES;

export default function LegalScreen() {
  const { doc } = useLocalSearchParams<{ doc: string }>();
  if (!isKey(doc)) {
    return (
      <View style={{ padding: 16 }}>
        <Stack.Screen options={{ title: 'Not found' }} />
        <Text>That page doesn’t exist.</Text>
      </View>
    );
  }
  return (
    <DocView
      doc={legalDoc(doc)}
      note={LEGAL_REVIEWED ? undefined : 'Draft: this policy is being finalised and may change before launch.'}
    />
  );
}
