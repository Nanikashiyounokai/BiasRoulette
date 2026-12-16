# 偏りルーレット｜App Store 掲載素材（2.0.1）

2026-12-03 作成／2026-12-10 スクショを 2.0.1 で撮り直し。
正本は Confluence の「App Store 掲載文とスクショ 2.0.1」（https://skart.atlassian.net/wiki/x/CABdBQ）。App Store Connect の「App 情報」と「バージョン情報」にそのまま貼れる形。

| ファイル | 中身 |
| --- | --- |
| `AppStore掲載文.md` | アプリ名・サブタイトル・キーワード・プロモーションテキスト・説明文 |
| `スクショ構成.md` | スクショ 6 枚の構成と撮影の決まり |
| `screenshots/ios-6.9/` | iPhone 6.9"（1320×2868）6 枚 **← 必須** |
| `screenshots/ios-6.3/` | iPhone 6.3"（1206×2622）6 枚（任意） |
| `screenshots/ios-5.5/` | iPhone 5.5"（1242×2208・16:9）6 枚。ホームボタンのある iPhone（4.7" の SE なども含む）用 |
| `screenshots/ios-ipad-13/` | iPad 13"（2064×2752）6 枚 **← iPad 対応のため必須** |
| `screenshots/play-phone/` | Google Play のスマートフォン用（1080×1920）6 枚 |

## スクショの作り方（再現手順）

1. `git clone -b 20261128_hirayama_fixes https://github.com/Nanikashiyounokai/BiasRoulette.git`
   （2.0.1 はまだ master に入っていない。master のままだと「広告を消す（月額）」の古い表示で撮れてしまう）
2. `npm install` → `npx expo prebuild -p ios` → `cd ios && LANG=en_US.UTF-8 pod install --repo-update`
   - CocoaPods が `Unicode Normalization not appropriate for ASCII-8BIT` で落ちるときは `LANG` を UTF-8 にする
3. `git apply store/tools/screenshot-build.patch` で撮影用の変更を入れ、`EXPO_PUBLIC_NO_ADS=1`（と Android は `EXPO_PUBLIC_SEED=1`）を付けてビルドする。
   **広告を出さないビルド**にするため（パッチは 2.0.1 のブランチに対して作ったもの。撮影用なのでコミットしない）
   （**App Store のスクショに広告が写っていると審査で弾かれる**）
4. Release でシミュレータ向けにビルド
   `xcodebuild -workspace app.xcworkspace -scheme app -configuration Release -sdk iphonesimulator -destination 'generic/platform=iOS Simulator' -derivedDataPath ./dd CODE_SIGNING_ALLOWED=NO`
5. `xcrun simctl status_bar <UDID> override --time "9:41" ...` でステータスバーを揃える
6. 画面を撮って `tools/compose.py` で見出しを載せる
   `python3 compose.py <生スクショ> <出力> 1320 2868`（iPad は `2064 2752 contain`）
   - 5.5" は 6.9" から作る: `python3 -I tools/to_16x9.py screenshots/ios-6.9 screenshots/ios-5.5`
   - 2.0.1 から、初回のプレイ画面に使い方の案内、1 回目の抽選後に評価ダイアログが出る。閉じてから撮る

## 撮影に使った端末

| 書き出し | シミュレータ | そのままの解像度 |
| --- | --- | --- |
| 6.9" | iPhone 17 Pro Max (iOS 26.5) | 1320×2868 ＝ 提出サイズそのまま |
| 6.3" | （6.9" を 1206×2622 に縮小） | — |
| iPad 13" | iPad Pro 13-inch (M5) (iOS 26.5) | 2064×2752 ＝ 提出サイズそのまま |

## 撮影中に気づいたこと

- **iPad のレイアウトが縦方向に余る。** iPhone 用の縦並びがそのまま広い画面に伸びており、
  プレイ画面は下半分が空白。iPad のスクショが弱く見える原因なので、盤面を大きくするか
  2 カラムにする余地がある。
- **「目立たない表示」は iOS ではアプリ名もアイコンも変わらない**（アプリ内の表示だけ）。
  Play の説明文をそのまま iOS に流用すると事実と違う説明になる。

## App Store Connect での差し替え手順

**公開済みの 2.0.1 の掲載情報は直接は変えられない。** 次のバージョン（2.0.2 など）を作り、そのビルドと一緒に審査に出す。

1. 新しいバージョンの「App プレビューとスクリーンショット」を開く
2. **iPhone 6.9"** に `screenshots/ios-6.9/` の 6 枚を 01→06 の順で入れる
3. **iPad 13"** に `screenshots/ios-ipad-13/` の 6 枚を入れる
4. **iPhone 5.5"（ホームボタン搭載の大型）の 1.x の画像 3 枚を消し、`screenshots/ios-5.5/` の 6 枚を 01→06 の順で入れる**
   - 5.5" の枠の画像は、4.7" の iPhone SE などにも使われる。2026-12-16 に iPhone SE3 で App Store を見たら 1.x の画面が出た
5. **古いサイズの枠に残っている、ほかの 1.x の画像を全部消す。**
   - iPhone 6.5"（Face ID 搭載の大型）の 3 枚と、iPad 12.9"（BR_1〜2_ipadPro2）
   - 消すと、6.9" / 13" から自動で縮小したものが表示される。残すとその機種では 1.x の画面が出続ける
6. 6.3" は任意。入れるなら `screenshots/ios-6.3/`

※ 掲載文（サブタイトル・キーワード・説明文）も同じバージョンで差し替える。`AppStore掲載文.md` 参照。

## Google Play 用（2026-12-10 追加）

`screenshots/play-phone/` の 6 枚（1080×1920・9:16）。Play Console の「メインのストアの掲載情報 → スマートフォンのスクリーンショット」に 01→06 の順で入れる。

- **Play はビルドなしで差し替えられる**（掲載情報の変更として送信する。Google の審査は通るが、App Store と違って新しいバージョンは要らない）
- Play のスクショは長辺が短辺の 2 倍以内という決まりがあるので、エミュレータの縦長画面（1080×2424）をそのまま使わず、9:16 の枠に収めた
- 見出しは iOS と同じ。ただし **6 枚目だけ Android 用**（「ホーム画面の名前も／アイコンも目立たなく」）。Android はホーム画面のアプリ名とアイコンを変えられるため（iOS は不可）
- 撮影：Pixel 10 エミュレータ（Android 16）、2.0.1・広告なしの Release ビルド。ステータスバーはエミュレータの表示が乱れるので切り落とし、画面下のジェスチャーバーは背景色で塗っている
- 撮影用ビルドでは、空のときに iOS と同じルーレット 3 つが入るようにしている（`EXPO_PUBLIC_SEED=1`。`tools/screenshot-build.patch` に入っている）
- 合成：`python3 compose.py <生スクショ> <出力> 1080 1920 android`
- タブレット用（7"・10"）は作っていない
