# ConnectionChip

Always-visible connection status in the live Practice Session header, a full-round Chip.

| State | Outline | Mark | Words |
| --- | --- | --- | --- |
| Online | solid `success` | filled dot | Online |
| Offline | dashed `warning` | crossed signal | Offline · N scores saved |
| Signed out | dashed `warning` | crossed signal | Signed out · N scores saved |
| Uploading | solid foreground | up arrow | Uploading N of M |

- Outline style, icon and words all change, so it reads without colour.
- With no finished score waiting, Offline and Signed out drop the count: just "Offline".
- Signed out is the server refusing the phone's token. Its explanation offers Sign in again; scoring carries on meanwhile.
- It sits on its own row in the live header, right-aligned under End and the Session Item arrows, so its longest words fit a narrow phone.
- It never blocks scoring: nothing is lost offline. Tapping it explains what is queued.
- On web the read-only "Session in progress" page shows the same chip.
