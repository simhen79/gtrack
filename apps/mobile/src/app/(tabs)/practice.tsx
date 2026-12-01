// PROTOTYPE (#29 Unplanned Session) — throwaway. Branch prototype/29-unplanned-session only.
// Three variants of the phone's Unplanned Session screens (setup, live split, preview, swap,
// regenerate) in a Practice tab, switched with the floating pink bar or ?variant=A|B|C.
// Practice Grounds are the golfer's own when they have some; everything else is stubbed in memory.

import type { PracticeGroundsData } from '@gtrack/types';
import { router, useLocalSearchParams } from 'expo-router';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Icon } from '@/components/icons';
import { useSession } from '@/lib/session';
import { fonts } from '@/lib/theme';
import { SAMPLE_GROUNDS, type FacilityKey, type Ground } from '@/prototype/unplanned-session/data';
import * as A from '@/prototype/unplanned-session/variant-a';
import * as B from '@/prototype/unplanned-session/variant-b';
import * as C from '@/prototype/unplanned-session/variant-c';

const VARIANTS = {
  A: { name: A.name, View: A.VariantA },
  B: { name: B.name, View: B.VariantB },
  C: { name: C.name, View: C.VariantC },
} as const;
type Key = keyof typeof VARIANTS;
const KEYS = Object.keys(VARIANTS) as Key[];

export default function Practice() {
  const { call } = useSession();
  const params = useLocalSearchParams<{ variant?: string }>();
  const variant: Key = KEYS.includes(params.variant as Key) ? (params.variant as Key) : 'A';
  const [grounds, setGrounds] = useState<Ground[] | null>(null);
  const [online, setOnline] = useState(true);

  useEffect(() => {
    call<PracticeGroundsData>('/practice-grounds')
      .then((data) => {
        const keyOf = new Map(data.facilities.map((f) => [f.id, f.key as FacilityKey]));
        const mine = data.practice_grounds.map((g) => ({
          id: String(g.id),
          name: g.name,
          facilities: g.facility_ids.map((id) => keyOf.get(id)!).filter(Boolean),
        }));
        setGrounds(mine.length ? mine : SAMPLE_GROUNDS);
      })
      .catch(() => setGrounds(SAMPLE_GROUNDS));
  }, [call]);

  if (!grounds) return null;
  const { View: Variant } = VARIANTS[variant];

  return (
    <View className="flex-1">
      <Variant key={variant} grounds={grounds} online={online} />
      {__DEV__ && (
        <Switcher variant={variant} online={online} onToggleOnline={() => setOnline((o) => !o)} />
      )}
    </View>
  );
}

/** Not part of the design: a loud pill to flip variants and fake a dropped connection. */
function Switcher({
  variant,
  online,
  onToggleOnline,
}: {
  variant: Key;
  online: boolean;
  onToggleOnline: () => void;
}) {
  const go = (step: number) =>
    router.setParams({ variant: KEYS[(KEYS.indexOf(variant) + step + KEYS.length) % KEYS.length] });
  return (
    <View pointerEvents="box-none" className="absolute inset-x-0 bottom-2 items-center">
      <View
        className="flex-row items-center gap-1 rounded-full px-2 py-1"
        style={{ backgroundColor: '#E5197E', elevation: 8, shadowOpacity: 0.4, shadowRadius: 8 }}
      >
        <Pressable onPress={() => go(-1)} className="p-2" accessibilityLabel="Previous variant">
          <Icon name="ChevronLeft" color="white" size={16} />
        </Pressable>
        <Text className="text-[13px] text-white" style={{ fontFamily: fonts.extraBold }}>
          {variant} · {VARIANTS[variant].name}
        </Text>
        <Pressable onPress={() => go(1)} className="p-2" accessibilityLabel="Next variant">
          <Icon name="ChevronRight" color="white" size={16} />
        </Pressable>
        <Pressable onPress={onToggleOnline} className="rounded-full bg-black/30 px-2 py-1">
          <Text className="text-[11px] text-white" style={{ fontFamily: fonts.bold }}>
            {online ? 'Online' : 'Offline'}
          </Text>
        </Pressable>
      </View>
    </View>
  );
}
