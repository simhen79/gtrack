<?php

namespace App\Jobs;

use App\Auth\CurrentGolfer;
use App\Enums\GenerationStatus;
use App\Enums\SessionItemKind;
use App\Llm\GamePicker;
use App\Llm\Usage;
use App\Models\Generation;
use App\Models\PracticeSession;
use App\Models\SessionItem;
use App\Models\User;
use App\Practice\Focus;
use App\Practice\Generator;
use App\Practice\Rotation;
use App\Practice\Setup;
use App\Practice\Split;
use App\Practice\Variations;
use Illuminate\Contracts\Queue\ShouldQueue;
use Illuminate\Foundation\Queue\Queueable;
use Illuminate\Support\Collection;
use Illuminate\Support\Facades\Bus;
use Illuminate\Validation\ValidationException;
use Throwable;

/**
 * Generates the Unplanned Session a Generation was asked for. Unless the golfer's monthly cap is
 * reached, the LLM picks the Games, falling back to the rules-based pick. Each picked Game then
 * gets a Variation, and a Game with none unplayed gets three written, one job each in a batch.
 * The Generation is done once they all are. At the cap no LLM call is made, nothing is written,
 * and the session says "AI limit reached".
 */
class RunGeneration implements ShouldQueue
{
    use Queueable;

    public int $tries = 1;

    public int $timeout = 240;

    public function __construct(public string $generationId, public string $golferId) {}

    public function handle(Generator $generator): void
    {
        $generation = self::asGolfer($this->golferId, $this->generationId);
        if ($generation === null || $generation->status !== GenerationStatus::Pending) {
            return;
        }
        $generation->update(['status' => GenerationStatus::Running]);

        $capReached = Usage::capReached();
        $llm = Usage::enabled() && ! $capReached;
        try {
            $session = $generator->generate(
                Setup::ofInput($generation->input),
                $llm ? fn (Split $split, Collection $eligible, Focus $focus, Rotation $rotation) => GamePicker::pick($generation, $split, $eligible, $focus, $rotation) : null,
                ['generation_id' => $generation->id, 'ai_limit_reached' => $capReached],
                Setup::chosenOfInput($generation->input),
            );
        } catch (ValidationException $exception) {
            $generation->fail(collect($exception->errors())->flatten()->first());

            return;
        }

        $writing = $this->chooseVariations($session, $llm);
        if ($writing === []) {
            self::finish($this->generationId, $this->golferId);

            return;
        }
        $generationId = $this->generationId;
        $golferId = $this->golferId;
        Bus::batch(array_map(fn (string $itemId) => new WriteVariations($generationId, $golferId, $itemId), $writing))
            ->allowFailures()
            ->finally(fn () => self::finish($generationId, $golferId))
            ->dispatch();
    }

    /**
     * Gives each Game its Variation, but leaves those that need some written.
     *
     * @return list<string> the Session Items whose Variations are to be written
     */
    private function chooseVariations(PracticeSession $session, bool $write): array
    {
        $focus = Focus::ofSession($session);
        $writing = [];
        foreach ($session->items()->with('gameVersion')->where('kind', SessionItemKind::Game)->get() as $item) {
            /** @var SessionItem $item */
            if (! Variations::take($item->gameVersion)) {
                continue;
            }
            $miss = $focus->miss($item->sg_category);
            if ($write && Variations::needsWriting($item->gameVersion, $miss)) {
                $writing[] = $item->id;
            } else {
                $item->update(['variation_id' => Variations::pick($item->gameVersion, $miss)?->id ?? $item->variation_id]);
            }
        }

        return $writing;
    }

    public function failed(Throwable $exception): void
    {
        self::asGolfer($this->golferId, $this->generationId)?->fail('The Practice Session couldn’t be generated. Try again.');
    }

    /** Marks the Generation done, once its Variations are written. */
    public static function finish(string $generationId, string $golferId): void
    {
        self::asGolfer($golferId, $generationId)?->update(['status' => GenerationStatus::Completed, 'finished_at' => now()]);
    }

    /** Acts as the Generation's golfer, as each job must, and returns the Generation. */
    public static function asGolfer(string $golferId, string $generationId): ?Generation
    {
        app(CurrentGolfer::class)->set(User::findOrFail($golferId));

        return Generation::find($generationId);
    }
}
