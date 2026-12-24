import type {
  FacilityData,
  PracticeGroundData,
  SgCategory,
  SplitData,
  UnplannedSetupData,
} from '@gtrack/types';
import { BottomSheet, Button, Chip, Slider } from 'heroui-native';
import { useEffect, useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useCSSVariable } from 'uniwind';
import { Icon } from '@/components/icons';
import { CATEGORIES, CategoryBadge, SplitBar, SplitNotes } from '@/components/practice/parts';
import { SheetScrollView } from '@/components/sheet-scroll-view';
import { pickHint } from '@/lib/pick';
import { useSession } from '@/lib/session';
import { fonts } from '@/lib/theme';

export type Setup = Omit<UnplannedSetupData, 'in_progress_id'> & { practice_ground_id: string };

const BALL_CAPS = [null, 30, 50, 75, 100];

/** How long the controls must rest before the split is asked for again. */
const SPLIT_DELAY_MS = 300;

/** The query string the split preview reads its setup from. */
export function setupQuery(setup: Setup) {
  return [
    `practice_ground_id=${encodeURIComponent(setup.practice_ground_id)}`,
    `minutes=${setup.minutes}`,
    ...setup.facility_ids.map((id) => `facility_ids[]=${encodeURIComponent(id)}`),
    `ball_cap=${setup.ball_cap ?? ''}`,
    ...setup.sg_categories.map((category) => `sg_categories[]=${category}`),
  ].join('&');
}

/**
 * Today's setup, changed in a draft: closing the sheet without "Regenerate with this setup"
 * changes nothing. The split near the top comes from the server as the controls move; offline,
 * the controls stay and the split is left out.
 */
export function SetupSheet({
  draft,
  grounds,
  facilities,
  onChange,
  onClose,
  onApply,
}: {
  draft: Setup | null;
  grounds: PracticeGroundData[];
  facilities: FacilityData[];
  onChange: (setup: Setup) => void;
  onClose: () => void;
  onApply: (setup: Setup) => void;
}) {
  return (
    <BottomSheet isOpen={draft !== null} onOpenChange={(open) => !open && onClose()}>
      <BottomSheet.Portal>
        <BottomSheet.Overlay />
        <BottomSheet.Content
          snapPoints={['90%']}
          enableOverDrag={false}
          enableDynamicSizing={false}
          contentContainerClassName="h-full"
          backgroundClassName="rounded-t-[24px] bg-overlay"
        >
          {draft && (
            <SetupBody
              draft={draft}
              grounds={grounds}
              facilities={facilities}
              onChange={onChange}
              onApply={onApply}
            />
          )}
        </BottomSheet.Content>
      </BottomSheet.Portal>
    </BottomSheet>
  );
}

function SetupBody({
  draft,
  grounds,
  facilities,
  onChange,
  onApply,
}: {
  draft: Setup;
  grounds: PracticeGroundData[];
  facilities: FacilityData[];
  onChange: (setup: Setup) => void;
  onApply: (setup: Setup) => void;
}) {
  const { call } = useSession();
  const [split, setSplit] = useState<SplitData | null>(null);
  const [highlight] = useCSSVariable(['--color-highlight']) as string[];
  const ground = grounds.find((other) => other.id === draft.practice_ground_id);
  const query = setupQuery(draft);

  // An SG Category today's Facilities can no longer serve drops out of the pick.
  useEffect(() => {
    const dropped = split?.unavailable.map((skip) => skip.sg_category) ?? [];
    if (draft.sg_categories.some((category) => dropped.includes(category))) {
      onChange({
        ...draft,
        sg_categories: draft.sg_categories.filter((category) => !dropped.includes(category)),
      });
    }
  }, [split, draft, onChange]);

  useEffect(() => {
    let current = true;
    const timer = setTimeout(() => {
      call<SplitData>(`/unplanned-sessions/split?${query}`)
        .then((next) => current && setSplit(next))
        // Offline or refused (no Facility picked): show the controls without a split.
        .catch(() => current && setSplit(null));
    }, SPLIT_DELAY_MS);
    return () => {
      current = false;
      clearTimeout(timer);
    };
  }, [call, query]);

  const toggleFacility = (id: string) =>
    onChange({
      ...draft,
      facility_ids: draft.facility_ids.includes(id)
        ? draft.facility_ids.filter((other) => other !== id)
        : [...draft.facility_ids, id],
    });

  return (
    <SheetScrollView contentContainerClassName="gap-5 p-5 pb-10">
      <BottomSheet.Title
        className="text-[20px] text-foreground"
        style={{ fontFamily: fonts.extraBold }}
      >
        Today’s setup
      </BottomSheet.Title>

      {/* The pick and the split sit at the top so the split moves as the controls change. */}
      <CategoryPick
        picked={draft.sg_categories}
        unavailable={split?.unavailable ?? []}
        split={split?.categories}
        onChange={(sg_categories) => onChange({ ...draft, sg_categories })}
      />
      {split && split.categories.length > 0 && (
        <View className="gap-2 rounded-[18px] bg-surface-secondary p-4">
          <SplitBar categories={split.categories} height="h-5" />
          {split.categories.map((category) => (
            <View key={category.sg_category} className="flex-row items-center gap-2">
              <CategoryBadge category={category.sg_category} />
              <Text
                className="flex-1 text-[14px] text-foreground"
                style={{ fontFamily: fonts.bold }}
              >
                {CATEGORIES[category.sg_category].name}
              </Text>
              <Text className="text-[15px] text-foreground" style={{ fontFamily: fonts.extraBold }}>
                {category.minutes} min
              </Text>
            </View>
          ))}
        </View>
      )}

      {split && (
        <SplitNotes
          skips={split.skips}
          ballCap={draft.ball_cap}
          rangeBayMinutes={split.range_bay_minutes}
        />
      )}

      <Slider
        value={draft.minutes}
        onChange={(minutes) => onChange({ ...draft, minutes: minutes as number })}
        minValue={20}
        maxValue={120}
        step={5}
      >
        <View className="flex-row items-baseline justify-between">
          <Text className="text-[13px] text-foreground" style={{ fontFamily: fonts.bold }}>
            Minutes
          </Text>
          <Text className="text-[32px] text-foreground" style={{ fontFamily: fonts.extraBold }}>
            {draft.minutes}
            <Text className="text-[15px] text-muted" style={{ fontFamily: fonts.bold }}>
              {' '}
              min
            </Text>
          </Text>
        </View>
        <Slider.Track>
          <Slider.Fill />
          <Slider.Thumb />
        </Slider.Track>
      </Slider>

      <View className="gap-2">
        <Text className="text-[13px] text-foreground" style={{ fontFamily: fonts.bold }}>
          Practice Ground
        </Text>
        <View className="flex-row flex-wrap gap-2">
          {grounds.map((other) => {
            const on = other.id === draft.practice_ground_id;
            return (
              <Pressable
                key={other.id}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                // A new Practice Ground brings all its Facilities.
                onPress={() =>
                  onChange({
                    ...draft,
                    practice_ground_id: other.id,
                    facility_ids: other.facility_ids,
                  })
                }
                className={`rounded-[12px] px-3 py-2 ${on ? 'bg-segment' : 'bg-surface-secondary'}`}
              >
                <Text
                  className={`text-[14px] ${on ? 'text-segment-foreground' : 'text-foreground'}`}
                  style={{ fontFamily: fonts.bold }}
                >
                  {other.name}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <View className="gap-2">
        <Text className="text-[13px] text-foreground" style={{ fontFamily: fonts.bold }}>
          Facilities today
        </Text>
        {/* Only those the Practice Ground has, as full-width toggles like its editor's. */}
        {facilities
          .filter((facility) => ground?.facility_ids.includes(facility.id))
          .map((facility) => {
            const on = draft.facility_ids.includes(facility.id);
            return (
              <Pressable
                key={facility.id}
                accessibilityRole="switch"
                accessibilityState={{ checked: on }}
                onPress={() => toggleFacility(facility.id)}
                className={`flex-row items-center justify-between rounded-[12px] px-4 py-3 ${on ? 'bg-highlight' : 'bg-surface-secondary'}`}
              >
                <Text
                  className={on ? 'text-highlight-foreground' : 'text-muted'}
                  style={{ fontFamily: fonts.bold }}
                >
                  {facility.name}
                </Text>
                {on ? (
                  <View className="size-6 items-center justify-center rounded-full bg-highlight-foreground">
                    <Icon name="Check" color={highlight} size={14} />
                  </View>
                ) : (
                  <View className="size-6 rounded-full border-2 border-separator" />
                )}
              </Pressable>
            );
          })}
      </View>

      <View className="gap-2">
        <Text className="text-[13px] text-foreground" style={{ fontFamily: fonts.bold }}>
          Range ball cap
        </Text>
        <View className="flex-row gap-2">
          {BALL_CAPS.map((cap) => {
            const on = draft.ball_cap === cap;
            return (
              <Pressable
                key={String(cap)}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                onPress={() => onChange({ ...draft, ball_cap: cap })}
                className={`flex-1 rounded-[12px] py-2 ${on ? 'bg-segment' : 'bg-surface-secondary'}`}
              >
                <Text
                  className={`text-center text-[13px] ${on ? 'text-segment-foreground' : 'text-foreground'}`}
                  style={{ fontFamily: fonts.bold }}
                >
                  {cap ?? 'No cap'}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </View>

      <Button
        size="lg"
        isDisabled={draft.facility_ids.length === 0 || split?.categories.length === 0}
        onPress={() => onApply(draft)}
      >
        <Button.Label>Regenerate with this setup</Button.Label>
      </Button>
    </SheetScrollView>
  );
}

/**
 * Automatic (the two weakest the Facilities allow) or one or two SG Categories of the golfer's
 * choosing. A third pick replaces the earlier of the two. One today's Facilities can't serve is
 * disabled, with its reason underneath.
 */
function CategoryPick({
  picked,
  unavailable,
  split,
  onChange,
}: {
  picked: SgCategory[];
  unavailable: SplitData['unavailable'];
  split: SplitData['categories'] | undefined;
  onChange: (picked: SgCategory[]) => void;
}) {
  const categories = Object.keys(CATEGORIES) as SgCategory[];
  const reason = (category: SgCategory) =>
    unavailable.find((skip) => skip.sg_category === category)?.reason;
  const toggle = (category: SgCategory) => {
    const next = picked.includes(category)
      ? picked.filter((other) => other !== category)
      : [...picked, category].slice(-2);
    // Kept in the fixed SG Category order.
    onChange(categories.filter((other) => next.includes(other)));
  };

  return (
    <View className="gap-2">
      <Text className="text-[13px] text-foreground" style={{ fontFamily: fonts.bold }}>
        SG Categories
      </Text>
      <View className="flex-row flex-wrap items-start gap-2">
        <Chip
          variant="tertiary"
          background={null}
          accessibilityRole="radio"
          accessibilityState={{ checked: picked.length === 0 }}
          onPress={() => onChange([])}
          className={`rounded-[6px] px-3 py-2 ${picked.length === 0 ? 'bg-segment' : 'bg-surface-secondary'}`}
        >
          <Chip.Label
            className={`text-[13px] ${picked.length === 0 ? 'text-segment-foreground' : 'text-foreground'}`}
            style={{ fontFamily: fonts.bold }}
          >
            Automatic
          </Chip.Label>
        </Chip>
        {categories.map((category) => {
          const on = picked.includes(category);
          const why = reason(category);
          const disabled = !on && why !== undefined;
          return (
            <View key={category} className="max-w-[120px] items-center gap-1">
              <Chip
                variant="tertiary"
                background={null}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on, disabled }}
                accessibilityLabel={CATEGORIES[category].name}
                accessibilityHint={why}
                disabled={disabled}
                onPress={() => toggle(category)}
                className={`rounded-[6px] px-3 py-2 ${on ? CATEGORIES[category].bg : 'bg-surface-secondary'} ${disabled ? 'opacity-40' : ''}`}
              >
                <Chip.Label
                  className={`text-[13px] ${on ? 'text-cat-foreground' : 'text-foreground'}`}
                  style={{ fontFamily: fonts.extraBold }}
                >
                  {CATEGORIES[category].code}
                </Chip.Label>
              </Chip>
              {why !== undefined && (
                <Text
                  className="text-center text-[11px] text-muted"
                  style={{ fontFamily: fonts.body }}
                >
                  {why}
                </Text>
              )}
            </View>
          );
        })}
      </View>
      <Text className="text-[13px] text-muted" style={{ fontFamily: fonts.body }}>
        {pickHint(
          picked.map((category) => CATEGORIES[category].name),
          split,
        )}
      </Text>
    </View>
  );
}
