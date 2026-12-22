<?php

namespace App\Practice;

use App\Auth\CurrentGolfer;
use App\Enums\PracticeSessionStatus;
use App\Models\PracticeSession;
use App\Models\Setting;
use App\Models\User;
use App\Models\WeeklyPlan;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\DB;
use Illuminate\Validation\ValidationException;

/**
 * Makes a Weekly Plan for the next 7 days from its planned visits, and rebuilds one after a new
 * Round. Each visit's Games and their order are fixed here; their Levels are set at start.
 * A rebuild replaces only the unplayed sessions' Session Items: played and lapsed ones stay.
 */
class Planner
{
    public function __construct(private Generator $generator) {}

    /**
     * @param  list<Visit>  $visits  in date order
     *
     * @throws ValidationException keyed `weekly_plan` when it would overlap the golfer's plan
     */
    public function create(array $visits): WeeklyPlan
    {
        $today = Setting::today();
        $split = self::split($visits);

        return DB::transaction(function () use ($visits, $split, $today) {
            // One plan at a time per golfer: a second request waits here, then sees the first plan.
            User::whereKey(app(CurrentGolfer::class)->id())->lockForUpdate()->first();
            $current = WeeklyPlan::overlapping($today, self::lastDay($today))->first();
            if ($current !== null) {
                throw ValidationException::withMessages(['weekly_plan' => 'You already have a Weekly Plan until '.$current->ends_on->format('l j F').'. Rebuild its unplayed sessions instead.']);
            }

            $plan = WeeklyPlan::create(['starts_on' => $today, 'ends_on' => self::lastDay($today), 'targets' => self::targets($split)]);
            $this->fill($plan, $visits, array_map(fn () => new PracticeSession, $visits), $split);

            return $plan;
        });
    }

    /**
     * Replaces the Session Items of the plan's unplayed sessions from the latest Rounds, as a week of just those visits.
     *
     * @return list<string> the dates rebuilt
     */
    public function rebuild(WeeklyPlan $plan): array
    {
        $sessions = self::unplayed($plan);
        if ($sessions->isEmpty()) {
            return [];
        }
        $visits = $sessions->map(fn (PracticeSession $session) => Visit::ofSession($session))->all();
        $split = self::split($visits);
        DB::transaction(function () use ($plan, $visits, $sessions, $split) {
            // The sessions it keeps count towards the week as they were planned.
            $kept = $plan->sessions()->with('categories')->whereNotIn('id', $sessions->modelKeys())->whereNull('picked_sg_categories')->get()
                ->flatMap->categories->groupBy(fn ($category) => $category->sg_category->value)->map->sum('minutes');
            $targets = collect(self::targets($split))->mapWithKeys(fn (int $minutes, string $category) => [$category => $minutes + ($kept[$category] ?? 0)]);
            $plan->update(['targets' => $kept->mapWithKeys(fn (int $minutes, string $category) => [$category => $minutes])->merge($targets)->all()]);
            $this->fill($plan, $visits, $sessions->all(), $split);
        });

        return $sessions->map(fn (PracticeSession $session) => $session->date->toDateString())->all();
    }

    /**
     * The plan's sessions a rebuild would replace: still planned, today or later.
     *
     * @return Collection<int, PracticeSession>
     */
    public static function unplayed(WeeklyPlan $plan): Collection
    {
        return $plan->sessions()->with('practiceGround', 'facilities')
            ->where('status', PracticeSessionStatus::Planned)
            ->where('date', '>=', Setting::today())
            ->get();
    }

    /** @param  list<Visit>  $visits */
    public static function split(array $visits): WeekSplit
    {
        return WeekSplit::for(array_map(fn (Visit $visit) => ['setup' => $visit->setup, 'picked' => $visit->picked], $visits), Ranking::current());
    }

    /** @return array<string, int> each SG Category's week target, weakest first */
    private static function targets(WeekSplit $split): array
    {
        return collect($split->shares)->mapWithKeys(fn (array $share) => [$share['category']->value => $share['target']])->all();
    }

    public static function lastDay(string $firstDay): string
    {
        return Carbon::parse($firstDay)->addDays(WeeklyPlan::DAYS - 1)->toDateString();
    }

    /**
     * @param  list<Visit>  $visits
     * @param  list<PracticeSession>  $sessions  one for each visit, new or to rebuild
     */
    private function fill(WeeklyPlan $plan, array $visits, array $sessions, WeekSplit $split): void
    {
        $focus = Focus::current();
        $rotation = Rotation::current();
        // In date order, so each visit avoids the Games of the one before it.
        foreach (collect($visits)->sortBy(fn (Visit $visit) => $visit->date) as $index => $visit) {
            $session = $this->generator->build($sessions[$index], $visit->setup, $split->visits[$index], Eligible::for($visit->setup), $focus, $rotation, [
                'weekly_plan_id' => $plan->id,
                'date' => $visit->date,
                'picked_sg_categories' => $visit->picked === null ? null : collect($visit->picked),
            ]);
            $rotation = $rotation->after($session->items()->get()->map(fn ($item) => $item->game_id ?? $item->drill_id)->filter()->values()->all(), $visit->date);
        }
    }
}
