import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AppState } from 'react-native';
import Purchases, { type CustomerInfo, type PurchasesPackage } from 'react-native-purchases';

import { needsPremium, type Roulette } from '../domain/roulette';
import { useStore } from '../store';
import { findRenewal, type Renewal } from './cancelReminder';
import {
  ENTITLEMENT_ID,
  FALLBACK_LIFETIME_PRICE,
  FALLBACK_PRICE,
  LIFETIME_PRODUCT_ID,
  MANAGE_SUBSCRIPTION_URL,
  MONTHLY_PRODUCT_ID,
  revenueCatApiKey,
} from './config';

type PurchaseResult = 'purchased' | 'cancelled' | 'failed' | 'unavailable';
export type Plan = 'monthly' | 'lifetime';

type Premium = {
  /** 広告削除が効いている（月額の契約中か、買い切りを購入済み） */
  adFree: boolean;
  /** 買い切りを購入済み */
  lifetimeOwned: boolean;
  /** 月額を契約中（買い切りと両方のこともある） */
  subscribed: boolean;
  /** 自動更新がオンの月額（解約済みで期限待ちの人は null） */
  renewal: Renewal | null;
  /** ストアの最新の状態を取り直す。取れなければ null */
  refreshRenewal: () => Promise<Renewal | null>;
  tickets: number;
  /** ストア表示用の価格（例: ¥300 / ¥500） */
  price: Record<Plan, string>;
  /** そのプランを買える状態か（API キー設定済み・商品が取れた） */
  ready: Record<Plan, boolean>;
  /** どちらかのプランを買える（復元ボタン用） */
  storeReady: boolean;
  /** 契約の管理（解約）ページ */
  managementUrl: string;
  purchase: (plan: Plan) => Promise<PurchaseResult>;
  restore: () => Promise<boolean>;
  addTicket: () => boolean;
  /** チケットを 1 枚使う。持っていなければ false */
  spendTicket: () => boolean;
  /** このルーレットを回すのにチケットが要るか */
  requiresTicket: (r: Pick<Roulette, 'biasEnabled' | 'items'>) => boolean;
};

const Ctx = createContext<Premium | null>(null);

function hasEntitlement(info: CustomerInfo | null): boolean {
  return !!info?.entitlements.active[ENTITLEMENT_ID];
}

/**
 * 広告削除（RevenueCat の月額・買い切り）とチケット（リワード広告）をまとめて扱う。
 *
 * 2026-10-13 報告会の決定:
 * - 極端な確率（0%・100%・5% 未満・95% 超・21 項目以上）は課金せず、チケットだけで解放する。
 *   リワード広告 1 本で 1 枚、何枚でも貯められる。プレイ画面で最初に回したときに 1 枚使い、閉じるまで回し放題
 * - 課金は広告削除の月額 ¥300。バナーとインタースティシャルが消える（リワードは本人が選んだときだけなので残る）
 * - 2026-12-06 に買い切り ¥500 を追加。効果は月額と同じ（同じ Entitlement）
 * - 旧版の利用者も特別扱いしない
 */
export function PremiumProvider({ children }: { children: ReactNode }) {
  const { settings, changeTickets } = useStore();
  const [info, setInfo] = useState<CustomerInfo | null>(null);
  const [pkgs, setPkgs] = useState<Record<Plan, PurchasesPackage | null>>({ monthly: null, lifetime: null });
  const [configured, setConfigured] = useState(false);

  useEffect(() => {
    if (!revenueCatApiKey) return;
    const onUpdate = (next: CustomerInfo) => setInfo(next);
    (async () => {
      try {
        Purchases.configure({ apiKey: revenueCatApiKey });
        setConfigured(true);
        Purchases.addCustomerInfoUpdateListener(onUpdate);
        setInfo(await Purchases.getCustomerInfo());
        const offerings = await Purchases.getOfferings();
        const current = offerings.current;
        const all = current?.availablePackages ?? [];
        // Android の月額は「商品 ID:基本プラン ID」になるので前方一致で探す
        setPkgs({
          monthly: all.find((p) => p.product.identifier.startsWith(MONTHLY_PRODUCT_ID)) ?? current?.monthly ?? null,
          lifetime: all.find((p) => p.product.identifier.startsWith(LIFETIME_PRODUCT_ID)) ?? current?.lifetime ?? null,
        });
      } catch (e) {
        // オフラインでも、前回の購入情報は SDK のキャッシュから getCustomerInfo で返る
        console.warn('purchases init failed', e);
      }
    })();
    return () => {
      Purchases.removeCustomerInfoUpdateListener(onUpdate);
    };
  }, []);

  const adFree = hasEntitlement(info);
  const lifetimeOwned = !!info?.allPurchasedProductIdentifiers.some((id) => id.startsWith(LIFETIME_PRODUCT_ID));
  const subscribed = !!info?.activeSubscriptions.some((id) => id.startsWith(MONTHLY_PRODUCT_ID));

  const renewal = useMemo(() => findRenewal(info, MONTHLY_PRODUCT_ID), [info]);

  const refreshRenewal = useCallback(async () => {
    if (!configured) return null;
    try {
      await Purchases.invalidateCustomerInfoCache();
      const latest = await Purchases.getCustomerInfo();
      setInfo(latest);
      return findRenewal(latest, MONTHLY_PRODUCT_ID);
    } catch (e) {
      console.warn('refresh customer info failed', e);
      return null;
    }
  }, [configured]);

  // ストアの解約画面から戻ってきたら、解約の案内をすぐ消せるように取り直す
  const doublePaying = lifetimeOwned && !!renewal;
  useEffect(() => {
    if (!doublePaying) return;
    const sub = AppState.addEventListener('change', (state) => {
      if (state === 'active') refreshRenewal();
    });
    return () => sub.remove();
  }, [doublePaying, refreshRenewal]);

  const purchase = useCallback(
    async (plan: Plan): Promise<PurchaseResult> => {
      const pkg = pkgs[plan];
      if (!configured || !pkg) return 'unavailable';
      // 買い切りを持っている人に月額を買わせない
      if (plan === 'monthly' && lifetimeOwned) return 'unavailable';
      try {
        const { customerInfo } = await Purchases.purchasePackage(pkg);
        setInfo(customerInfo);
        return hasEntitlement(customerInfo) ? 'purchased' : 'failed';
      } catch (e: unknown) {
        if ((e as { userCancelled?: boolean }).userCancelled) return 'cancelled';
        console.warn('purchase failed', e);
        return 'failed';
      }
    },
    [configured, pkgs, lifetimeOwned],
  );

  const restore = useCallback(async () => {
    if (!configured) return false;
    try {
      const restored = await Purchases.restorePurchases();
      setInfo(restored);
      return hasEntitlement(restored);
    } catch (e) {
      console.warn('restore failed', e);
      return false;
    }
  }, [configured]);

  const addTicket = useCallback(() => changeTickets(1), [changeTickets]);
  const spendTicket = useCallback(() => changeTickets(-1), [changeTickets]);
  const requiresTicket = useCallback((r: Pick<Roulette, 'biasEnabled' | 'items'>) => needsPremium(r), []);

  const value = useMemo<Premium>(
    () => ({
      adFree,
      lifetimeOwned,
      subscribed,
      renewal,
      refreshRenewal,
      tickets: settings.tickets,
      price: {
        monthly: pkgs.monthly?.product.priceString ?? FALLBACK_PRICE,
        lifetime: pkgs.lifetime?.product.priceString ?? FALLBACK_LIFETIME_PRICE,
      },
      ready: { monthly: configured && !!pkgs.monthly, lifetime: configured && !!pkgs.lifetime },
      storeReady: configured && (!!pkgs.monthly || !!pkgs.lifetime),
      managementUrl: info?.managementURL ?? MANAGE_SUBSCRIPTION_URL,
      purchase,
      restore,
      addTicket,
      spendTicket,
      requiresTicket,
    }),
    [
      adFree,
      lifetimeOwned,
      subscribed,
      renewal,
      refreshRenewal,
      settings.tickets,
      pkgs,
      configured,
      info,
      purchase,
      restore,
      addTicket,
      spendTicket,
      requiresTicket,
    ],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function usePremium(): Premium {
  const v = useContext(Ctx);
  if (!v) throw new Error('PremiumProvider がない');
  return v;
}
