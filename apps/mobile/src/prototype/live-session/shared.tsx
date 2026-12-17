// PROTOTYPE (#31 live Practice Session): throwaway, branch prototype/31-live-session only.
// The two pieces the design system already specifies, shared by every variant: ConnectionChip
// and the end-early Dialog. Everything else is each variant's own.

import { Button, Dialog } from 'heroui-native';
import { Pressable, Text, View } from 'react-native';
import { useCSSVariable } from 'uniwind';
import { Icon } from '@/components/icons';
import { fonts } from '@/lib/theme';
import type { Connection } from './store';

/** Outline, mark and words all change, so it reads without colour. */
export function ConnectionChip({
  connection,
  onPress,
}: {
  connection: Connection;
  onPress?: () => void;
}) {
  const words =
    connection.kind === 'online'
      ? 'Online'
      : connection.kind === 'offline'
        ? `Offline · ${connection.saved} ${connection.saved === 1 ? 'score' : 'scores'} saved`
        : `Uploading ${connection.sent} of ${connection.of}`;
  const tone =
    connection.kind === 'online'
      ? 'border-success'
      : connection.kind === 'offline'
        ? 'border-warning'
        : 'border-foreground';
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={words}
      className={`flex-row items-center gap-1.5 rounded-full border-2 px-3 py-1.5 ${tone}`}
      style={{ borderStyle: connection.kind === 'offline' ? 'dashed' : 'solid' }}
    >
      {connection.kind === 'online' && <View className="h-2 w-2 rounded-full bg-success" />}
      {connection.kind === 'offline' && (
        <Text className="text-[13px] text-warning" style={{ fontFamily: fonts.extraBold }}>
          ⊘
        </Text>
      )}
      {connection.kind === 'uploading' && (
        <Text className="text-[13px] text-foreground" style={{ fontFamily: fonts.extraBold }}>
          ↑
        </Text>
      )}
      <Text className="text-[13px] text-foreground" style={{ fontFamily: fonts.bold }}>
        {words}
      </Text>
    </Pressable>
  );
}

/** "End this Practice Session?" in the same layout and words as every confirm. */
export function EndDialog({
  open,
  onOpenChange,
  onEnd,
  inGame,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEnd: () => void;
  /** The name of a Game left unfinished, if any. */
  inGame: string | null;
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
            {inGame ? (
              <>
                <Text className="text-foreground" style={{ fontFamily: fonts.bold }}>
                  {inGame}
                </Text>{' '}
                saves no score but counts as played.{' '}
              </>
            ) : null}
            You can’t pick this Practice Session up again.
          </Dialog.Description>
          <View className="gap-2">
            <Button variant="tertiary" onPress={() => onOpenChange(false)}>
              <Button.Label>Keep practising</Button.Label>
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

/** After the last Session Item, or after ending early: what was saved. Shared so the variants
 * are judged on the live screen itself, not on this. */
export function Summary({
  status,
  lines,
  onAgain,
}: {
  status: 'completed' | 'abandoned';
  lines: { name: string; result: string }[];
  onAgain: () => void;
}) {
  return (
    <View className="flex-1 gap-4 bg-background px-5 pt-16">
      <Text className="text-[34px] text-foreground" style={{ fontFamily: fonts.serif }}>
        {status === 'completed' ? 'Practice Session done' : 'Practice Session ended'}
      </Text>
      <View className="gap-2">
        {lines.map((line) => (
          <View key={line.name} className="flex-row justify-between rounded-[18px] bg-surface p-4">
            <Text className="text-[15px] text-foreground" style={{ fontFamily: fonts.bold }}>
              {line.name}
            </Text>
            <Text className="text-[15px] text-foreground" style={{ fontFamily: fonts.extraBold }}>
              {line.result}
            </Text>
          </View>
        ))}
      </View>
      <Button variant="secondary" onPress={onAgain}>
        <Button.Label>Start again (prototype)</Button.Label>
      </Button>
    </View>
  );
}
