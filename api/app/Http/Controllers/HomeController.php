<?php

namespace App\Http\Controllers;

use App\Data\LosingBandData;
use App\Data\PracticeSessionData;
use App\Data\RecentRoundData;
use App\Data\SgTotalTrendData;
use App\Data\SgTrendData;
use App\Data\TrendRoundData;
use App\Data\WeeklyPlanData;
use App\Enums\PracticeSessionStatus;
use App\Enums\SgCategory;
use App\Models\Baseline;
use App\Models\PracticeSession;
use App\Models\Round;
use App\Models\Setting;
use App\Models\SgBand;
use App\Models\WeeklyPlan;
use Inertia\Inertia;
use Inertia\Response;

/** Home: where the golfer stands, what to practise next, and why. */
class HomeController extends Controller
{
    /** Home's SG cards show the last 5 Rounds, as Trends does by default. */
    private const WINDOW = 5;

    /** How many Rounds recent Rounds lists, on any Baseline. */
    private const RECENT_ROUNDS = 5;

    /** How many distance bands "where you lose strokes" shows at most. */
    private const LOSING_BANDS = 5;

    public function index(): Response
    {
        // The Baseline Trends opens on.
        $baseline = Baseline::find(Setting::sole()->default_baseline_id) ?? Baseline::orderBy('name')->first();
        $rounds = Round::with('sgBands', 'course')->where('baseline_id', $baseline?->id)->oldest('played_on')->oldest()->get();
        $bands = SgBand::inOrder()->get();
        $plan = WeeklyPlan::current();

        $categories = array_map(fn (SgCategory $category) => SgTrendData::fromRounds($category, $rounds, $bands, self::WINDOW), SgCategory::cases());

        return Inertia::render('home', [
            'baseline' => $baseline?->name,
            'trend_rounds' => $rounds->slice(-self::WINDOW)->values()->map(TrendRoundData::fromRound(...)),
            'categories' => $categories,
            'total' => SgTotalTrendData::fromRounds($rounds, self::WINDOW),
            'weekly_plan' => $plan ? WeeklyPlanData::fromPlan($plan) : null,
            'today' => Setting::today(),
            'recent_rounds' => Round::with('course')->latest('played_on')->latest()->limit(self::RECENT_ROUNDS)->get()->map(RecentRoundData::fromRound(...)),
            'losing_bands' => LosingBandData::worst($categories, self::LOSING_BANDS),
            'next_session' => ($next = self::nextSession($plan)) ? PracticeSessionData::fromSession($next) : null,
        ]);
    }

    /** The Practice Session In Progress, or else the Weekly Plan's earliest Planned one from today on: a lapsed day is skipped. */
    private static function nextSession(?WeeklyPlan $plan): ?PracticeSession
    {
        return PracticeSession::where('status', PracticeSessionStatus::InProgress)->first()
            ?? $plan?->sessions()->where('status', PracticeSessionStatus::Planned)->where('date', '>=', Setting::today())->first();
    }
}
