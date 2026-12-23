<?php

namespace App\Jobs;

use App\Llm\VariationWriter;
use App\Models\PracticeSessionFocus;
use App\Models\SessionItem;
use App\Practice\Variations;
use Illuminate\Bus\Batchable;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;

/**
 * Has three Variations of one picked Game written aimed at the golfer's current miss, then gives
 * its Session Item the one to use. When writing fails, the least recently played is replayed.
 */
class WriteVariations implements ShouldQueue
{
    use Batchable, Queueable;

    public int $tries = 1;

    public int $timeout = 120;

    public function __construct(public string $generationId, public string $golferId, public string $itemId) {}

    public function handle(): void
    {
        $generation = RunGeneration::asGolfer($this->golferId, $this->generationId);
        $item = SessionItem::with('gameVersion', 'practiceSession.practiceGround')->find($this->itemId);
        if ($generation === null || $item === null) {
            return;
        }
        $miss = PracticeSessionFocus::where('practice_session_id', $item->practice_session_id)->where('sg_category', $item->sg_category)->first()?->miss_direction;

        VariationWriter::write($generation, $item->gameVersion, $miss, $item->practiceSession->practiceGround);
        $item->update(['variation_id' => Variations::pick($item->gameVersion, $miss)?->id ?? $item->variation_id]);
    }
}
