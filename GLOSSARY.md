# Golf Practice

A personal record of on-course performance that turns strokes gained into targeted practice at the range.

## Language

### On the course

**Round**:
A single played round of golf, recorded with its date, course details, score, Handicap Index, Course Handicap and Strokes Gained per SG Category.
_Avoid_: Game (reserved for practice), scorecard

**Course**:
A golf course on the shared list that admins maintain, with its town or area and its Tees; every Round is played on one.
_Avoid_: Club, golf club (a club is what you hit with, and a venue can have several Courses), venue

**Tee**:
One set of tees on a Course, with its holes and par; picking it on a Round fills in the Round's holes and par.
_Avoid_: Tee box, teebox, tee set

**Handicap Index**:
The golfer's portable measure of playing ability on the day of a Round, independent of any course.
_Avoid_: Handicap (on its own), Proficiency, Skill

**Course Handicap**:
The number of strokes the golfer receives on the course and tees of a particular Round.
_Avoid_: Handicap (on its own), playing handicap

**Strokes Gained**:
A number expressing how many strokes better or worse a golfer performed against a baseline, entered as an already-calculated value.
_Avoid_: SG score, rating

**SG Category**:
One of the four parts of the game that Strokes Gained is split into: Off the Tee, Approach, Short Game (shots played around the green, not including putts), Putting.
_Avoid_: Area, skill area, Around the Green

**Baseline**:
The standard of golfer that Strokes Gained is measured against, such as Tour, scratch or a handicap level.
_Avoid_: Benchmark, par

**Greens in Regulation**:
The percentage of a Round's holes where the ball was on the green in two strokes fewer than par or better, recorded as an optional advanced Approach stat.
_Avoid_: GIR (in UI copy), green %, greens hit

**Bag**:
The clubs a golfer carries, ticked from a standard list ordered by loft, with no putter; Games played through several clubs pick from it. "Club" on its own means a golf club you hit with, never a venue.
_Avoid_: Club set, clubs (for the whole Bag)

### In practice

**Practice Session**:
An ordered plan of Drills and Games for one visit, fitted to the golfer's available balls or time and Facilities.
_Avoid_: Workout, plan, routine

**Weekly Plan**:
The set of Practice Sessions for a week, generated from recent Rounds and the time the golfer has available that week.
_Avoid_: Schedule, program

**Unplanned Session**:
A Practice Session generated on the spot, outside any Weekly Plan.
_Avoid_: Ad-hoc session, quick session

**Session Item**:
One entry in a Practice Session's order: a warm-up, a Drill or a Game.
_Avoid_: Block, step

**Session Note**:
What the golfer writes after a Practice Session, finished or ended early, about what worked and the feels that worked. One per Practice Session, private to the golfer.
_Avoid_: Comment, journal, reflection

**Generation**:
One run that chooses the Drills and Games for a Weekly Plan or an Unplanned Session, or that has the LLM write a Draft for an admin.
_Avoid_: Build

**Drill**:
Repetitive practice aimed at technique or feel, with no score.
_Avoid_: Exercise

**Game**:
A defined practice challenge with rules and a numeric score that can be compared over time.
_Avoid_: Challenge, test, Round

**Streak**:
Hits in a row without a Miss, in one Game. A Streak Game is scored by its best Streak. The two scores in a row that move a Level aren't a Streak.
_Avoid_: Run, chain, ladder

**Variation**:
A version of a Game that changes only its setup details or scenario, leaving its rules, scoring and difficulty unchanged.
_Avoid_: Remix, new Game

**Catalogue**:
The approved set of Games and Drills that Practice Sessions are built from.
_Avoid_: Library, template list

**Draft**:
A proposed Game that has not yet been approved into the Catalogue.
_Avoid_: Template, candidate

**Facility**:
A type of practice area that a Drill or Game needs: range bay, chipping area, putting green or practice bunker.
_Avoid_: Venue, location

**Practice Ground**:
A named place where the golfer practises, defined by which Facilities it has and the features of each.
_Avoid_: Venue, club, range

### Measuring the golfer

**Skill**:
How the golfer performs on the course in an SG Category, derived from Rounds. It determines what to practise.
_Avoid_: Ability, level

**Focus**:
The part of an SG Category the golfer should work on, worked out from their advanced Round stats. It can be a distance, a miss direction, both or neither, and it only nudges which Drills and Games are chosen and how Variations are worded.
_Avoid_: Weakness, target

**Proficiency**:
How well the golfer performs at a specific Game that has Levels, derived only from that Game's scores and expressed as a Level. It determines how hard the Game should be.
_Avoid_: Skill, handicap, rating

**Level**:
A numbered step of difficulty for a Game, each defined by that Game's own difficulty settings and target scores.
_Avoid_: Tier, grade, difficulty score
