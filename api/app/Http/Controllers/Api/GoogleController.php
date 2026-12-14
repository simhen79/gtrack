<?php

namespace App\Http\Controllers\Api;

use App\Auth\GooglePhoneCode;
use App\Http\Controllers\Controller;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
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
            'code_verifier' => ['required', 'string'],
            'device_name' => ['required', 'string', 'max:255'],
        ]);
        $user = GooglePhoneCode::redeem($input['code'], $input['code_verifier']);
        if (! $user) {
            throw ValidationException::withMessages(['code' => 'That Google sign-in has expired. Try Continue with Google again.']);
        }

        return response()->json(['token' => $user->createToken($input['device_name'])->plainTextToken]);
    }
}
