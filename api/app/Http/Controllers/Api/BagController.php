<?php

namespace App\Http\Controllers\Api;

use App\Data\BagData;
use App\Http\Controllers\Controller;
use App\Http\Requests\BagRequest;
use App\Models\BagClub;
use Illuminate\Support\Facades\DB;

/** The phone asks a golfer without a Bag for one when they sign in, and changes it as the web does. */
class BagController extends Controller
{
    public function show(): BagData
    {
        return BagData::current();
    }

    public function update(BagRequest $request): BagData
    {
        DB::transaction(fn () => BagClub::replaceBag($request->clubs()));

        return BagData::current();
    }
}
