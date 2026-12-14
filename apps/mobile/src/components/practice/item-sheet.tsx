import type { SessionItemChoiceData, SessionItemData } from '@gtrack/types';
import { Alert, BottomSheet, Button, Spinner } from 'heroui-native';
import { useState } from 'react';
import { Pressable, Text, View } from 'react-native';
import { useCSSVariable } from 'uniwind';
import { Icon } from '@/components/icons';
import {
  CATEGORIES,
  CategoryBadge,
  FocusChip,
  LevelMeter,
  Section,
  targetsText,
} from '@/components/practice/parts';
import { SheetScrollView } from '@/components/sheet-scroll-view';
import { Invalid, Offline } from '@/lib/api';
import { useSession } from '@/lib/session';
import { fonts } from '@/lib/theme';

/**
 * What a Session Item entails: a Game's rules at its Level, scoring and targets, a Drill's setup,
 * or what the warm-up is. Swapping lives here, so the golfer reads an item before replacing it;
 * picking another shows its details in the same sheet.
 */
export function ItemSheet({
  sessionId,
  item,
  canSwap,
  onSwapped,
  onClose,
}: {
  sessionId: string;
  item: SessionItemData | null;
  canSwap: boolean;
  onSwapped: (pickedId: string) => Promise<void>;
  onClose: () => void;
}) {
  return (
    <BottomSheet isOpen={item !== null} onOpenChange={(open) => !open && onClose()}>
      <BottomSheet.Portal>
        <BottomSheet.Overlay />
        <BottomSheet.Content
          snapPoints={['75%']}
          enableOverDrag={false}
          enableDynamicSizing={false}
          contentContainerClassName="h-full"
          backgroundClassName="rounded-t-[24px] bg-overlay"
        >
          {item && (
            <ItemBody
              key={item.id + item.name}
              sessionId={sessionId}
              item={item}
              canSwap={canSwap}
              onSwapped={onSwapped}
            />
          )}
        </BottomSheet.Content>
      </BottomSheet.Portal>
    </BottomSheet>
  );
}

function ItemBody({
  sessionId,
  item,
  canSwap,
  onSwapped,
}: {
  sessionId: string;
  item: SessionItemData;
  canSwap: boolean;
  onSwapped: (pickedId: string) => Promise<void>;
}) {
  const { call } = useSession();
  const [foreground] = useCSSVariable(['--color-foreground']) as string[];
  const [choices, setChoices] = useState<SessionItemChoiceData[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const noun = item.kind === 'drill' ? 'Drill' : 'Game';

  // Swapping needs the server, so a failure says why rather than leaving the sheet as it was.
  const attempt = async (run: () => Promise<void>) => {
    setBusy(true);
    setProblem(null);
    try {
      await run();
    } catch (error) {
      setProblem(
        error instanceof Offline
          ? `Swapping this ${noun} needs a connection. Try again when you’re online.`
          : error instanceof Invalid
            ? error.message
            : 'Something went wrong. Try again.',
      );
    } finally {
      setBusy(false);
    }
  };

  const openChoices = () =>
    attempt(async () =>
      setChoices(
        await call<SessionItemChoiceData[]>(
          `/practice-sessions/${sessionId}/items/${item.id}/alternatives`,
        ),
      ),
    );

  const pick = (choice: SessionItemChoiceData) => attempt(() => onSwapped(choice.id));

  return (
    <SheetScrollView contentContainerClassName="gap-4 p-5 pb-10">
      <View className="gap-1.5">
        <View className="flex-row items-center gap-2">
          {item.sg_category && <CategoryBadge category={item.sg_category} />}
          <Text className="text-[12px] text-muted" style={{ fontFamily: fonts.bold }}>
            {item.kind === 'warm_up' ? 'Unscored' : noun} · {item.minutes} min
            {item.balls ? ` · ${item.balls} balls` : ''}
          </Text>
        </View>
        <BottomSheet.Title
          className="text-[24px] text-foreground"
          style={{ fontFamily: fonts.extraBold }}
        >
          {item.name}
        </BottomSheet.Title>
        {item.level !== null && <LevelMeter level={item.level} />}
        {item.level !== null && item.starting_level && (
          <Text className="text-[12px] text-muted" style={{ fontFamily: fonts.body }}>
            Never played: starts at Level {item.level} from your Handicap Index.
          </Text>
        )}
        {item.focus && <FocusChip text={item.focus} />}
      </View>

      {problem && (
        <Alert status="warning">
          <Alert.Indicator />
          <Alert.Content>
            <Alert.Title>{problem}</Alert.Title>
          </Alert.Content>
        </Alert>
      )}

      {choices ? (
        <View className="gap-3">
          <Text className="text-[13px] text-muted" style={{ fontFamily: fonts.body }}>
            Other {noun}s for {item.sg_category && CATEGORIES[item.sg_category].name} you can play
            today, least recently played first.
          </Text>
          {choices.length === 0 && (
            <Text className="text-[15px] text-foreground" style={{ fontFamily: fonts.body }}>
              Nothing else fits today’s Facilities.
            </Text>
          )}
          {choices.map((choice) => (
            <Pressable
              key={choice.id}
              disabled={busy}
              accessibilityRole="button"
              accessibilityLabel={`Swap for ${choice.name}`}
              onPress={() => pick(choice)}
              className="gap-1.5 rounded-[18px] bg-surface-secondary p-4"
            >
              <Text className="text-[16px] text-foreground" style={{ fontFamily: fonts.bold }}>
                {choice.name}
              </Text>
              <Text className="text-[12px] text-muted" style={{ fontFamily: fonts.bold }}>
                {choice.minutes} min{choice.balls ? ` · ${choice.balls} balls` : ''}
              </Text>
              {choice.level !== null && <LevelMeter level={choice.level} />}
            </Pressable>
          ))}
          <Button variant="tertiary" isDisabled={busy} onPress={() => setChoices(null)}>
            <Button.Label>Keep {item.name}</Button.Label>
          </Button>
        </View>
      ) : (
        <>
          {item.kind === 'warm_up' && (
            <Section title="What to do">
              A few easy swings with a short club, then a handful of chips and putts. Nothing is
              scored.
            </Section>
          )}
          {item.kind === 'drill' && item.wording && <Section title="Setup">{item.wording}</Section>}
          {item.kind === 'game' && item.wording && (
            <>
              <Section title={item.level !== null ? `Rules at Level ${item.level}` : 'Rules'}>
                {item.wording}
              </Section>
              {item.scoring && <Section title="Scoring">{item.scoring}</Section>}
              {item.level !== null &&
                item.up !== null &&
                item.down !== null &&
                item.score_better && (
                  <Section title="Targets">
                    {targetsText(item.score_better, item.level, item.up, item.down)}
                  </Section>
                )}
              {canSwap && (
                <Text className="text-[12px] text-muted" style={{ fontFamily: fonts.body }}>
                  Your Level and this wording are fixed when you start the Practice Session.
                </Text>
              )}
            </>
          )}
          {canSwap && item.kind !== 'warm_up' && (
            <Button variant="secondary" isDisabled={busy} onPress={openChoices}>
              {busy ? (
                <Spinner size="sm" />
              ) : (
                <Icon name="ArrowRightArrowLeft" color={foreground} size={16} />
              )}
              <Button.Label>Swap this {noun}</Button.Label>
            </Button>
          )}
        </>
      )}
    </SheetScrollView>
  );
}
