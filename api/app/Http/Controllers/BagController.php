<?php

namespace App\Http\Controllers;

use App\Data\BagData;
use App\Http\Requests\BagRequest;
use App\Models\BagClub;
use Illuminate\Http\RedirectResponse;
use Illuminate\Support\Facades\DB;
use Inertia\Inertia;
use Inertia\Response;

/** The clubs the golfer carries: asked for at first sign-in, then changed in Settings. */
class BagController extends Controller
{
    public function edit(): Response
    {
        return Inertia::render('settings/bag', ['bag' => BagData::current()]);
    }

    public function update(BagRequest $request): RedirectResponse
    {
        $firstSignIn = ! BagClub::exists();
        DB::transaction(fn () => BagClub::replaceBag($request->clubs()));
        $this->toast('Bag saved', trans_choice(':count club|:count clubs', count($request->clubs())));

        return $firstSignIn ? redirect('/') : back();
    }
}
