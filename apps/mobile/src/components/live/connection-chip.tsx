import { Chip } from 'heroui-native';
import { Text, View } from 'react-native';
import { fonts } from '@/lib/theme';

export type Connection =
  | { kind: 'online' }
  | { kind: 'offline'; saved: number }
  /** The server refused the phone's token: nothing uploads until the golfer signs in again. */
  | { kind: 'signedOut'; saved: number }
  | { kind: 'uploading'; sent: number; of: number };

const scores = (count: number) => `${count} ${count === 1 ? 'score' : 'scores'}`;

const withSaved = (words: string, saved: number) =>
  saved === 0 ? words : `${words} · ${scores(saved)} saved`;

export const connectionWords = (connection: Connection) =>
  connection.kind === 'online'
    ? 'Online'
    : connection.kind === 'offline'
      ? withSaved('Offline', connection.saved)
      : connection.kind === 'signedOut'
        ? withSaved('Signed out', connection.saved)
        : `Uploading ${connection.sent} of ${connection.of}`;

/** What's queued, for the explanation behind the chip. */
export const connectionExplanation = (connection: Connection) =>
  connection.kind === 'online'
    ? 'Everything you’ve scored is uploaded.'
    : connection.kind === 'offline'
      ? connection.saved === 0
        ? 'Keep playing: what you score is saved on this phone and uploads when you’re back online, or try again now.'
        : `${scores(connection.saved)} saved on this phone, waiting to upload. Keep playing: they upload when you’re back online, or try again now.`
      : connection.kind === 'signedOut'
        ? 'Sign in again to upload what you’ve scored. Keep playing: it’s kept on this phone until then.'
        : 'Uploading what you’ve scored. Keep playing.';

/** Outline, mark and colour for each state, so the chip reads without colour too. */
const looks = {
  online: { color: 'success', border: 'border-success', mark: null, markClass: '' },
  offline: { color: 'warning', border: 'border-warning', mark: '⊘', markClass: 'text-warning' },
  signedOut: { color: 'warning', border: 'border-warning', mark: '⊘', markClass: 'text-warning' },
  uploading: {
    color: 'default',
    border: 'border-foreground',
    mark: '↑',
    markClass: 'text-foreground',
  },
} as const;

/**
 * Always in the live header. Outline, mark and words all change, so it reads without colour.
 * Tapping it explains what is queued.
 */
export function ConnectionChip({
  connection,
  onPress,
}: {
  connection: Connection;
  onPress: () => void;
}) {
  const words = connectionWords(connection);
  const look = looks[connection.kind];
  return (
    <Chip
      variant="tertiary"
      color={look.color}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={words}
      accessibilityHint="Explains what is waiting to upload"
      background={null}
      className={`rounded-full border-2 bg-transparent px-3 py-1.5 ${look.border}`}
      style={{ borderStyle: look.color === 'warning' ? 'dashed' : 'solid' }}
    >
      {look.mark === null ? (
        <View className="h-2 w-2 rounded-full bg-success" />
      ) : (
        <Text className={`text-[12px] ${look.markClass}`} style={{ fontFamily: fonts.extraBold }}>
          {look.mark}
        </Text>
      )}
      <Chip.Label className="text-[12px] text-foreground" style={{ fontFamily: fonts.bold }}>
        {words}
      </Chip.Label>
    </Chip>
  );
}
