# LiveScore

The live Practice Session screen: one Session Item at a time on the Range theme, built for sun, gloves and glances.

- Range theme only: black ground, white text, `accent` lime for the one forward action, `highlight` orange for the current progress segment.
- Header: End (ghost, 12px corners), ‹ item count ›, ConnectionChip; a progress bar with a segment per Session Item. Tap a segment or ‹ › to move between Session Items; a Game left part-way keeps its state and says so on coming back.
- Item: SG Category badge, "Game · Level 3 · Range bay", Rules button, the Game name at 34px.
- Score: `live-score` (156px) or `live-clock` (112px), tabular. The counter's tap-anywhere area is a `surface` button 20px corners filling the free space.
- Under the score, a pip per ball (a hit filled, a Miss crossed, a pad value written in) with "Ball N of M". Return Putt 18 has a pip per hole, with a dot under each hole the golfer went back from.
- Controls at least 64px tall with 14–16px corners: Undo / Miss (Done once every ball is in), the pad (its keys + Undo), or Cleared / Back one hole. Undo and Back one hole are always one tap away.
- Rules and the end confirmation are Dialogs; connection status is a Chip.
- Built from heroui-native Button and PressableFeedback; the layout itself is custom.
