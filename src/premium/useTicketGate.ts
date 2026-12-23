import { useCallback } from 'react';
import { Dialog } from '../components/Dialog';

import { useAds } from '../ads/AdsProvider';
import { FREE_MAX_EVEN_ITEMS, PREMIUM_HIGH_PCT, PREMIUM_LOW_PCT, type Roulette } from '../domain/roulette';
import { t } from '../i18n';
import { usePremium } from './PremiumProvider';

/**
 * 極端な確率のルーレットを開く前の確認。
 *
 * チケットを持っていれば何も聞かずに進む（使うのはプレイ画面で最初に回したとき）。
 * 持っていなければ、ホーム画面などプレイ画面に入る前にだけ聞く。人前で回している最中に
 * 広告の案内が出ると、裏で何か仕込んでいるのが見ている人に分かってしまうため。
 */
export function useTicketGate() {
  const ads = useAds();
  const premium = usePremium();

  /**
   * リワード広告を見てチケットを 1 枚もらう。
   * 広告を用意できなかったときは、見せずにそのまま 1 枚渡す（途中で閉じたときは渡さない）。
   * `announce` が true なら、もらえたことをダイアログで知らせる（ボタンから呼ぶとき）。
   */
  const earnTicket = useCallback(
    async (announce = true) => {
      const result = await ads.showRewarded();
      if (result === 'skipped') return false;
      if (!premium.addTicket()) return false;
      const n = premium.tickets + 1;
      if (result === 'unavailable') Dialog.alert(t('ticketFreeNoAd', { n }));
      else if (announce) Dialog.alert(t('ticketEarned', { n }));
      return true;
    },
    [ads, premium],
  );

  /** チケットの案内を出す。広告を見てチケットを得たら onReady を呼ぶ */
  const prompt = useCallback(
    (onReady?: () => void, onCancel?: () => void) =>
      Dialog.alert(
        t('ticketNeededTitle'),
        t('ticketNeededBody', { low: PREMIUM_LOW_PCT, high: PREMIUM_HIGH_PCT, n: FREE_MAX_EVEN_ITEMS + 1 }),
        [
          { text: t('cancel'), style: 'cancel', onPress: onCancel },
          {
            text: t('earnTicket'),
            onPress: async () => {
              if (await earnTicket(false)) onReady?.();
              else onCancel?.();
            },
          },
        ],
        { onDismiss: onCancel },
      ),
    [earnTicket],
  );

  /** 回せる状態ならすぐ onReady。チケットが足りなければ案内を出す */
  const openWithGate = useCallback(
    (r: Pick<Roulette, 'biasEnabled' | 'items'>, onReady: () => void, onCancel?: () => void) => {
      if (!premium.requiresTicket(r) || premium.tickets > 0) {
        onReady();
        return;
      }
      prompt(onReady, onCancel);
    },
    [premium, prompt],
  );

  return { earnTicket, prompt, openWithGate };
}
