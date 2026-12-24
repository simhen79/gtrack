import type { SessionNoteData } from '@gtrack/types';
import { useState } from 'react';
import { Pressable, ScrollView, Text } from 'react-native';
import { fonts } from '@/lib/theme';
import { longDate } from '@/lib/week';

/**
 * The golfer's most recent Session Note, read-only above Start, so the feel that worked goes
 * into the next Practice Session. Cut to three lines: a tap shows it all.
 */
export function LastSessionNote({ note }: { note: SessionNoteData }) {
  const [whole, setWhole] = useState(false);
  return (
    <Pressable
      onPress={() => setWhole((now) => !now)}
      accessibilityRole="button"
      accessibilityHint={whole ? 'Shows less of the Session Note' : 'Shows the whole Session Note'}
      className="gap-1 rounded-[18px] bg-surface p-4"
    >
      <Text className="text-[13px] text-muted" style={{ fontFamily: fonts.bold }}>
        Session Note · {longDate(note.date)}
      </Text>
      {/* A whole note of up to 2,000 characters scrolls rather than pushing Start off the screen. */}
      <ScrollView style={{ maxHeight: whole ? 280 : undefined }} scrollEnabled={whole}>
        <Text
          className="text-[15px] text-foreground"
          style={{ fontFamily: fonts.body }}
          numberOfLines={whole ? undefined : 3}
        >
          {note.session_note}
        </Text>
      </ScrollView>
    </Pressable>
  );
}
