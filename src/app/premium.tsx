import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { Linking, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { Dialog, DialogHost } from '../components/Dialog';
import { Button, Card, SectionTitle } from '../components/ui';
import { FREE_MAX_EVEN_ITEMS, PREMIUM_HIGH_PCT, PREMIUM_LOW_PCT } from '../domain/roulette';
import { t } from '../i18n';
import { PRIVACY_URL } from '../premium/config';
import { usePremium, type Plan } from '../premium/PremiumProvider';
import { useTicketGate } from '../premium/useTicketGate';
import { colors } from '../theme';

/**
 * チケットと広告削除（月額 ¥300・買い切り ¥500）の画面。
 * サブスクリプションの画面には、料金・期間・自動更新の説明・利用規約・プライバシーポリシーを載せる（App Store 3.1.2）。
 */
export default function Premium() {
  const premium = usePremium();
  const gate = useTicketGate();
  const insets = useSafeAreaInsets();
  const vars = { low: PREMIUM_LOW_PCT, high: PREMIUM_HIGH_PCT, n: FREE_MAX_EVEN_ITEMS + 1 };

  const buy = async (plan: Plan) => {
    const wasRenewing = premium.monthlyRenewing;
    const result = await premium.purchase(plan);
    if (result === 'purchased') {
      // 月額は自動では止まらないので、買い切りに切り替えた直後に解約を促す（二重払いを防ぐ）
      if (plan === 'lifetime' && wasRenewing) Dialog.alert(t('cancelMonthlyAfterLifetime'));
      else Dialog.alert(t(plan === 'lifetime' ? 'purchasedLifetime' : 'purchased'));
    }
    else if (result === 'failed' || result === 'unavailable') Dialog.alert(t('purchaseFailed'));
  };

  const restore = async () => {
    Dialog.alert((await premium.restore()) ? t('restored') : t('restoreNone'));
  };

  const earn = async () => {
    await gate.earnTicket();
  };

  return (
    <>
      <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 48 + insets.bottom, gap: 14 }}>
        <SectionTitle>{t('tickets')}</SectionTitle>
        <Card style={{ gap: 12 }}>
          <View style={styles.row}>
            <Ionicons name="ticket" size={24} color={colors.primary} />
            <Text style={styles.count}>{t('ticketCount', { n: premium.tickets })}</Text>
          </View>
          <Text style={styles.note}>{t('ticketHowTo', vars)}</Text>
          <Button
            title={t('earnTicket')}
            variant="secondary"
            icon={<Ionicons name="play-circle" size={20} color={colors.primaryText} />}
            onPress={earn}
            testID="earn-ticket"
          />
        </Card>

        <SectionTitle>{t('premiumTitle')}</SectionTitle>
        <Card style={{ gap: 12 }}>
          <Text style={styles.body}>{t('premiumLead')}</Text>
          {[t('premiumBenefit1'), t('premiumBenefit2')].map((b) => (
            <View key={b} style={styles.row}>
              <Ionicons name="checkmark-circle" size={20} color={colors.primary} />
              <Text style={styles.body}>{b}</Text>
            </View>
          ))}
          <Text style={styles.note}>{t('premiumNote')}</Text>
          {premium.lifetimeOwned ? (
            <>
              <Text style={[styles.body, { fontWeight: 'bold' }]}>{t('purchasedLifetime')}</Text>
              {/* 買い切りがあるのに月額の自動更新が続いている人には、解約の入口を残す（解約済みの人には出さない） */}
              {premium.monthlyRenewing && (
                <>
                  <Text style={styles.note}>{t('monthlyStillActive')}</Text>
                  {premium.managementUrl && (
                    <Button
                      title={t('manageSubscription')}
                      onPress={() => Linking.openURL(premium.managementUrl!)}
                    />
                  )}
                </>
              )}
            </>
          ) : (
            <>
              {premium.subscribed ? (
                <>
                  <Text style={[styles.body, { fontWeight: 'bold' }]}>{t('purchased')}</Text>
                  {premium.managementUrl && (
                    <Button
                      title={t('manageSubscription')}
                      variant="ghost"
                      onPress={() => Linking.openURL(premium.managementUrl!)}
                    />
                  )}
                </>
              ) : (
                <>
                  <Button
                    title={withSoon(t('subscribe', { price: premium.price.monthly }), premium.ready.monthly)}
                    onPress={() => buy('monthly')}
                    disabled={!premium.ready.monthly}
                    testID="subscribe"
                  />
                  <Text style={styles.note}>{t('subscribeTerms')}</Text>
                </>
              )}
              <Button
                title={withSoon(t('buyLifetime', { price: premium.price.lifetime }), premium.ready.lifetime)}
                variant={premium.subscribed ? 'primary' : 'secondary'}
                onPress={() => buy('lifetime')}
                disabled={!premium.ready.lifetime}
                testID="buy-lifetime"
              />
              <Text style={styles.note}>{premium.monthlyRenewing ? t('switchToLifetimeNote') : t('lifetimeTerms')}</Text>
              <Button title={t('restore')} variant="ghost" onPress={restore} disabled={!premium.storeReady} />
            </>
          )}
          <View style={styles.links}>
            <Pressable onPress={() => router.push('/terms')} hitSlop={8}>
              <Text style={styles.link}>{t('terms')}</Text>
            </Pressable>
            {!!PRIVACY_URL && (
              <Pressable onPress={() => Linking.openURL(PRIVACY_URL)} hitSlop={8}>
                <Text style={styles.link}>{t('privacyPolicy')}</Text>
              </Pressable>
            )}
          </View>
        </Card>
      </ScrollView>
      {/* iOS ではこの画面がモーダルなので、ルートの DialogHost では手前に出ない */}
      <DialogHost />
    </>
  );
}

function withSoon(title: string, ready: boolean): string {
  return ready ? title : `${title}（${t('comingSoon')}）`;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  body: { fontSize: 15, color: colors.text, flex: 1 },
  count: { fontSize: 22, fontWeight: 'bold', color: colors.primaryText },
  note: { fontSize: 12, color: colors.subText, lineHeight: 18 },
  links: { flexDirection: 'row', gap: 20, justifyContent: 'center', marginTop: 4 },
  link: { fontSize: 13, color: colors.primaryText, textDecorationLine: 'underline' },
});
