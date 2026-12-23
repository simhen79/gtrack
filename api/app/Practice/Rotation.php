<?php

namespace App\Practice;

use App\Enums\PracticeSessionStatus;
use App\Models\PracticeSession;
use App\Models\SessionItem;
use Illuminate\Support\Collection;

/**
 * Keeps practice varied: the least recently played Game or Drill comes first, and the
 * previous session's Games go last, so they're picked only where nothing else fits.
 * Of the rest, those in the golfer's distance Focus come first.
 * A Session Item counts as played once it has been started.
 */
class Rotation
{
    /**
     * @param  array<string, string>  $lastPlayed  when each Game id or Drill id was last played
     * @param  list<string>  $avoid  Game ids
     */
    private function __construct(private array $lastPlayed, private array $avoid, private ?Focus $focus) {}

    /** @param  list<string>  $alsoAvoid  more Game ids to avoid, such as a session being regenerated */
    public static function current(array $alsoAvoid = [], ?Focus $focus = null): self
    {
        $previous = PracticeSession::where('status', '!=', PracticeSessionStatus::Planned)->latest('started_at')->first();

        return new self(
            SessionItem::whereNotNull('started_at')
                ->selectRaw('coalesce(game_id, drill_id) as played_id, max(started_at) as last_played')
                ->groupBy('played_id')
                ->pluck('last_played', 'played_id')
                ->all(),
            [...($previous?->items()->whereNotNull('game_id')->pluck('game_id')->all() ?? []), ...$alsoAvoid],
            $focus,
        );
    }

    public function withFocus(?Focus $focus): self
    {
        return new self($this->lastPlayed, $this->avoid, $focus);
    }

    /**
     * The Rotation for the visit after one planned for `$on` with these Games: they count as played that day,
     * and are avoided where others fit.
     *
     * @param  list<string>  $ids  Game ids and Drill ids
     */
    public function after(array $ids, string $on): self
    {
        return new self([...$this->lastPlayed, ...array_fill_keys($ids, $on)], $ids, $this->focus);
    }

    /**
     * A Focus match first, then never played, then the longest since; a name breaks a tie.
     *
     * @param  Collection<int, Candidate>  $candidates
     * @return Collection<int, Candidate>
     */
    public function order(Collection $candidates): Collection
    {
        return $candidates->sort(fn (Candidate $a, Candidate $b) => $this->key($a) <=> $this->key($b))->values();
    }

    /** @return array{bool, bool, string, string} */
    private function key(Candidate $candidate): array
    {
        return [
            in_array($candidate->id(), $this->avoid, true),
            ! ($this->focus?->prefers($candidate) ?? false),
            $this->lastPlayed[$candidate->id()] ?? '',
            $candidate->name(),
        ];
    }
}
