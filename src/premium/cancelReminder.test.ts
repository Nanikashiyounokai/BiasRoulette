import type { CustomerInfo } from 'react-native-purchases';

import { findRenewal, isReminderDue, REMIND_INTERVAL_MS } from './cancelReminder';

const ID = 'biasroulette_adfree_monthly';
const infoWith = (sub: Record<string, unknown>) =>
  ({
    subscriptionsByProductIdentifier: {
      x: { productIdentifier: ID, isActive: true, willRenew: true, expiresDate: '2027-01-19T15:08:00Z', ...sub },
    },
  }) as unknown as CustomerInfo;

describe('findRenewal', () => {
  it('自動更新がオンなら次の請求日を返す', () => {
    expect(findRenewal(infoWith({}), ID)).toEqual({ nextChargeAt: Date.parse('2027-01-19T15:08:00Z') });
  });
  it('Android の「商品 ID:基本プラン ID」でも見つける', () => {
    expect(findRenewal(infoWith({ productIdentifier: `${ID}:monthly` }), ID)).not.toBeNull();
  });
  it('解約済み（期限待ち）・期限切れ・別の商品・情報なしは null', () => {
    expect(findRenewal(infoWith({ willRenew: false }), ID)).toBeNull();
    expect(findRenewal(infoWith({ isActive: false }), ID)).toBeNull();
    expect(findRenewal(infoWith({ productIdentifier: 'other' }), ID)).toBeNull();
    expect(findRenewal(null, ID)).toBeNull();
  });
  it('期限が取れなくても、更新中であることは返す', () => {
    expect(findRenewal(infoWith({ expiresDate: null }), ID)).toEqual({ nextChargeAt: null });
  });
});

describe('isReminderDue', () => {
  const now = 1_800_000_000_000;
  it('一度も知らせていなければ出す', () => expect(isReminderDue(undefined, now)).toBe(true));
  it('間隔があくまでは出さない', () => {
    expect(isReminderDue(now - REMIND_INTERVAL_MS + 1, now)).toBe(false);
    expect(isReminderDue(now - REMIND_INTERVAL_MS, now)).toBe(true);
  });
  it('記録が未来になっていたら出す', () => expect(isReminderDue(now + 1, now)).toBe(true));
});
