import type { SessionNoteData } from '@gtrack/types';
import { BottomSheet } from 'heroui-native';
import { useState } from 'react';
import { Pressable, Text } from 'react-native';
import { SheetScrollView } from '@/components/sheet-scroll-view';
import { fonts } from '@/lib/theme';
import { longDate } from '@/lib/week';

/**
 * The golfer's most recent Session Note, read-only above Start, so the feel that worked goes
 * into the next Practice Session. Cut to three lines: a tap opens it whole in a sheet, which
 * scrolls a note of up to 2,000 characters without covering the plan for good.
 */
export function LastSessionNote({ note }: { note: SessionNoteData }) {
  const [open, setOpen] = useState(false);
  const heading = `Session Note · ${longDate(note.date)}`;

  return (
    <>
      <Pressable
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityHint="Shows the whole Session Note"
        className="gap-1 rounded-[18px] bg-surface p-4"
      >
        <Text className="text-[13px] text-muted" style={{ fontFamily: fonts.bold }}>
          {heading}
        </Text>
        <Text
          className="text-[15px] text-foreground"
          style={{ fontFamily: fonts.body }}
          numberOfLines={3}
        >
          {note.session_note}
        </Text>
      </Pressable>

      <BottomSheet isOpen={open} onOpenChange={setOpen}>
        <BottomSheet.Portal>
          <BottomSheet.Overlay />
          <BottomSheet.Content
            snapPoints={['60%']}
            enableOverDrag={false}
            enableDynamicSizing={false}
            contentContainerClassName="h-full"
            backgroundClassName="rounded-t-[24px] bg-overlay"
          >
            <SheetScrollView contentContainerClassName="gap-2 p-5 pb-10">
              <BottomSheet.Title
                className="text-[13px] text-muted"
                style={{ fontFamily: fonts.bold }}
              >
                {heading}
              </BottomSheet.Title>
              <Text className="text-[16px] text-foreground" style={{ fontFamily: fonts.body }}>
                {note.session_note}
              </Text>
            </SheetScrollView>
          </BottomSheet.Content>
        </BottomSheet.Portal>
      </BottomSheet>
    </>
  );
}
