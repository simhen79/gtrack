// PROTOTYPE (#35 Weekly Plan), throwaway: branch prototype/35-weekly-plan only. Three variants of
// the phone's Weekly Plan in the Practice tab, on one route, /week-prototype?variant=A|B|C, opened
// from the Practice tab. The pink bar flips variants, starts with no plan or a plan mid-week, and
// exits. Everything is sample data in memory.
import { router, useLocalSearchParams } from 'expo-router';
import { Pressable, Text, View } from 'react-native';
import { Icon } from '@/components/icons';
import { SafeAreaView } from '@/components/safe-area-view';
import { fonts } from '@/lib/theme';
import * as A from '@/prototype/weekly-plan/variant-a';
import * as B from '@/prototype/weekly-plan/variant-b';
import * as C from '@/prototype/weekly-plan/variant-c';
import { useStore, type Store } from '@/prototype/weekly-plan/store';

const VARIANTS = {
  A: { name: A.name, View: A.VariantA },
  B: { name: B.name, View: B.VariantB },
  C: { name: C.name, View: C.VariantC },
} as const;
type Key = keyof typeof VARIANTS;
const KEYS = Object.keys(VARIANTS) as Key[];

export default function WeekPrototype() {
  const params = useLocalSearchParams<{ variant?: string }>();
  const variant: Key = KEYS.includes(params.variant as Key) ? (params.variant as Key) : 'A';
  const store = useStore();
  const { View: Variant } = VARIANTS[variant];

  return (
    <SafeAreaView className="flex-1 bg-background" edges={['top', 'bottom']}>
      {__DEV__ && <Switcher variant={variant} store={store} />}
      <Variant key={`${variant}-${store.scenario}`} store={store} />
    </SafeAreaView>
  );
}

/** Not part of the design: a loud pill above the screen to flip variants and scenarios. */
function Switcher({ variant, store }: { variant: Key; store: Store }) {
  const go = (step: number) =>
    router.setParams({ variant: KEYS[(KEYS.indexOf(variant) + step + KEYS.length) % KEYS.length] });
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
        <Chip
          label={store.scenario === 'active' ? 'Mid-week' : 'No plan'}
          onPress={() => store.setScenario(store.scenario === 'active' ? 'none' : 'active')}
        />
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
