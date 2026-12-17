import type { SessionItemData } from '@gtrack/types';
import { Button, Dialog } from 'heroui-native';
import { ScrollView, Text, View } from 'react-native';
import { useCSSVariable } from 'uniwind';
import { Icon } from '@/components/icons';
import {
  connectionExplanation,
  connectionWords,
  type Connection,
} from '@/components/live/connection-chip';
import { Section, targetsText } from '@/components/practice/parts';
import { fonts } from '@/lib/theme';

/** A Session Item's rules at its Level, its scoring and targets, behind the Rules button. */
export function RulesDialog({
  item,
  open,
  onOpenChange,
}: {
  item: SessionItemData;
  open: boolean;
  onOpenChange: (open: boolean) => void;
}) {
  const targets =
    item.level !== null && item.up !== null && item.down !== null && item.score_better
      ? targetsText(item.score_better, item.level, item.up, item.down)
      : null;
  return (
    <Dialog isOpen={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay />
        <Dialog.Content className="max-h-[80%] gap-4">
          <Dialog.Title>{item.name}</Dialog.Title>
          <ScrollView contentContainerClassName="gap-4">
            {item.wording && (
              <Section title={item.kind === 'game' ? 'Rules' : 'Setup'}>{item.wording}</Section>
            )}
            {item.scoring && <Section title="Scoring">{item.scoring}</Section>}
            {targets && <Section title={`Targets at Level ${item.level}`}>{targets}</Section>}
          </ScrollView>
          <Button variant="tertiary" onPress={() => onOpenChange(false)}>
            <Button.Label>Close</Button.Label>
          </Button>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog>
  );
}

/** "End this Practice Session?" in the same layout and words as every confirm. */
export function EndDialog({
  open,
  onOpenChange,
  onEnd,
  unfinishedGame,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEnd: () => void;
  /** The Game on screen, if it's started and unfinished. */
  unfinishedGame: string | null;
}) {
  const [danger] = useCSSVariable(['--color-danger']) as string[];
  return (
    <Dialog isOpen={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay />
        <Dialog.Content className="gap-4">
          <View className="flex-row items-center justify-between gap-3">
            <Dialog.Title>End this Practice Session?</Dialog.Title>
            <Icon name="TriangleExclamation" color={danger} />
          </View>
          <Dialog.Description>
            Games you finished keep their scores.{' '}
            {unfinishedGame ? (
              <>
                <Text className="text-foreground" style={{ fontFamily: fonts.bold }}>
                  {unfinishedGame}
                </Text>{' '}
                saves no score but counts as played.{' '}
              </>
            ) : null}
            You can’t pick this Practice Session up again.
          </Dialog.Description>
          <View className="gap-2">
            <Button variant="tertiary" onPress={() => onOpenChange(false)}>
              <Button.Label>Keep Practice Session</Button.Label>
            </Button>
            <Button
              variant="danger"
              onPress={() => {
                onOpenChange(false);
                onEnd();
              }}
            >
              <Button.Label>End Practice Session</Button.Label>
            </Button>
          </View>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog>
  );
}

/** Behind the ConnectionChip: what is queued, and a way to upload it now. */
export function ConnectionDialog({
  connection,
  open,
  onOpenChange,
  onRetry,
}: {
  connection: Connection;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onRetry: () => void;
}) {
  return (
    <Dialog isOpen={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay />
        <Dialog.Content className="gap-4">
          <Dialog.Title>{connectionWords(connection)}</Dialog.Title>
          <Dialog.Description>{connectionExplanation(connection)}</Dialog.Description>
          <View className="gap-2">
            {connection.kind === 'offline' && (
              <Button
                onPress={() => {
                  onOpenChange(false);
                  onRetry();
                }}
              >
                <Button.Label>Try again</Button.Label>
              </Button>
            )}
            <Button variant="tertiary" onPress={() => onOpenChange(false)}>
              <Button.Label>Close</Button.Label>
            </Button>
          </View>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog>
  );
}
