import { Platform } from 'react-native';

import { isJapanese } from '../i18n';

/**
 * RevenueCat の公開 SDK キー（アプリに埋め込む前提のキー。秘密鍵ではない）。
 * RevenueCat のプロジェクト「BiasRoulette」（2026-10-12 作成）→ API keys の SDK API keys。
 * 空にすると課金を初期化せず、購入ボタンは「準備中」になる。
 */
const API_KEYS = {
  ios: 'appl_RmjQcBoQKDTDmZIKmeFZgNWkteD',
  android: 'goog_KaJZhevttzBoIuHiwDdlgEDOnvt',
};

export const revenueCatApiKey: string = Platform.OS === 'ios' ? API_KEYS.ios : API_KEYS.android;

/**
 * 課金は「広告削除」だけ。月額 ¥300（2026-10-13 報告会で決定）と、買い切り ¥500（2026-12-06 追加）。
 * どちらを買っても同じ Entitlement `ad_free` が付き、効果は同じ（バナーと画面切り替え時の広告が消える）。
 * 極端な確率は課金せず、リワード広告のチケットでのみ解放する。
 *
 * RevenueCat 側の名前。ダッシュボードの設定と揃えること。
 * - Entitlement: `ad_free`（月額・買い切りの両方を紐づける）
 * - 月額（両ストア共通の ID）: `biasroulette_adfree_monthly`（自動更新サブスクリプション・1 か月）
 * - 買い切り（両ストア共通の ID）: `biasroulette_premium_lifetime`（非消耗型）。
 *   ASC には 10/12 の買い切り ¥980 案の下書きとして同じ ID が残っていたので、それを使う（説明文は要書き直し）
 * - Offering: `default` に Monthly と Lifetime のパッケージとして入れる
 */
export const ENTITLEMENT_ID = 'ad_free';
export const MONTHLY_PRODUCT_ID = 'biasroulette_adfree_monthly';
export const LIFETIME_PRODUCT_ID = 'biasroulette_premium_lifetime';
/** 月額の解約画面。RevenueCat から管理ページが取れないときに使う */
export const MANAGE_SUBSCRIPTION_URL =
  Platform.OS === 'ios'
    ? 'https://apps.apple.com/account/subscriptions'
    : `https://play.google.com/store/account/subscriptions?sku=${MONTHLY_PRODUCT_ID}&package=com.skart.biasroulette`;
/** ストアから価格が取れないとき（オフライン・未設定）の表示 */
export const FALLBACK_PRICE = '¥300';
export const FALLBACK_LIFETIME_PRICE = '¥500';

/**
 * サブスクリプションの画面に必ず載せるリンク（App Store 審査ガイドライン 3.1.2）。
 *
 * 利用規約はアプリ内の画面（src/app/terms.tsx）。以前は両 OS とも Apple の標準 EULA（英語）を開いていたが、
 * Android で Apple のページが出るのはおかしいので、2026-11-28 に自前の規約へ替えた。
 * iOS では規約の画面から Apple の標準 EULA にも飛べるようにしてある（App Store の購入には EULA も適用されるため）。
 */
export const APPLE_EULA_URL = 'https://www.apple.com/legal/internet-services/itunes/dev/stdeula/';

/**
 * プライバシーポリシー。日本語なら SKart のサイト（Jimdo・全アプリ共通。第 5 条の 2 が偏りルーレット）、
 * それ以外は英語の flycricket。どちらにも AdMob と RevenueCat を書いてある（2026-11-14 / 11-23 更新）。
 */
const PRIVACY_URL_JA =
  'https://skart-inc.jimdofree.com/%E3%82%A2%E3%83%97%E3%83%AA%E3%82%B1%E3%83%BC%E3%82%B7%E3%83%A7%E3%83%B3/%E3%82%A2%E3%83%97%E3%83%AA%E3%82%B1%E3%83%BC%E3%82%B7%E3%83%A7%E3%83%B3%E3%81%AE%E3%83%97%E3%83%A9%E3%82%A4%E3%83%90%E3%82%B7%E3%83%BC%E3%83%9D%E3%83%AA%E3%82%B7%E3%83%BC/';
const PRIVACY_URL_EN =
  'https://doc-hosting.flycricket.io/bias-roulette-privacy-policy/2d86e6b8-42a8-4c66-8b2d-dd9bd28bfd14/privacy';
export const PRIVACY_URL = isJapanese ? PRIVACY_URL_JA : PRIVACY_URL_EN;
