export type AdminBaselineData = {
id: string,
name: string,
retired: boolean,
is_default: boolean,
rounds: number,
};
export type AdminUserData = {
id: string,
email: string,
roles: Role[],
last_signed_in_at: string | null,
disabled_at: string | null,
};
export type AuthData = {
user: SignedInUserData | null,
permissions: string[],
};
export type BagData = {
clubs: Club[],
saved: boolean,
options: ClubData[],
};
export type BaselineData = {
id: string,
name: string,
retired: boolean,
};
export type CatalogueData = {
games: GameVersionData[],
drills: DrillData[],
};
export type Club = 'driver' | '3_wood' | '4_wood' | '5_wood' | '7_wood' | '9_wood' | '2_hybrid' | '3_hybrid' | '4_hybrid' | '5_hybrid' | '6_hybrid' | '7_hybrid' | '2_iron' | '3_iron' | '4_iron' | '5_iron' | '6_iron' | '7_iron' | '8_iron' | '9_iron' | 'pitching_wedge' | 'gap_wedge' | 'sand_wedge' | 'lob_wedge';
export type ClubData = {
club: Club,
label: string,
group: 'woods' | 'hybrids' | 'irons' | 'wedges',
};
export type CourseData = {
id: string,
name: string,
area: string,
tees: CourseTeeData[],
};
export type CourseTeeData = {
id: string,
name: string,
holes: number,
par: number | null,
};
export type CurrentWeeklyPlanData = {
weekly_plan: WeeklyPlanData | null,
today: string,
latest_session_note: SessionNoteData | null,
};
export type CursorPaginatedDataCollection<TKey, TValue> = CursorPaginator<TKey, TValue>;
export type CursorPaginator<TKey, TValue> = {
data: TKey extends string ? Record<TKey, TValue> : TValue[],
links: {
url: string | null,
label: string,
active: boolean,
}[],
meta: {
path: string,
per_page: number,
next_cursor: string | null,
next_page_url: string | null,
prev_cursor: string | null,
prev_page_url: string | null,
},
};
export type CursorPaginatorInterface<TKey, TValue> = CursorPaginator<TKey, TValue>;
export type DistanceGroupData = {
id: string,
sg_category: SgCategory,
label: string,
};
export type DraftGenerationData = {
id: string,
status: GenerationStatus,
error: string | null,
};
export type DrillData = {
id: string,
name: string,
sg_category: SgCategory,
balls: number | null,
estimated_minutes: number | null,
seconds_per_ball: number | null,
setup: string,
source_concept: string | null,
source_url: string | null,
facility_ids: string[],
feature_ids: string[],
distance_group_ids: string[],
retired_at: string | null,
};
export type FacilityData = {
id: string,
key: string,
name: string,
features: FeatureData[],
};
export type FeatureData = {
id: string,
key: string,
name: string,
};
export type GameLevelData = {
level: number,
settings: Record<string, string>,
up: number | null,
down: number | null,
goal: number | null,
};
export type GameOrigin = 'llm' | 'hand_written' | 'first_load';
export type GameStatus = 'draft' | 'published' | 'retired';
export type GameVersionData = {
id: string,
game_id: string,
version: number,
status: GameStatus,
origin: GameOrigin,
name: string,
sg_category: SgCategory,
balls: number | null,
estimated_minutes: number | null,
seconds_per_ball: number | null,
rules: string,
scoring: string,
score_better: ScoreBetter,
score_entry: ScoreEntry,
goal: number | null,
source_concept: string | null,
source_url: string | null,
facility_ids: string[],
feature_ids: string[],
distance_group_ids: string[],
open: string[],
pad_values: number[],
levels: GameLevelData[],
variations: VariationData[],
published_at: string | null,
retired_at: string | null,
replaced_at: string | null,
};
export type GenerationData = {
id: string,
status: GenerationStatus,
practice_session_id: string | null,
practice_session: PracticeSessionData | null,
error: string | null,
};
export type GenerationStatus = 'pending' | 'running' | 'completed' | 'failed';
export type LengthAwarePaginator<TKey, TValue> = {
data: TKey extends string ? Record<TKey, TValue> : TValue[],
links: {
url: string | null,
label: string,
active: boolean,
}[],
meta: {
total: number,
current_page: number,
first_page_url: string,
from: number | null,
last_page: number,
last_page_url: string,
next_page_url: string | null,
path: string,
per_page: number,
prev_page_url: string | null,
to: number | null,
},
};
export type LengthAwarePaginatorInterface<TKey, TValue> = LengthAwarePaginator<TKey, TValue>;
export type LlmCallData = {
golfer: string,
purpose: LlmPurpose,
model: string,
uncached_input_tokens: number,
output_tokens: number,
cache_read_tokens: number,
cache_write_tokens: number,
cost: string,
month: string,
failed: boolean,
};
export type LlmPurpose = 'pick_games' | 'write_variations' | 'draft_game';
export type LlmUsageGolferData = {
id: string,
email: string,
cap: string,
month_cost: string,
month_calls: number,
month_uncached_input_tokens: number,
month_output_tokens: number,
month_cache_read_tokens: number,
month_cache_write_tokens: number,
};
export type LosingBandData = {
sg_category: SgCategory,
band: SgBandTrendData,
};
export type MeData = {
id: string,
email: string,
name: string | null,
permissions: string[],
};
export type MissDirection = 'left' | 'right' | 'long' | 'short';
export type OldSpellingData = {
spelling: string,
rounds: number,
golfers: number,
guess: RoundCourseData | null,
};
export type PaginatedDataCollection<TKey, TValue> = LengthAwarePaginator<TKey, TValue>;
export type PlanDayState = 'rest' | 'planned' | 'lapsed' | 'in_progress' | 'completed' | 'abandoned';
export type PlanOfferData = {
kind: PlanOfferKind,
dates: string[],
};
export type PlanOfferKind = 'plan' | 'rebuild';
export type PracticeGroundData = {
id: string,
name: string,
note: string | null,
facility_ids: string[],
feature_ids: string[],
archived_at: string | null,
};
export type PracticeGroundsData = {
practice_grounds: PracticeGroundData[],
archived: PracticeGroundData[],
facilities: FacilityData[],
};
export type PracticePageData = {
weekly_plan: WeeklyPlanData | null,
today: string,
practice_grounds: PracticeGroundData[],
facilities: FacilityData[],
};
export type PracticeSessionData = {
id: string,
status: PracticeSessionStatus,
date: string,
weekly_plan_id: string | null,
practice_ground_id: string,
practice_ground_name: string,
minutes: number,
ball_cap: number | null,
picked_sg_categories: SgCategory[] | null,
facility_ids: string[],
categories: SessionCategoryData[],
skips: SessionSkipData[],
focuses: SessionFocusData[],
items: SessionItemData[],
snapshot_revision: number,
ai_limit_reached: boolean,
session_note: string | null,
};
export type PracticeSessionStatus = 'planned' | 'in_progress' | 'completed' | 'abandoned';
export type RecentRoundData = {
id: string,
played_on: string,
course_name: string,
score: number,
holes: number,
sg_total: string,
};
export type Role = 'admin' | 'golfer';
export type RoundCourseData = {
id: string,
name: string,
area: string,
};
export type RoundFormData = {
id: string | null,
played_on: string,
course_name: string,
course: CourseData | null,
course_tee_id: string | null,
holes: number | null,
par: number | null,
score: number | null,
handicap_index: string | null,
course_handicap: number | null,
baseline_id: string | null,
sg_off_the_tee: string | null,
sg_approach: string | null,
sg_short_game: string | null,
sg_putting: string | null,
stats: RoundStatsData,
bands: Record<string, string>,
};
export type RoundStatsData = {
fairways_hit_percent: number | null,
fairways_missed_left_percent: number | null,
fairways_missed_right_percent: number | null,
penalties: number | null,
greens_in_regulation_percent: number | null,
approach_miss_long_percent: number | null,
approach_miss_short_percent: number | null,
approach_miss_left_percent: number | null,
approach_miss_right_percent: number | null,
up_and_downs_percent: number | null,
sand_saves_percent: number | null,
};
export type RoundSummaryData = {
id: string,
played_on: string,
course_name: string,
course: RoundCourseData | null,
tee: RoundTeeData | null,
tees: string | null,
holes: number,
score: number,
baseline: string,
sg_total: string,
sg_off_the_tee: string,
sg_approach: string,
sg_short_game: string,
sg_putting: string,
stats: RoundStatsData,
bands: Record<string, string>,
};
export type RoundTeeData = {
id: string,
name: string,
};
export type ScoreBetter = 'higher' | 'lower';
export type ScoreEntry = 'counter' | 'pad' | 'timer' | 'streak';
export type SessionCategoryData = {
sg_category: SgCategory,
minutes: number,
};
export type SessionFocusData = {
sg_category: SgCategory,
distance_group_id: string | null,
distance_group: string | null,
miss: MissDirection | null,
};
export type SessionItemChoiceData = {
id: string,
kind: SessionItemKind,
sg_category: SgCategory,
name: string,
minutes: number,
balls: number | null,
level: number | null,
starting_level: boolean,
};
export type SessionItemData = {
id: string,
position: number,
kind: SessionItemKind,
sg_category: SgCategory | null,
facility_id: string,
facility_name: string,
name: string,
minutes: number,
balls: number | null,
game_id: string | null,
game_version_id: string | null,
drill_id: string | null,
level: number | null,
starting_level: boolean,
up: number | null,
down: number | null,
goal: number | null,
score_better: ScoreBetter | null,
wording: string | null,
scoring: string | null,
focus: string | null,
score_entry: ScoreEntry | null,
pad_values: number[],
started_at: string | null,
score: number | null,
setbacks: number | null,
played_at: string | null,
};
export type SessionItemKind = 'warm_up' | 'drill' | 'game';
export type SessionNoteData = {
session_note: string,
date: string,
};
export type SessionSkipData = {
sg_category: SgCategory,
reason: string,
};
export type SgBandData = {
id: string,
sg_category: SgCategory,
label: string,
distance_group: string | null,
};
export type SgBandTrendData = {
id: string,
label: string,
value: string | null,
};
export type SgCategory = 'off_the_tee' | 'approach' | 'short_game' | 'putting';
export type SgTotalTrendData = {
values: string[],
recent: string | null,
};
export type SgTrendData = {
category: SgCategory,
values: string[],
recent: string | null,
last_20: string | null,
bands: SgBandTrendData[],
};
export type SignedInUserData = {
id: string,
email: string,
};
export type SplitData = {
categories: SessionCategoryData[],
skips: SessionSkipData[],
range_bay_minutes: number | null,
unavailable: SessionSkipData[],
};
export type StartingLevelData = {
from: string | null,
level: number,
};
export type ToastData = {
status: ToastStatus,
title: string,
description: string | null,
};
export type ToastStatus = 'success' | 'danger';
export type TrendRoundData = {
id: string,
played_on: string,
course_name: string,
holes: number,
score: number,
};
export type UnplannedSetupData = {
practice_ground_id: string | null,
minutes: number,
facility_ids: string[],
ball_cap: number | null,
sg_categories: SgCategory[],
in_progress_id: string | null,
};
export type VariationData = {
id: string,
wording: string,
miss_direction: string | null,
is_plain: boolean,
};
export type WeekShareData = {
sg_category: SgCategory,
target: number,
minutes: number,
picked: number,
};
export type WeekSplitData = {
visits: SessionCategoryData[][],
shares: WeekShareData[],
skips: SessionSkipData[],
unavailable: SessionSkipData[][],
};
export type WeeklyPlanData = {
id: string,
starts_on: string,
ends_on: string,
days: WeeklyPlanDayData[],
shares: WeekShareData[],
skips: SessionSkipData[],
};
export type WeeklyPlanDayData = {
date: string,
state: PlanDayState,
session: PracticeSessionData | null,
};
