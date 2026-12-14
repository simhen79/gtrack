<?php

namespace App\Http\Controllers\Api;

use App\Data\PracticeSessionData;
use App\Data\SplitData;
use App\Data\UnplannedSetupData;
use App\Http\Controllers\Controller;
use App\Http\Requests\UnplannedSetupRequest;
use App\Practice\Eligible;
use App\Practice\Generator;
use App\Practice\Ranking;
use App\Practice\Split;

/** The phone's Practise now: the setup to start from, the live split, and generating the Unplanned Session. */
class UnplannedSessionsController extends Controller
{
    public function setup(): UnplannedSetupData
    {
        return UnplannedSetupData::current();
    }

    /** Cheap enough to call as the controls move. */
    public function split(UnplannedSetupRequest $request): SplitData
    {
        $setup = $request->setup();

        return SplitData::fromSplit(Split::for($setup, Ranking::current(), Eligible::for($setup)));
    }

    public function store(UnplannedSetupRequest $request, Generator $generator): PracticeSessionData
    {
        return PracticeSessionData::fromSession($generator->generate($request->setup()));
    }
}
