<?php

namespace App\Http\Middleware;

use App\Models\BagClub;
use App\Models\Setting;
use Closure;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;

/**
 * A golfer gives a fallback Handicap Index before anything else, so Games always
 * have a starting Level, and then their Bag, so Games played through several clubs
 * suit what they carry. Golfers from before the Bag are asked at their next visit.
 */
class EnsureGolferSettings
{
    public function handle(Request $request, Closure $next): Response
    {
        if (! $request->user()?->hasRole('golfer')) {
            return $next($request);
        }

        if (! Setting::exists()) {
            return redirect('/settings/handicap');
        }

        if (! $request->is('settings/bag') && ! BagClub::exists()) {
            return redirect('/settings/bag');
        }

        return $next($request);
    }
}
