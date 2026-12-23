import { pickHint } from '../pick';

it('says Automatic takes the two weakest when nothing is picked', () => {
  expect(pickHint([], undefined)).toBe(
    'Automatic: the two weakest SG Categories today’s Facilities allow.',
  );
});

it('gives one picked SG Category all the time after the warm-up', () => {
  expect(pickHint(['Putting'], undefined)).toBe('All the time after the warm-up on Putting.');
});

it('splits two picks 2:1 when the Rounds rank them', () => {
  const split = [
    { sg_category: 'short_game' as const, minutes: 37 },
    { sg_category: 'putting' as const, minutes: 18 },
  ];
  expect(pickHint(['Short Game', 'Putting'], split)).toBe('Split 2:1 towards the weaker.');
});

it('splits two picks 1:1 when there are no Rounds to rank them', () => {
  const split = [
    { sg_category: 'short_game' as const, minutes: 20 },
    { sg_category: 'putting' as const, minutes: 20 },
  ];
  expect(pickHint(['Short Game', 'Putting'], split)).toBe('Split 1:1: no Rounds to rank them yet.');
});
