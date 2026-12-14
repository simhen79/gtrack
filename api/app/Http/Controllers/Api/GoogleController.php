<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\User;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;
use Illuminate\Validation\ValidationException;

/**
 * Google sign-in for the phone. Its sign-in browser goes through the web's Google
 * callback, which applies the rules and hands back a one-time code; this swaps the
 * code for a Sanctum token.
 */
class GoogleController extends Controller
{
    public function store(Request $request): JsonResponse
    {
        $input = $request->validate([
            'code' => ['required', 'string'],
            'device_name' => ['required', 'string', 'max:255'],
        ]);
        $userId = Cache::pull("google-sign-in:{$input['code']}");

        // Disabled in the minute since the callback counts too.
        $user = $userId ? User::whereKey($userId)->whereNull('disabled_at')->first() : null;
        if (! $user) {
            throw ValidationException::withMessages(['code' => 'That Google sign-in has expired. Try Continue with Google again.']);
        }

        return response()->json(['token' => $user->createToken($input['device_name'])->plainTextToken]);
    }
}
