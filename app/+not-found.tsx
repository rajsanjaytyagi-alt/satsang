import { Link, Stack } from 'expo-router';
import { StyleSheet, Text, View } from 'react-native';
import { spacing } from '@/constants/theme';
import { createStyles, useTheme } from '@/lib/theme';

export default function NotFoundScreen() {
  const styles = useStyles();
  const { type } = useTheme();
  return (
    <>
      <Stack.Screen options={{ title: 'Not found' }} />
      <View style={styles.container}>
        <Text style={type.heading}>This screen doesn&apos;t exist.</Text>
        <Link href="/" style={styles.link}>
          Back to the floor
        </Link>
      </View>
    </>
  );
}

const useStyles = createStyles(({ colors }) =>
  StyleSheet.create({
    container: {
      flex: 1,
      alignItems: 'center',
      justifyContent: 'center',
      padding: spacing.xl,
      backgroundColor: colors.background,
    },
    link: { marginTop: spacing.lg, color: colors.primary, fontWeight: '600', fontSize: 15 },
  })
);
