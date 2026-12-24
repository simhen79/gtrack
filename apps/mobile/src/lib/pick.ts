import type { SplitData } from '@gtrack/types';

/**
 * The line under the SG Category pick, given the picked SG Categories' names and the split the
 * server worked out for them (none offline). Two picks share 2:1 towards the weaker, or 1:1 when
 * no Rounds rank them.
 */
export function pickHint(names: string[], split: SplitData['categories'] | undefined) {
  if (names.length === 0) {
    return 'Automatic: the two weakest SG Categories today’s Facilities allow.';
  }
  if (names.length === 1) {
    return `All the time after the warm-up on ${names[0]}.`;
  }
  if (split?.length !== 2) {
    return 'Split 2:1 towards the weaker, or 1:1 with no Rounds to rank them.';
  }
  const [first, second] = split.map((category) => category.minutes);
  return Math.max(first, second) < 1.5 * Math.min(first, second)
    ? 'Split 1:1: no Rounds to rank them yet.'
    : 'Split 2:1 towards the weaker.';
}
