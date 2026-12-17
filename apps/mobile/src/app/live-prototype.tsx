// PROTOTYPE (#31 live Practice Session): throwaway, branch prototype/31-live-session only.
// Five variants of the phone's live Practice Session screen on one full-screen route,
// /live-prototype?variant=A|B|C|D|E, opened from the Practice tab's "Practice Session started"
// card. The pink bar flips variants, fakes a dropped connection, restarts and exits. The session
// is a stub in memory that keeps its place when you flip, so the variants compare like for like.

import { router, useLocalSearchParams } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Icon } from '@/components/icons';
import { SafeAreaView } from '@/components/safe-area-view';
import { fonts, setRangeTheme } from '@/lib/theme';
import { Summary } from '@/prototype/live-session/shared';
import { clock, useLiveSession } from '@/prototype/live-session/store';
import * as A from '@/prototype/live-session/variant-a';
import * as B from '@/prototype/live-session/variant-b';
import * as C from '@/prototype/live-session/variant-c';
import * as D from '@/prototype/live-session/variant-d';
import * as E from '@/prototype/live-session/variant-e';

const VARIANTS = {
  A: { name: A.name, View: A.Variant },
  B: { name: B.name, View: B.Variant },
  C: { name: C.name, View: C.Variant },
  D: { name: D.name, View: D.Variant },
  E: { name: E.name, View: E.Variant },
} as const;
type Key = keyof typeof VARIANTS;
const KEYS = Object.keys(VARIANTS) as Key[];

export default function LivePrototype() {
  const params = useLocalSearchParams<{ variant?: string }>();
  const variant: Key = KEYS.includes(params.variant as Key) ? (params.variant as Key) : 'A';
  const [online, setOnline] = useState(true);
  const live = useLiveSession(online);

  // Range is on for the whole live session, whatever the golfer chose, and off when it ends.
  useEffect(() => {
    setRangeTheme(true);
    return () => setRangeTheme(false);
  }, []);

  const { View: Variant } = VARIANTS[variant];

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top', 'bottom']}>
      <StatusBar style="light" />
      {__DEV__ && (
        <Switcher
          variant={variant}
          online={online}
          onToggleOnline={() => setOnline((o) => !o)}
          onReset={live.reset}
        />
      )}
      {live.status === 'in_progress' ? (
        <Variant live={live} />
      ) : (
        <Summary
          status={live.status}
          lines={live.items
            .filter((item) => item.kind === 'game')
            .map((item) => {
              const state = live.states[live.items.indexOf(item)];
              return {
                name: item.name,
                result:
                  state.score === null
                    ? state.startedAt
                      ? 'Played, no score'
                      : 'Not played'
                    : item.entry === 'timer'
                      ? `${clock(state.score)} · ${state.setbacks} back`
                      : String(state.score),
              };
            })}
          onAgain={live.reset}
        />
      )}
    </SafeAreaView>
  );
}

/** Not part of the design: a loud strip above the screen (the bottom is for thumbs), a pill to flip variants, fake a dropped connection and leave. */
function Switcher({
  variant,
  online,
  onToggleOnline,
  onReset,
}: {
  variant: Key;
  online: boolean;
  onToggleOnline: () => void;
  onReset: () => void;
}) {
  const go = (step: number) =>
    router.setParams({ variant: KEYS[(KEYS.indexOf(variant) + step + KEYS.length) % KEYS.length] });

  // Arrow keys flip variants on the web.
  useEffect(() => {
    if (typeof window === 'undefined' || !window.addEventListener) return;
    const onKey = (event: KeyboardEvent) => {
      const target = event.target as HTMLElement | null;
      if (target?.closest?.('input, textarea, [contenteditable]')) return;
      if (event.key === 'ArrowLeft') go(-1);
      if (event.key === 'ArrowRight') go(1);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  return (
    <View className="items-center py-1">
      <View
        className="flex-row items-center gap-1 rounded-full px-2 py-0.5"
        style={{ backgroundColor: '#E5197E', elevation: 8, shadowOpacity: 0.4, shadowRadius: 8 }}
      >
        <Pressable onPress={() => go(-1)} className="p-1.5" accessibilityLabel="Previous variant">
          <Icon name="ChevronLeft" color="white" size={14} />
        </Pressable>
        <Text className="text-[12px] text-white" style={{ fontFamily: fonts.extraBold }}>
          {variant} · {VARIANTS[variant].name}
        </Text>
        <Pressable onPress={() => go(1)} className="p-1.5" accessibilityLabel="Next variant">
          <Icon name="ChevronRight" color="white" size={14} />
        </Pressable>
        <Chip label={online ? 'Online' : 'Offline'} onPress={onToggleOnline} />
        <Chip label="Reset" onPress={onReset} />
        <Chip label="Exit" onPress={() => router.back()} />
      </View>
    </View>
  );
}

function Chip({ label, onPress }: { label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} className="rounded-full bg-black/30 px-2 py-1">
      <Text className="text-[11px] text-white" style={{ fontFamily: fonts.bold }}>
        {label}
      </Text>
    </Pressable>
  );
}
