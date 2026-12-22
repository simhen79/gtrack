import type { FacilityData, PracticeGroundData, SessionSkipData, SgCategory } from '@gtrack/types';
import { Slider } from 'heroui-native';
import { Pressable, Text, View } from 'react-native';
import { useCSSVariable } from 'uniwind';
import { Icon } from '@/components/icons';
import { CATEGORIES } from '@/components/practice/parts';
import { fonts } from '@/lib/theme';

export type VisitDraft = {
  date: string;
  practice_ground_id: string;
  minutes: number;
  facility_ids: string[];
  sg_categories: SgCategory[];
};

const ORDER = Object.keys(CATEGORIES) as SgCategory[];

/**
 * A planned visit's setup, right on its day's page: minutes, Practice Ground, the Facilities on
 * hand and, optionally, one or two picked SG Categories. An SG Category the Facilities can't serve
 * can't be picked, and says why.
 */
export function VisitFields({
  visit,
  grounds,
  facilities,
  unavailable,
  errors,
  onChange,
}: {
  visit: VisitDraft;
  grounds: PracticeGroundData[];
  facilities: FacilityData[];
  unavailable: SessionSkipData[];
  errors: Record<string, string>;
  onChange: (visit: VisitDraft) => void;
}) {
  const [highlight] = useCSSVariable(['--color-highlight']) as string[];
  const ground = grounds.find((other) => other.id === visit.practice_ground_id);
  const reason = (category: SgCategory) =>
    unavailable.find((skip) => skip.sg_category === category)?.reason;

  const pick = (category: SgCategory) => {
    const on = visit.sg_categories.includes(category);
    // Two at most: a third pick replaces the earlier of the two.
    const picked = on
      ? visit.sg_categories.filter((other) => other !== category)
      : [...visit.sg_categories, category].slice(-2);
    onChange({ ...visit, sg_categories: ORDER.filter((other) => picked.includes(other)) });
  };

  return (
    <View className="gap-5">
      <Slider
        value={visit.minutes}
        onChange={(minutes) => onChange({ ...visit, minutes: minutes as number })}
        minValue={20}
        maxValue={120}
        step={5}
      >
        <View className="flex-row items-baseline justify-between">
          <Label>Minutes</Label>
          <Text className="text-[32px] text-foreground" style={{ fontFamily: fonts.extraBold }}>
            {visit.minutes}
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
      <Problem text={errors.minutes} />

      <View className="gap-2">
        <Label>Practice Ground</Label>
        <View className="flex-row flex-wrap gap-2">
          {grounds.map((other) => {
            const on = other.id === visit.practice_ground_id;
            return (
              <Pressable
                key={other.id}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                // A new Practice Ground brings all its Facilities, and the picks start again.
                onPress={() =>
                  onChange({
                    ...visit,
                    practice_ground_id: other.id,
                    facility_ids: other.facility_ids,
                    sg_categories: [],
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
        <Problem text={errors.practice_ground_id} />
      </View>

      <View className="gap-2">
        <Label>Facilities on this visit</Label>
        {facilities
          .filter((facility) => ground?.facility_ids.includes(facility.id))
          .map((facility) => {
            const on = visit.facility_ids.includes(facility.id);
            return (
              <Pressable
                key={facility.id}
                accessibilityRole="switch"
                accessibilityState={{ checked: on }}
                onPress={() =>
                  onChange({
                    ...visit,
                    facility_ids: on
                      ? visit.facility_ids.filter((id) => id !== facility.id)
                      : [...visit.facility_ids, facility.id],
                  })
                }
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
        <Problem text={errors.facility_ids} />
      </View>

      <View className="gap-2">
        <Label>SG Categories</Label>
        <View className="flex-row gap-1 rounded-[14px] bg-surface-secondary p-1">
          {ORDER.map((category) => {
            const on = visit.sg_categories.includes(category);
            const disabled = reason(category) !== undefined && !on;
            return (
              <Pressable
                key={category}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: on, disabled }}
                accessibilityLabel={CATEGORIES[category].name}
                disabled={disabled}
                onPress={() => pick(category)}
                className={`h-11 flex-1 items-center justify-center rounded-[10px] ${on ? 'bg-segment' : ''} ${disabled ? 'opacity-40' : ''}`}
              >
                <Text
                  className={`text-[13px] ${on ? 'text-segment-foreground' : 'text-foreground'}`}
                  style={{ fontFamily: fonts.extraBold }}
                >
                  {CATEGORIES[category].code}
                </Text>
              </Pressable>
            );
          })}
        </View>
        <Text className="text-[13px] text-muted" style={{ fontFamily: fonts.body }}>
          {visit.sg_categories.length === 0
            ? 'Automatic: this visit takes its share of the week.'
            : visit.sg_categories.length === 1
              ? `All the time after the warm-up on ${CATEGORIES[visit.sg_categories[0]].name}.`
              : 'Split 2:1 towards the weaker.'}
        </Text>
        {unavailable.map((skip) => (
          <Text
            key={skip.sg_category}
            className="text-[13px] text-muted"
            style={{ fontFamily: fonts.body }}
          >
            {CATEGORIES[skip.sg_category].name}: {skip.reason}.
          </Text>
        ))}
        <Problem text={errors.sg_categories} />
      </View>
    </View>
  );
}

function Label({ children }: { children: string }) {
  return (
    <Text className="text-[13px] text-foreground" style={{ fontFamily: fonts.bold }}>
      {children}
    </Text>
  );
}

function Problem({ text }: { text?: string }) {
  if (!text) return null;
  return (
    <Text className="text-[13px] text-danger" style={{ fontFamily: fonts.bold }}>
      {text}
    </Text>
  );
}
