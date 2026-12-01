// PROTOTYPE (#29) — throwaway. Rules, scoring, Levels and Drill setup copied from
// api/database/catalogue/v1.yaml for the Session Items the stub can pick.

export type Detail =
  | {
      rules: string;
      scoring: string;
      better: 'higher' | 'lower';
      levels: { settings: Record<string, number | string>; up: number; down: number }[];
    }
  | { setup: string };

export const DETAILS: Record<string, Detail> = {
  'Flag Zone 100-150': {
    rules:
      'Pick a flag between 100 and 150 m away and hit 10 balls at it. A ball is a hit when it first lands within {zone} m of the flag.',
    scoring: '1 point per hit. Judge where the ball first lands, not where it stops.',
    better: 'higher',
    levels: [
      {
        settings: {
          zone: 20,
        },
        up: 5,
        down: 3,
      },
      {
        settings: {
          zone: 16,
        },
        up: 5,
        down: 3,
      },
      {
        settings: {
          zone: 12,
        },
        up: 5,
        down: 3,
      },
      {
        settings: {
          zone: 9,
        },
        up: 5,
        down: 3,
      },
      {
        settings: {
          zone: 7,
        },
        up: 5,
        down: 3,
      },
    ],
  },
  'Flag Zone 150+': {
    rules:
      'Pick a flag 150 m or more away and hit 10 balls at it. A ball is a hit when it first lands within {zone} m of the flag.',
    scoring: '1 point per hit. Judge where the ball first lands, not where it stops.',
    better: 'higher',
    levels: [
      {
        settings: {
          zone: 25,
        },
        up: 5,
        down: 3,
      },
      {
        settings: {
          zone: 20,
        },
        up: 5,
        down: 3,
      },
      {
        settings: {
          zone: 16,
        },
        up: 5,
        down: 3,
      },
      {
        settings: {
          zone: 12,
        },
        up: 5,
        down: 3,
      },
      {
        settings: {
          zone: 9,
        },
        up: 5,
        down: 3,
      },
    ],
  },
  'Club Change 18': {
    rules:
      'Hit 18 balls, changing club every ball, from your longest iron or hybrid down to your sand wedge and back up. For each ball pick a target that suits the club: a flag, a sign or a patch of the range. A ball is a hit when it first lands within {zone} m of its target.',
    scoring: '1 point per hit.',
    better: 'higher',
    levels: [
      {
        settings: {
          zone: 20,
        },
        up: 9,
        down: 6,
      },
      {
        settings: {
          zone: 16,
        },
        up: 9,
        down: 6,
      },
      {
        settings: {
          zone: 12,
        },
        up: 9,
        down: 6,
      },
      {
        settings: {
          zone: 9,
        },
        up: 9,
        down: 6,
      },
      {
        settings: {
          zone: 7,
        },
        up: 9,
        down: 6,
      },
    ],
  },
  'Flag Knockout': {
    rules:
      'Number up to five flags from nearest to farthest. Play at flag 1; when a ball first lands within {zone} m of it, move on to the next flag. A miss sends you back to flag 1. Stop after 12 balls, or when you clear the farthest flag.',
    scoring: 'The number of the farthest flag you cleared. 0 if you never clear flag 1.',
    better: 'higher',
    levels: [
      {
        settings: {
          zone: 20,
        },
        up: 3,
        down: 1,
      },
      {
        settings: {
          zone: 16,
        },
        up: 3,
        down: 1,
      },
      {
        settings: {
          zone: 12,
        },
        up: 3,
        down: 1,
      },
      {
        settings: {
          zone: 9,
        },
        up: 3,
        down: 1,
      },
      {
        settings: {
          zone: 7,
        },
        up: 3,
        down: 1,
      },
    ],
  },
  'Call the Side': {
    rules:
      "Pick a flag at a distance you'd hit an approach from. Before each ball, call left or right of the flag. A ball is a hit when it first lands within {zone} m of the flag, on the side you called.",
    scoring: '1 point per hit. Judge where the ball first lands, not where it stops.',
    better: 'higher',
    levels: [
      {
        settings: {
          zone: 20,
        },
        up: 4,
        down: 1,
      },
      {
        settings: {
          zone: 16,
        },
        up: 4,
        down: 1,
      },
      {
        settings: {
          zone: 12,
        },
        up: 4,
        down: 1,
      },
      {
        settings: {
          zone: 9,
        },
        up: 4,
        down: 1,
      },
      {
        settings: {
          zone: 7,
        },
        up: 4,
        down: 1,
      },
    ],
  },
  'Landmark Line': {
    rules:
      "Pick any landmark you can see beyond the range, such as a flag, a sign, a tree or a post, at a distance you'd hit an approach from. Hit eight balls at it. A ball is a hit when it first lands within {zone} m of the line from you to the landmark, on either side.",
    scoring: '1 point per hit. Judge where the ball first lands, not where it stops.',
    better: 'higher',
    levels: [
      {
        settings: {
          zone: 10,
        },
        up: 4,
        down: 2,
      },
      {
        settings: {
          zone: 8,
        },
        up: 4,
        down: 2,
      },
      {
        settings: {
          zone: 6,
        },
        up: 4,
        down: 2,
      },
      {
        settings: {
          zone: 5,
        },
        up: 4,
        down: 2,
      },
      {
        settings: {
          zone: 4,
        },
        up: 4,
        down: 2,
      },
    ],
  },
  'Fairway Count': {
    rules:
      "Pick two marks on the range about {width} m apart, such as flags, signs or a change in the grass, as the edges of a fairway. Hit 10 tee shots with the club you'd use off the tee.",
    scoring: '1 point per ball that finishes between the edges.',
    better: 'higher',
    levels: [
      {
        settings: {
          width: 45,
        },
        up: 6,
        down: 4,
      },
      {
        settings: {
          width: 38,
        },
        up: 6,
        down: 4,
      },
      {
        settings: {
          width: 32,
        },
        up: 6,
        down: 4,
      },
      {
        settings: {
          width: 27,
        },
        up: 6,
        down: 4,
      },
      {
        settings: {
          width: 22,
        },
        up: 6,
        down: 4,
      },
    ],
  },
  'Five-Ball Fairway': {
    rules:
      'Picture a hole between two range signs, straight or bending, with a fairway {width} m wide. Hit five tee shots, each with your full routine, as if each were the first tee.',
    scoring: '1 point per ball that finishes in the fairway.',
    better: 'higher',
    levels: [
      {
        settings: {
          width: 45,
        },
        up: 3,
        down: 1,
      },
      {
        settings: {
          width: 38,
        },
        up: 3,
        down: 1,
      },
      {
        settings: {
          width: 32,
        },
        up: 3,
        down: 1,
      },
      {
        settings: {
          width: 27,
        },
        up: 3,
        down: 1,
      },
      {
        settings: {
          width: 22,
        },
        up: 3,
        down: 1,
      },
    ],
  },
  'Danger Side': {
    rules:
      "Pick two marks on the range about {width} m apart as the edges of a fairway, and choose one side as the danger side, as if out of bounds ran down it. Hit 10 tee shots with the club you'd use off the tee.",
    scoring:
      'A ball in the fairway scores 1. A miss on the safe side scores 0. A miss on the danger side scores -2.',
    better: 'higher',
    levels: [
      {
        settings: {
          width: 45,
        },
        up: 4,
        down: 0,
      },
      {
        settings: {
          width: 38,
        },
        up: 4,
        down: 0,
      },
      {
        settings: {
          width: 32,
        },
        up: 4,
        down: 0,
      },
      {
        settings: {
          width: 27,
        },
        up: 4,
        down: 0,
      },
      {
        settings: {
          width: 22,
        },
        up: 4,
        down: 0,
      },
    ],
  },
  'Nine-Spot Up-and-Down': {
    rules:
      'Choose nine spots around the green, {hard} of them hard: a bad lie, a short side or a shot over a slope. From each, play one ball and hole out. One attempt per spot, no practice shots.',
    scoring: 'Your total strokes for the nine spots. Par is 18.',
    better: 'lower',
    levels: [
      {
        settings: {
          hard: 1,
        },
        up: 22,
        down: 24,
      },
      {
        settings: {
          hard: 2,
        },
        up: 22,
        down: 24,
      },
      {
        settings: {
          hard: 3,
        },
        up: 22,
        down: 24,
      },
      {
        settings: {
          hard: 4,
        },
        up: 22,
        down: 24,
      },
      {
        settings: {
          hard: 5,
        },
        up: 22,
        down: 24,
      },
    ],
  },
  'Up-and-Down Ten': {
    rules:
      'Place 10 balls in different spots off the green, each at least {distance} m from the hole. Play each and hole out.',
    scoring: '1 point per ball holed in two strokes or fewer.',
    better: 'higher',
    levels: [
      {
        settings: {
          distance: 4,
        },
        up: 5,
        down: 3,
      },
      {
        settings: {
          distance: 6,
        },
        up: 5,
        down: 3,
      },
      {
        settings: {
          distance: 8,
        },
        up: 5,
        down: 3,
      },
      {
        settings: {
          distance: 10,
        },
        up: 5,
        down: 3,
      },
      {
        settings: {
          distance: 12,
        },
        up: 5,
        down: 3,
      },
    ],
  },
  'Tee Rings': {
    rules:
      'Push a tee into the green, or into a flat patch of grass, as the target. Mark three rings round it with more tees: {inner} m, {middle} m and {outer} m from it. Chip 12 balls from different spots.',
    scoring:
      'Each ball scores 3 inside the inner ring, 2 inside the middle ring, 1 inside the outer ring, and 0 outside.',
    better: 'higher',
    levels: [
      {
        settings: {
          inner: 1.5,
          middle: 3,
          outer: 4.5,
        },
        up: 20,
        down: 16,
      },
      {
        settings: {
          inner: 1.2,
          middle: 2.4,
          outer: 3.6,
        },
        up: 20,
        down: 16,
      },
      {
        settings: {
          inner: 1,
          middle: 2,
          outer: 3,
        },
        up: 20,
        down: 16,
      },
      {
        settings: {
          inner: 0.8,
          middle: 1.6,
          outer: 2.4,
        },
        up: 20,
        down: 16,
      },
      {
        settings: {
          inner: 0.6,
          middle: 1.2,
          outer: 1.8,
        },
        up: 20,
        down: 16,
      },
    ],
  },
  'Five-Chip Circles': {
    rules:
      "Mark two circles round a hole with tees, {inner} m and {outer} m from it. Chip five balls from about 14 m. Don't putt out.",
    scoring:
      'Each ball scores 3 if holed, 2 inside the inner circle, 1 inside the outer circle, and 0 outside.',
    better: 'higher',
    levels: [
      {
        settings: {
          inner: 2,
          outer: 4,
        },
        up: 7,
        down: 5,
      },
      {
        settings: {
          inner: 1.6,
          outer: 3.2,
        },
        up: 7,
        down: 5,
      },
      {
        settings: {
          inner: 1.2,
          outer: 2.4,
        },
        up: 7,
        down: 5,
      },
      {
        settings: {
          inner: 1,
          outer: 2,
        },
        up: 7,
        down: 5,
      },
      {
        settings: {
          inner: 0.8,
          outer: 1.6,
        },
        up: 7,
        down: 5,
      },
    ],
  },
  'Bunker Rings': {
    rules:
      'Pick a target on the green or the grass beyond the bunker, 8 to 15 m away, and picture two rings round it: {inner} m and {outer} m. Splash eight balls out of the sand at it.',
    scoring:
      'Each ball scores 2 inside the inner ring, 1 inside the outer ring, and 0 outside or still in the bunker.',
    better: 'higher',
    levels: [
      {
        settings: {
          inner: 3.5,
          outer: 7,
        },
        up: 9,
        down: 6,
      },
      {
        settings: {
          inner: 3,
          outer: 6,
        },
        up: 9,
        down: 6,
      },
      {
        settings: {
          inner: 2.5,
          outer: 5,
        },
        up: 9,
        down: 6,
      },
      {
        settings: {
          inner: 2,
          outer: 4,
        },
        up: 9,
        down: 6,
      },
      {
        settings: {
          inner: 1.5,
          outer: 3,
        },
        up: 9,
        down: 6,
      },
    ],
  },
  'Short Clock': {
    rules:
      "Put balls round a hole like the numbers on a clock, each {distance} m from it. Putt them in turn round the clock until you've hit 18 putts.",
    scoring: 'Your longest run of putts holed in a row.',
    better: 'higher',
    levels: [
      {
        settings: {
          distance: 0.6,
        },
        up: 13,
        down: 9,
      },
      {
        settings: {
          distance: 0.7,
        },
        up: 13,
        down: 9,
      },
      {
        settings: {
          distance: 0.8,
        },
        up: 13,
        down: 9,
      },
      {
        settings: {
          distance: 0.9,
        },
        up: 13,
        down: 9,
      },
      {
        settings: {
          distance: 1,
        },
        up: 13,
        down: 9,
      },
    ],
  },
  'Seven Stations': {
    rules:
      'Push seven tees into the green in a circle round a hole, each {distance} m from it. Hit one putt from each tee.',
    scoring: '1 point per putt holed.',
    better: 'higher',
    levels: [
      {
        settings: {
          distance: 1.2,
        },
        up: 4,
        down: 2,
      },
      {
        settings: {
          distance: 1.6,
        },
        up: 4,
        down: 2,
      },
      {
        settings: {
          distance: 2,
        },
        up: 4,
        down: 2,
      },
      {
        settings: {
          distance: 2.4,
        },
        up: 4,
        down: 2,
      },
      {
        settings: {
          distance: 2.8,
        },
        up: 4,
        down: 2,
      },
    ],
  },
  'Spiral Stations': {
    rules:
      'Push five tees into the green in a spiral round a hole: the first {start} m from it, and each next one 0.5 m farther and a little further round. Putt from each in turn, three times round: 15 putts.',
    scoring: '1 point per putt holed.',
    better: 'higher',
    levels: [
      {
        settings: {
          start: 1,
        },
        up: 8,
        down: 6,
      },
      {
        settings: {
          start: 1.25,
        },
        up: 8,
        down: 6,
      },
      {
        settings: {
          start: 1.5,
        },
        up: 8,
        down: 6,
      },
      {
        settings: {
          start: 1.75,
        },
        up: 8,
        down: 6,
      },
      {
        settings: {
          start: 2,
        },
        up: 8,
        down: 6,
      },
    ],
  },
  'Pars or Better': {
    rules: 'Play 10 holes, one ball each, from {distance} m: putt for birdie, then hole out.',
    scoring: 'Your total strokes for the 10 holes. Par is 20.',
    better: 'lower',
    levels: [
      {
        settings: {
          distance: 3,
        },
        up: 18,
        down: 20,
      },
      {
        settings: {
          distance: 3.5,
        },
        up: 18,
        down: 20,
      },
      {
        settings: {
          distance: 4,
        },
        up: 18,
        down: 20,
      },
      {
        settings: {
          distance: 4.5,
        },
        up: 18,
        down: 20,
      },
      {
        settings: {
          distance: 5,
        },
        up: 18,
        down: 20,
      },
    ],
  },
  'Three-Tee Line': {
    setup:
      'Tee the ball as normal, then push two more tees into the ground just ahead of it on the target line. Swing the driver through all three, so the club travels level through the strike rather than up.',
  },
  'Short Middle Long': {
    setup:
      'Pick a flag and hit your usual club at it. Then hit the next longer club at a spot 10 m beyond it, and the next shorter club at a spot 10 m short, on the same line. Go round three times.',
  },
  'Wedge Calibration': {
    setup:
      "With one wedge, hit three balls with a half swing, three with a three-quarter swing and four with a full swing. Note where each group lands against the range signs, so you know the wedge's three numbers.",
  },
  'Alignment-Stick Y': {
    setup:
      'Hold an alignment stick against the grip so it runs up past your lead side, making a Y with the shaft. Make small chipping swings without the stick touching your body, then hit balls with it, then hit balls without it.',
  },
  'Line in the Sand': {
    setup:
      'Draw a line in the sand across your stance. Make swings that enter the sand on the line, then put a ball just ahead of the line and splash it out the same way.',
  },
  Gate: {
    setup:
      'Push a tee into the green either side of the putter head, with just room for it to pass. Putt from 1 to 3 m without touching either tee.',
  },
  'Distance Ladder': {
    setup:
      'Put balls 5, 6, 7 and 8 m from a hole on one line. Putt each so it stops in the 30 cm past the hole. Go up the ladder twice.',
  },
};
