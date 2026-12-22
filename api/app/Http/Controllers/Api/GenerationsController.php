<?php

namespace App\Http\Controllers\Api;

use App\Data\GenerationData;
use App\Http\Controllers\Controller;
use App\Models\Generation;

/** The phone polls a Generation every few seconds, or loads it when the app reopens. */
class GenerationsController extends Controller
{
    public function show(Generation $generation): GenerationData
    {
        return GenerationData::fromGeneration($generation->failIfStale());
    }
}
