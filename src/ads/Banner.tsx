import { useState } from 'react';
import { useWindowDimensions, View } from 'react-native';
import { BannerAd, BannerAdSize } from 'react-native-google-mobile-ads';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors } from '../theme';
import { adUnits } from './config';
import { useAds } from './AdsProvider';

/** 一度でも読み込めたバナーの高さ。次の画面からは最初からこの高さを空けておく */
let knownHeight = 0;

/** アダプティブバナーのおおよその高さ（幅 320 で 50、最大 90） */
function estimateHeight(width: number) {
  return Math.min(90, Math.max(50, Math.round((width * 50) / 320)));
}

/** ボタンとくっつけると誤タップになるので、上に余白を置く */
const GAP = 16;

/**
 * 画面下に固定するアダプティブバナー。1 画面 1 枚。
 *
 * 2026-11-29 の AdMob 対応（アカウント一時停止を受けた見直し）:
 * - **読み込み前から高さを確保する。**以前は広告が入った瞬間に上のボタンが押し上げられ、
 *   押そうとしていた指が広告に着地していた。誤クリック（＝無効なトラフィック）を
 *   機械的に作ってしまう実装だった
 * - **ボタンとの間に 16px の余白を置く**
 * - **一度も読み込めなかったときは枠を畳む。**広告が出ない期間に、空の帯が残り続けないように
 */
export function Banner() {
  const { ready, adFree } = useAds();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const [height, setHeight] = useState(() => knownHeight || estimateHeight(width));
  const pad = insets.bottom;
  if (adFree || !adUnits.banner) return <View style={{ height: pad }} />;
  return (
    <View style={{ paddingBottom: pad, backgroundColor: colors.bg }}>
      <View
        style={{
          marginTop: height > 0 ? GAP : 0,
          height,
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
        }}
      >
        {ready && (
          <BannerAd
            unitId={adUnits.banner}
            size={BannerAdSize.ANCHORED_ADAPTIVE_BANNER}
            onSizeChange={({ height: h }) => {
              if (h > 0) {
                knownHeight = Math.round(h);
                setHeight(knownHeight);
              }
            }}
            onAdFailedToLoad={() => {
              if (!knownHeight) setHeight(0);
            }}
          />
        )}
      </View>
    </View>
  );
}
