import type { CustomerInfo } from 'react-native-purchases';

/**
 * 買い切りを買っても、ストアの月額は自動では止まらない（止められるのは本人だけ）。
 * 両方が続いている人に解約を知らせるための判定。表示は useCancelReminder.ts。
 */

/** 「あとで」を選んでから、次に知らせるまでの間隔 */
export const REMIND_INTERVAL_MS = 3 * 24 * 60 * 60 * 1000;

export type Renewal = {
  /** 次の請求予定（epoch ms）。ストアから取れなければ null */
  nextChargeAt: number | null;
};

/** 自動更新がオンの月額。解約済みで期限を待っているだけの人は null */
export function findRenewal(
  info: Pick<CustomerInfo, 'subscriptionsByProductIdentifier'> | null,
  productId: string,
): Renewal | null {
  const sub = Object.values(info?.subscriptionsByProductIdentifier ?? {}).find(
    (s) => s.productIdentifier.startsWith(productId) && s.isActive && s.willRenew,
  );
  if (!sub) return null;
  const at = sub.expiresDate ? Date.parse(sub.expiresDate) : NaN;
  return { nextChargeAt: Number.isNaN(at) ? null : at };
}

export function isReminderDue(lastRemindedAt: number | undefined, now: number): boolean {
  // 端末の時計が戻されて未来の記録が残っていても、出なくならないようにする
  return !lastRemindedAt || lastRemindedAt > now || now - lastRemindedAt >= REMIND_INTERVAL_MS;
}
