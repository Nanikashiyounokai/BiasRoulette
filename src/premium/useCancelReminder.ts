import { usePathname } from 'expo-router';
import { useCallback, useEffect, useRef } from 'react';
import { Linking } from 'react-native';

import { Dialog } from '../components/Dialog';
import { t } from '../i18n';
import { useStore } from '../store';
import { isReminderDue, type Renewal } from './cancelReminder';
import { usePremium } from './PremiumProvider';

/** 「（次の請求予定: 1月20日）」。日付が取れなければ空 */
export function nextChargeText(renewal: Renewal | null): string {
  if (!renewal?.nextChargeAt) return '';
  const date = new Date(renewal.nextChargeAt).toLocaleDateString(undefined, { month: 'long', day: 'numeric' });
  return t('nextCharge', { date });
}

/** 月額の解約を案内するダイアログ。出した時刻を記録し、しばらくは起動時に繰り返さない */
export function useCancelDialog() {
  const { managementUrl } = usePremium();
  const { updateSettings } = useStore();
  return useCallback(
    (title: string, renewal: Renewal) => {
      updateSettings({ cancelRemindedAt: Date.now() });
      Dialog.alert(title, `${t('cancelMonthlyBody')}${nextChargeText(renewal)}`, [
        { text: t('later'), style: 'cancel' },
        {
          text: t('openCancelPage'),
          onPress: () => {
            Linking.openURL(managementUrl).catch((e) => console.warn('open management url failed', e));
          },
        },
      ]);
    },
    [managementUrl, updateSettings],
  );
}

/**
 * 買い切りがあるのに月額の自動更新が続いている人へ、起動時に知らせる（二重払いを防ぐ）。
 * 人前で回している最中に割り込まないよう、ホーム画面にいるときだけ出す。
 */
export function useCancelReminder() {
  const { ready, settings } = useStore();
  const { lifetimeOwned, renewal, refreshRenewal } = usePremium();
  const showDialog = useCancelDialog();
  const atHome = usePathname() === '/';
  const atHomeRef = useRef(atHome);
  useEffect(() => {
    atHomeRef.current = atHome;
  }, [atHome]);
  const checking = useRef(false);

  // 使い方ガイドが出ているあいだは重ねない
  const candidate = ready && atHome && !!settings.coachSeen.home && lifetimeOwned && !!renewal;
  const last = settings.cancelRemindedAt;
  useEffect(() => {
    if (!candidate || checking.current || !isReminderDue(last, Date.now())) return;
    checking.current = true;
    (async () => {
      // 手元の情報は古いことがある。解約したばかりの人に出さないよう、取り直してから決める（オフラインなら出さない）
      const latest = await refreshRenewal();
      if (latest && atHomeRef.current) showDialog(t('cancelMonthlyTitle'), latest);
      checking.current = false;
    })();
  }, [candidate, last, refreshRenewal, showDialog]);
}
