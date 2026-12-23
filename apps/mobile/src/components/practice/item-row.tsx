import type { SessionItemData } from '@gtrack/types';
import { Pressable, Text, View } from 'react-native';
import { Icon } from '@/components/icons';
import { CategoryBadge, FocusChip, LevelMeter } from '@/components/practice/parts';
import { fonts } from '@/lib/theme';

/** Minutes on the left, then the SG Category and name, and what kind of item it is. */
export function ItemRow({
  item,
  first,
  chevron,
  onOpen,
}: {
  item: SessionItemData;
  first: boolean;
  chevron: string;
  onOpen: () => void;
}) {
  return (
    <Pressable
      onPress={onOpen}
      accessibilityRole="button"
      accessibilityLabel={`Open ${item.name}`}
      className={`flex-row items-center gap-3 py-2 ${first ? '' : 'border-t border-separator'}`}
    >
      <Text className="w-9 text-[15px] text-foreground" style={{ fontFamily: fonts.extraBold }}>
        {item.minutes}′
      </Text>
      <View className="flex-1 gap-1">
        <View className="flex-row items-center gap-2">
          {item.sg_category && <CategoryBadge category={item.sg_category} />}
          <Text
            className="flex-1 text-[15px] text-foreground"
            style={{ fontFamily: fonts.bold }}
            numberOfLines={1}
          >
            {item.name}
          </Text>
        </View>
        {item.kind === 'game' && item.level !== null && (
          <View className="flex-row flex-wrap items-center gap-x-2">
            <LevelMeter level={item.level} />
            {item.starting_level && (
              <Text className="text-[11px] text-muted" style={{ fontFamily: fonts.body }}>
                from Handicap Index
              </Text>
            )}
          </View>
        )}
        {item.kind === 'drill' && (
          <Text className="text-[12px] text-muted" style={{ fontFamily: fonts.bold }}>
            Drill{item.balls ? ` · ${item.balls} balls` : ''}
          </Text>
        )}
        {item.kind === 'warm_up' && (
          <Text className="text-[12px] text-muted" style={{ fontFamily: fonts.bold }}>
            Unscored
          </Text>
        )}
        {item.focus && <FocusChip text={item.focus} />}
      </View>
      <Icon name="ChevronRight" color={chevron} size={16} />
    </Pressable>
  );
}
