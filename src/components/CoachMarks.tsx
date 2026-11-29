import { Ionicons } from '@expo/vector-icons';
import { useEffect, useRef, useState, type ReactNode, type RefObject } from 'react';
import { Modal, Pressable, StyleSheet, Text, View, useWindowDimensions, type View as RNView } from 'react-native';

import { t } from '../i18n';
import { useStore } from '../store';
import { colors } from '../theme';

export type CoachStep = {
  /** 光らせる部品。無ければ画面中央に説明だけ出す */
  target?: RefObject<RNView | null>;
  title: string;
  body: string;
  /** 文章だけでは分かりにくいところに添える図（CoachIllustrations.tsx） */
  illustration?: ReactNode;
};

type Rect = { x: number; y: number; width: number; height: number };

const PAD = 6;

/** スクロールできる画面の ref（ScrollView か FlatList）。部品が画面の外にあれば、見える位置までスクロールする */
type ScrollableRef = RefObject<unknown>;

/** 測り直す間隔。キーボードの開閉や項目の追加で部品が動いても、枠が追いかける */
const REMEASURE_MS = 300;

function measureWindow(node: RNView): Promise<Rect | null> {
  return new Promise((resolve) =>
    node.measureInWindow((x, y, width, height) => resolve(width > 0 && height > 0 ? { x, y, width, height } : null)),
  );
}

/**
 * 初めて開いた画面で、部品を 1 つずつ光らせて使い方を見せる（コーチマーク）。
 * 自動で出すのは画面ごとに 1 回だけ。見終えたかどうかは settings.coachSeen に残す。
 * ヘッダーの「？」（CoachHelpButton）で coachSeen を戻すと、最初からもう一度出る。
 *
 * 位置の決め方（2026-11-28 に直した）:
 * - 部品と、説明を描く Modal の一番外側を、同じ measureInWindow で測って差を取る。
 *   以前は Android だけステータスバーの高さを足して合わせていたが、端末や画面の作りで基準がずれ、
 *   ルーレットを作ったあとなどに光らせる枠が部品からずれていた。差を取れば基準の違いは消える。
 * - 部品がスクロールの外にあれば、まず見える位置までスクロールしてから測る。
 * - 表示しているあいだは REMEASURE_MS ごとに測り直す（項目の増減やキーボードで部品が動くため）。
 */
export function CoachMarks({
  id,
  steps,
  enabled = true,
  scrollRef,
}: {
  id: string;
  steps: CoachStep[];
  enabled?: boolean;
  scrollRef?: ScrollableRef;
}) {
  const { ready, settings, updateSettings } = useStore();
  const { width, height } = useWindowDimensions();
  const [index, setIndex] = useState(0);
  const [visible, setVisible] = useState(false);
  const rootRef = useRef<RNView>(null);
  // Modal の中の高さ。ウィンドウの高さとはナビゲーションバーのぶん違うことがあるので、説明カードの位置はこちらで決める
  const [rootHeight, setRootHeight] = useState(0);

  const seen = !!settings.coachSeen?.[id];
  // 測った位置は「どのステップの位置か」と組で持つ。ステップが変わった直後は前の位置を使わない
  const [measured, setMeasured] = useState<{ index: number; rect: Rect | null } | null>(null);

  useEffect(() => {
    if (!ready || seen || !enabled) return;
    const timer = setTimeout(() => setVisible(true), 600);
    return () => clearTimeout(timer);
  }, [ready, seen, enabled]);

  const step = steps[index];

  // steps は描画のたびに作り直される配列なので、依存には ref（useRef で同じ物）だけを入れる
  const target = step?.target;

  // ステップが変わったら、部品が見える位置までスクロールする
  const [scrolledFor, setScrolledFor] = useState(-1);
  useEffect(() => {
    if (!visible) return;
    let alive = true;
    const done = () => alive && setScrolledFor(index);
    const run = () => {
      if (!target || !scrollRef?.current) return done();
      // FlatList は中の ScrollView を取り出す
      const list = scrollRef.current as {
        getScrollRef?: () => unknown;
        scrollTo?: (o: { y: number; animated: boolean }) => void;
        getInnerViewRef?: () => unknown;
      };
      const sv = (list.getScrollRef?.() ?? list) as typeof list;
      const inner = sv.getInnerViewRef?.() as RNView | null | undefined;
      const node = target.current;
      if (!inner || !node || !sv.scrollTo) return done();
      node.measureLayout(
        inner,
        (_x, y) => {
          // 部品の上に説明カードが入る余白を残す
          sv.scrollTo!({ y: Math.max(0, y - height * 0.25), animated: false });
          setTimeout(done, 120);
        },
        // スクロールの中に無い部品（ヘッダーの中など）は、そのまま測る
        done,
      );
    };
    // effect の中で直接 setState しない（react-hooks/set-state-in-effect）
    const timer = setTimeout(run, 0);
    return () => {
      alive = false;
      clearTimeout(timer);
    };
  }, [visible, index, target, scrollRef, height]);

  useEffect(() => {
    if (!visible || scrolledFor !== index) return;
    let alive = true;
    const measure = async () => {
      const node = target?.current;
      const root = rootRef.current;
      // 部品が見つからなければ、中央に説明だけ出す（止まったままにしない）
      if (!node) return alive && setMeasured({ index, rect: null });
      // 基準の Modal がまだ描かれていなければ、次の測り直しを待つ（ずれた位置を一瞬でも出さない）
      if (!root) return;
      const [r, base] = await Promise.all([measureWindow(node), measureWindow(root)]);
      if (!alive || !base) return;
      if (!r) return setMeasured({ index, rect: null });
      const ox = base.x;
      const oy = base.y;
      const rect = {
        x: r.x - ox - PAD,
        y: r.y - oy - PAD,
        width: r.width + PAD * 2,
        height: r.height + PAD * 2,
      };
      setMeasured((prev) =>
        prev?.index === index &&
        prev.rect &&
        Math.abs(prev.rect.x - rect.x) < 1 &&
        Math.abs(prev.rect.y - rect.y) < 1 &&
        Math.abs(prev.rect.width - rect.width) < 1 &&
        Math.abs(prev.rect.height - rect.height) < 1
          ? prev
          : { index, rect },
      );
    };
    // Modal の一番外側が描かれてから測る
    const first = setTimeout(measure, 50);
    const timer = target ? setInterval(measure, REMEASURE_MS) : undefined;
    return () => {
      alive = false;
      clearTimeout(first);
      clearInterval(timer);
    };
  }, [visible, index, target, scrolledFor, width, height]);
  const rect = step?.target && measured?.index === index ? measured.rect : null;
  // 部品つきのステップで、まだ測れていないときは何も見せない（中央表示がちらつかないように）
  const waiting = !!step?.target && measured?.index !== index;

  const finish = () => {
    setVisible(false);
    // 「？」で見直すときは 1 枚目から
    setIndex(0);
    setMeasured(null);
    setScrolledFor(-1);
    updateSettings({ coachSeen: { ...settings.coachSeen, [id]: true } });
  };

  const next = () => {
    if (index + 1 >= steps.length) finish();
    else setIndex(index + 1);
  };

  if (!visible || !step) return null;

  // 説明カードは、光らせた部品が画面の上半分なら下に、下半分なら上に置く
  const areaHeight = rootHeight || height;
  const below = !rect || rect.y + rect.height / 2 < areaHeight / 2;
  const cardTop = rect ? (below ? rect.y + rect.height + 12 : undefined) : areaHeight * 0.35;
  const cardBottom = rect && !below ? areaHeight - rect.y + 12 : undefined;
  const last = index + 1 >= steps.length;

  return (
    <Modal transparent visible animationType="fade" statusBarTranslucent onRequestClose={finish}>
      {/* 位置の基準になる一番外側。測り終えるまでは透明にしておく */}
      <View
        ref={rootRef}
        collapsable={false}
        onLayout={(e) => setRootHeight(e.nativeEvent.layout.height)}
        style={[StyleSheet.absoluteFill, waiting && { opacity: 0 }]}
        pointerEvents={waiting ? 'none' : 'box-none'}
      >
        {rect ? (
          <>
            <View style={[styles.dim, { left: 0, top: 0, width, height: Math.max(0, rect.y) }]} />
            <View style={[styles.dim, { left: 0, top: rect.y + rect.height, width, bottom: 0 }]} />
            <View
              style={[
                styles.dim,
                {
                  left: 0,
                  top: rect.y,
                  width: Math.max(0, rect.x),
                  height: rect.height,
                },
              ]}
            />
            <View
              style={[
                styles.dim,
                {
                  left: rect.x + rect.width,
                  top: rect.y,
                  right: 0,
                  height: rect.height,
                },
              ]}
            />
            <View
              pointerEvents="none"
              style={[
                styles.ring,
                {
                  left: rect.x,
                  top: rect.y,
                  width: rect.width,
                  height: rect.height,
                },
              ]}
            />
          </>
        ) : (
          <View style={[styles.dim, StyleSheet.absoluteFill]} />
        )}

        <View style={[styles.card, { top: cardTop, bottom: cardBottom }]} accessibilityViewIsModal>
          <Text style={styles.counter}>
            {index + 1} / {steps.length}
          </Text>
          <Text style={styles.title}>{step.title}</Text>
          {step.illustration && <View style={styles.illustration}>{step.illustration}</View>}
          <Text style={styles.body}>{step.body}</Text>
          <View style={styles.actions}>
            {!last && (
              <Pressable onPress={finish} hitSlop={8} accessibilityRole="button">
                <Text style={styles.skip}>{t('coachSkip')}</Text>
              </Pressable>
            )}
            <Pressable onPress={next} style={styles.next} accessibilityRole="button" testID="coach-next">
              <Text style={styles.nextText}>{last ? t('coachDone') : t('coachNext')}</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

/** ヘッダーに置く「？」。押すとその画面の説明をもう一度最初から出す */
export function CoachHelpButton({ id }: { id: string }) {
  const { settings, updateSettings } = useStore();
  return (
    <Pressable
      hitSlop={10}
      onPress={() => updateSettings({ coachSeen: { ...settings.coachSeen, [id]: false } })}
      accessibilityRole="button"
      accessibilityLabel={t('coachHelp')}
      testID={`coach-help-${id}`}
    >
      <Ionicons name="help-circle-outline" size={25} color={colors.primaryText} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  illustration: {
    alignItems: 'center',
    backgroundColor: colors.bg,
    borderRadius: 12,
    paddingVertical: 12,
    paddingHorizontal: 8,
    marginVertical: 4,
  },
  dim: { position: 'absolute', backgroundColor: 'rgba(28,18,10,0.72)' },
  ring: {
    position: 'absolute',
    borderRadius: 6,
    borderWidth: 2,
    borderColor: colors.primarySoft,
  },
  card: {
    position: 'absolute',
    left: 16,
    right: 16,
    backgroundColor: colors.surface,
    borderRadius: 16,
    padding: 16,
    gap: 6,
  },
  counter: { fontSize: 12, color: colors.subText },
  title: { fontSize: 17, fontWeight: 'bold', color: colors.primaryText },
  body: { fontSize: 14, lineHeight: 21, color: colors.text },
  actions: {
    flexDirection: 'row',
    justifyContent: 'flex-end',
    alignItems: 'center',
    gap: 20,
    marginTop: 8,
  },
  skip: { fontSize: 14, color: colors.subText },
  next: {
    backgroundColor: colors.primary,
    borderRadius: 20,
    paddingHorizontal: 20,
    paddingVertical: 8,
  },
  nextText: { fontSize: 15, fontWeight: 'bold', color: '#FFFFFF' },
});
