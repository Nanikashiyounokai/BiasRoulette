import { Linking, Platform, Pressable, ScrollView, StyleSheet, Text } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Card } from '../components/ui';
import { t } from '../i18n';
import { APPLE_EULA_URL } from '../premium/config';
import { colors } from '../theme';

/**
 * 利用規約（アプリ内で表示する）。
 * 2026-11-28 まではプレミアム画面から Apple の標準 EULA（英語）を開いていたが、
 * Android でも Apple のページが出ていたので自前の規約にした。iOS だけ Apple の EULA へのリンクも添える。
 */
export default function Terms() {
  const insets = useSafeAreaInsets();
  return (
    <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 48 + insets.bottom, gap: 12 }}>
      <Card>
        <Text style={styles.body} selectable>
          {t('termsBody')}
        </Text>
        <Text style={styles.updated}>{t('termsUpdated')}</Text>
        <Text style={styles.updated}>SKart</Text>
      </Card>
      {Platform.OS === 'ios' && (
        <Pressable onPress={() => Linking.openURL(APPLE_EULA_URL)} hitSlop={8}>
          <Text style={styles.link}>{t('termsAppleEula')}</Text>
        </Pressable>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  body: { fontSize: 14, lineHeight: 22, color: colors.text },
  updated: { fontSize: 12, color: colors.subText, marginTop: 12, textAlign: 'right' },
  link: { fontSize: 13, color: colors.primaryText, textDecorationLine: 'underline', textAlign: 'center' },
});
