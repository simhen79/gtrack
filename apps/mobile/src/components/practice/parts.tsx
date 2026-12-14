import type { ScoreBetter, SessionCategoryData, SessionSkipData, SgCategory } from '@gtrack/types';
import { Alert, Button } from 'heroui-native';
import { Text, View } from 'react-native';
import { fonts } from '@/lib/theme';

/** Each SG Category's code, name and colour, in their fixed order. */
export const CATEGORIES: Record<SgCategory, { code: string; name: string; bg: string }> = {
  off_the_tee: { code: 'OTT', name: 'Off the Tee', bg: 'bg-cat-ott' },
  approach: { code: 'APP', name: 'Approach', bg: 'bg-cat-app' },
  short_game: { code: 'SHG', name: 'Short Game', bg: 'bg-cat-shg' },
  putting: { code: 'PUT', name: 'Putting', bg: 'bg-cat-put' },
};

/** The Facilities' short names, for the setup summary. */
export const FACILITY_SHORT: Record<string, string> = {
  range_bay: 'Range',
  chipping_area: 'Chipping',
  putting_green: 'Putting',
  practice_bunker: 'Bunker',
};

export function CategoryBadge({ category }: { category: SgCategory }) {
  return (
    <View className={`rounded-[6px] px-1.5 py-0.5 ${CATEGORIES[category].bg}`}>
      <Text className="text-[11px] text-cat-foreground" style={{ fontFamily: fonts.extraBold }}>
        {CATEGORIES[category].code}
      </Text>
    </View>
  );
}

/** The one line saying Focus played a part in a pick, such as "Picked for your 150 m+ Approach". */
export function FocusChip({ text }: { text: string }) {
  return (
    <View className="h-7 self-start justify-center rounded-[6px] bg-surface-tertiary px-2.5">
      <Text className="text-[12px] text-foreground" style={{ fontFamily: fonts.bold }}>
        {text}
      </Text>
    </View>
  );
}

/** Five pips beside "Level N", so a screen reader hears "Level 3 of 5". */
export function LevelMeter({ level }: { level: number }) {
  return (
    <View
      className="flex-row items-center gap-2"
      accessibilityRole="progressbar"
      accessibilityLabel={`Level ${level} of 5`}
      accessibilityValue={{ min: 1, max: 5, now: level }}
    >
      <View className="flex-row gap-1">
        {[1, 2, 3, 4, 5].map((pip) => (
          <View
            key={pip}
            className={`h-2 w-4 rounded-[4px] ${pip <= level ? 'bg-highlight' : 'bg-surface-tertiary'}`}
          />
        ))}
      </View>
      <Text className="text-[12px] text-muted" style={{ fontFamily: fonts.bold }}>
        Level {level}
      </Text>
    </View>
  );
}

/** The split as one stacked bar, each SG Category in its colour, weakest first. */
export function SplitBar({
  categories,
  height = 'h-3',
}: {
  categories: SessionCategoryData[];
  height?: string;
}) {
  const total = categories.reduce((sum, category) => sum + category.minutes, 0) || 1;
  return (
    <View className={`flex-row gap-1 overflow-hidden rounded-full ${height}`}>
      {categories.map((category) => (
        <View
          key={category.sg_category}
          className={`rounded-full ${CATEGORIES[category.sg_category].bg}`}
          style={{ flex: category.minutes / total }}
        />
      ))}
    </View>
  );
}

/**
 * Quiet notes for a skipped SG Category, and for a ball cap that cut the range bay's time.
 * `rangeBayMinutes` is known only from the split preview, so the session's note just names the cap.
 */
export function SplitNotes({
  skips,
  ballCap,
  rangeBayMinutes,
}: {
  skips: SessionSkipData[];
  ballCap: number | null;
  rangeBayMinutes?: number | null;
}) {
  const capped = rangeBayMinutes !== undefined ? rangeBayMinutes !== null : ballCap !== null;
  if (skips.length === 0 && !capped) return null;
  return (
    <View className="gap-2">
      {skips.map((skip) => (
        <Alert key={skip.sg_category} status="default">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>
              {CATEGORIES[skip.sg_category].name} skipped: {skip.reason}.
            </Alert.Title>
            <Alert.Description>Its share moves to the next-weakest SG Category.</Alert.Description>
          </Alert.Content>
        </Alert>
      ))}
      {capped && (
        <Alert status="default">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>
              {rangeBayMinutes != null
                ? `${ballCap} range balls cap the range bay at ${rangeBayMinutes} min.`
                : `${ballCap} range balls cap the range bay.`}
            </Alert.Title>
            <Alert.Description>Other Facilities keep their time.</Alert.Description>
          </Alert.Content>
        </Alert>
      )}
    </View>
  );
}

export function NoConnection({ onRetry }: { onRetry: () => void }) {
  return (
    <Alert status="danger">
      <Alert.Indicator />
      <Alert.Content>
        <Alert.Title>Generating a Practice Session needs a connection</Alert.Title>
        <Alert.Description>Check you’re online, then try again.</Alert.Description>
        <Button size="sm" variant="secondary" className="mt-2 self-start" onPress={onRetry}>
          <Button.Label>Try again</Button.Label>
        </Button>
      </Alert.Content>
    </Alert>
  );
}

/** "9 or more counts towards Level 3. 6 or fewer counts towards Level 1." */
export function targetsText(better: ScoreBetter, level: number, up: number, down: number) {
  const [beyondUp, beyondDown] =
    better === 'higher' ? ['or more', 'or fewer'] : ['or fewer', 'or more'];
  const upLine =
    level < 5 ? `${up} ${beyondUp} counts towards Level ${level + 1}.` : 'Level 5 is the top.';
  const downLine =
    level > 1
      ? `${down} ${beyondDown} counts towards Level ${level - 1}.`
      : 'Level 1 is the floor.';
  return `${upLine} ${downLine}`;
}

export function Section({ title, children }: { title: string; children: string }) {
  return (
    <View className="gap-1">
      <Text className="text-[13px] text-foreground" style={{ fontFamily: fonts.bold }}>
        {title}
      </Text>
      <Text
        className="text-[15px] leading-[22px] text-foreground"
        style={{ fontFamily: fonts.body }}
      >
        {children}
      </Text>
    </View>
  );
}
