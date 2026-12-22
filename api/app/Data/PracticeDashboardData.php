<?php

namespace App\Data;

use App\Enums\PracticeSessionStatus;
use App\Enums\SessionItemKind;
use App\Enums\SgCategory;
use App\Models\PracticeSession;
use App\Models\SessionItem;
use App\Models\Setting;
use Illuminate\Support\Carbon;
use Illuminate\Support\Collection;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/**
 * The strip over the golfer's past Practice Sessions: how often and how long they practise, on
 * which SG Categories, and which Games' Levels have moved. From all their sessions, not a page.
 */
#[TypeScript]
class PracticeDashboardData extends Data
{
    /**
     * @param  list<int>  $weeks  Practice Sessions in each of the last 8 weeks, oldest first, the last being the 7 days to today
     * @param  array<string, int>  $minutes  minutes of Drills and Games opened in the last 30 days, by SG Category
     * @param  list<LevelMoveData>  $level_moves  biggest move first
     */
    public function __construct(
        public int $sessions_30_days,
        public array $weeks,
        public array $minutes,
        /** How many Games are at a higher Level than when first played. */
        public int $games_up,
        public array $level_moves,
    ) {}

    public static function forGolfer(): self
    {
        $today = Carbon::parse(now(Setting::value('timezone'))->toDateString());
        $sessions = PracticeSession::with('items.gameVersion')->whereNot('status', PracticeSessionStatus::Planned)->orderBy('date')->oldest()->get();
        $age = fn (PracticeSession $session) => (int) $session->date->diffInDays($today);
        $recent = $sessions->filter(fn (PracticeSession $session) => $age($session) < 30);

        $weeks = array_fill(0, 8, 0);
        foreach ($sessions as $session) {
            $week = intdiv($age($session), 7);
            if ($week < 8) {
                $weeks[7 - $week]++;
            }
        }

        $opened = $recent->flatMap(fn (PracticeSession $session) => $session->items)
            ->filter(fn (SessionItem $item) => $item->sg_category !== null && $item->started_at !== null);
        $minutes = collect(SgCategory::cases())->mapWithKeys(fn (SgCategory $category) => [
            $category->value => $opened->where('sg_category', $category)->sum('minutes'),
        ])->all();

        $moves = self::levelMoves($sessions);

        return new self(
            $recent->count(),
            $weeks,
            $minutes,
            $moves->filter(fn (LevelMoveData $move) => $move->to > $move->from)->count(),
            $moves->all(),
        );
    }

    /**
     * Each Game version's first and latest Level, from the Level each Session Item was played at.
     * A new version starts its own Level, so moves never span versions.
     *
     * @param  Collection<int, PracticeSession>  $sessions  oldest first
     * @return Collection<int, LevelMoveData>
     */
    private static function levelMoves(Collection $sessions): Collection
    {
        return $sessions->flatMap(fn (PracticeSession $session) => $session->items)
            ->filter(fn (SessionItem $item) => $item->kind === SessionItemKind::Game && $item->level !== null && $item->started_at !== null)
            ->groupBy('game_version_id')
            ->map(fn (Collection $items) => new LevelMoveData($items->last()->gameVersion->name, $items->first()->level, $items->last()->level))
            ->filter(fn (LevelMoveData $move) => $move->from !== $move->to)
            ->sortByDesc(fn (LevelMoveData $move) => abs($move->to - $move->from))
            ->values();
    }
}
