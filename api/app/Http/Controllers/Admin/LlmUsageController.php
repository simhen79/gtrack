<?php

namespace App\Http\Controllers\Admin;

use App\Data\LlmCallData;
use App\Data\LlmUsageGolferData;
use App\Http\Controllers\Controller;
use App\Llm\Usage;
use App\Models\LlmCall;
use App\Models\Scopes\GolferScope;
use App\Models\Setting;
use App\Models\User;
use Illuminate\Http\RedirectResponse;
use Illuminate\Http\Request;
use Inertia\Inertia;
use Inertia\Response;

/**
 * LLM usage and cost across golfers, and each golfer's monthly cap. Usage reporting is the one
 * place the golfer scope is lifted, and only behind `usage.read_all`.
 */
class LlmUsageController extends Controller
{
    /** How many of the latest calls the page lists. */
    public const LATEST_CALLS = 50;

    public function index(): Response
    {
        $settings = Setting::withoutGlobalScope(GolferScope::class)->get()->keyBy('user_id');
        $users = User::whereIn('id', $settings->keys())->orderBy('email')->get();
        $golfers = $users->map(function (User $user) use ($settings) {
            $setting = $settings[$user->id];
            $calls = LlmCall::withoutGlobalScope(GolferScope::class)->where('user_id', $user->id)
                ->where('month', now($setting->timezone)->format('Y-m'));

            return new LlmUsageGolferData(
                $user->id,
                $user->email,
                $setting->llm_monthly_cap,
                number_format((float) (clone $calls)->sum('cost'), 6, '.', ''),
                (clone $calls)->count(),
                (int) (clone $calls)->sum('uncached_input_tokens'),
                (int) (clone $calls)->sum('output_tokens'),
                (int) (clone $calls)->sum('cache_read_tokens'),
                (int) (clone $calls)->sum('cache_write_tokens'),
            );
        });
        $emails = $users->pluck('email', 'id');

        return Inertia::render('admin/llm-usage', [
            'month' => Usage::month(),
            'golfers' => $golfers->values(),
            'calls' => LlmCall::withoutGlobalScope(GolferScope::class)->latest()->orderByDesc('id')->limit(self::LATEST_CALLS)->get()
                ->map(fn (LlmCall $call) => LlmCallData::fromCall($call, $emails[$call->user_id] ?? ''))
                ->values(),
        ]);
    }

    public function update(Request $request, User $user): RedirectResponse
    {
        $cap = $request->validate(['llm_monthly_cap' => ['required', 'numeric', 'decimal:0,2', 'between:0,1000']])['llm_monthly_cap'];
        Setting::withoutGlobalScope(GolferScope::class)->where('user_id', $user->id)->firstOrFail()
            ->forceFill(['llm_monthly_cap' => $cap])->save();
        $this->toast('Monthly cap saved', "{$user->email} can now spend $".number_format((float) $cap, 2).' a month.');

        return to_route('admin.llm-usage');
    }
}
