import { BottomSheetScrollView } from '@gorhom/bottom-sheet';
import { withUniwind } from 'uniwind';

/**
 * Scrolls inside a BottomSheet: a plain ScrollView lets the sheet take the drag, so it moves
 * instead of scrolling. Wrapped because Uniwind only adds `className` to React Native's own components.
 */
export const SheetScrollView = withUniwind(BottomSheetScrollView);
