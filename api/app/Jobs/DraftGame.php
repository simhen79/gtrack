<?php

namespace App\Jobs;

use App\Enums\GenerationStatus;
use App\Llm\GameDrafter;
use App\Llm\Usage;
use App\Models\GameVersion;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Throwable;

/**
 * Drafts the Game an admin's Generation asked for, as the admin, whose cap it counts against.
 * The Generation ends with the Draft, or failed with why for the admin to read.
 */
class DraftGame implements ShouldQueue
{
    use Queueable;

    public int $tries = 1;

    public int $timeout = 240;

    public function __construct(public string $generationId, public string $golferId) {}

    public function handle(): void
    {
        $generation = RunGeneration::asGolfer($this->golferId, $this->generationId);
        if ($generation === null || $generation->status !== GenerationStatus::Pending) {
            return;
        }
        $generation->update(['status' => GenerationStatus::Running]);

        if (! Usage::enabled() || Usage::capReached()) {
            $generation->fail('This month’s AI drafting is used up. Write the Game by hand instead.');

            return;
        }

        $draft = GameDrafter::draft($generation, $generation->input);
        $draft instanceof GameVersion
            ? $generation->update(['status' => GenerationStatus::Completed, 'game_version_id' => $draft->id, 'finished_at' => now()])
            : $generation->fail($draft);
    }

    public function failed(Throwable $exception): void
    {
        RunGeneration::asGolfer($this->golferId, $this->generationId)?->fail('The Draft couldn’t be written. Try again.');
    }
}
