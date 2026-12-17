import { Chip } from 'heroui-native';
import { Text, View } from 'react-native';
import { fonts } from '@/lib/theme';

export type Connection =
  | { kind: 'online' }
  | { kind: 'offline'; saved: number }
  | { kind: 'uploading'; sent: number; of: number };

export const connectionWords = (connection: Connection) =>
  connection.kind === 'online'
    ? 'Online'
    : connection.kind === 'offline'
      ? `Offline · ${connection.saved} ${connection.saved === 1 ? 'score' : 'scores'} saved`
      : `Uploading ${connection.sent} of ${connection.of}`;

/**
 * Always in the live header. Outline, mark and words all change, so it reads without colour.
 * Tapping it tries the upload again.
 */
export function ConnectionChip({
  connection,
  onPress,
}: {
  connection: Connection;
  onPress: () => void;
}) {
  const words = connectionWords(connection);
  return (
    <Chip
      variant="tertiary"
      color={
        connection.kind === 'online'
          ? 'success'
          : connection.kind === 'offline'
            ? 'warning'
            : 'default'
      }
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={words}
      background={null}
      className={`rounded-full border-2 bg-transparent px-3 py-1.5 ${
        connection.kind === 'online'
          ? 'border-success'
          : connection.kind === 'offline'
            ? 'border-warning'
            : 'border-foreground'
      }`}
      style={{ borderStyle: connection.kind === 'offline' ? 'dashed' : 'solid' }}
    >
      {connection.kind === 'online' && <View className="h-2 w-2 rounded-full bg-success" />}
      {connection.kind !== 'online' && (
        <Text
          className={`text-[13px] ${connection.kind === 'offline' ? 'text-warning' : 'text-foreground'}`}
          style={{ fontFamily: fonts.extraBold }}
        >
          {connection.kind === 'offline' ? '⊘' : '↑'}
        </Text>
      )}
      <Chip.Label className="text-[13px] text-foreground" style={{ fontFamily: fonts.bold }}>
        {words}
      </Chip.Label>
    </Chip>
  );
}
