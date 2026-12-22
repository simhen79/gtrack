<?php

namespace App\Practice;

use App\Enums\PracticeSessionStatus;
use App\Models\PracticeSession;
use App\Models\SessionItem;
use Illuminate\Support\Collection;

/**
 * Keeps practice varied: the least recently played Game or Drill comes first, and the
 * previous session's Games go last, so they're picked only where nothing else fits.
 * Of the rest, the Games the LLM picked come first in its order, then those in the
 * golfer's distance Focus. A Session Item counts as played once it has been started.
 */
class Rotation
{
    /**
     * @param  array<string, string>  $lastPlayed  when each Game id or Drill id was last played
     * @param  list<string>  $avoid  Game ids
     * @param  list<string>  $picked  Game ids the LLM picked, in its order
     */
    private function __construct(private array $lastPlayed, private array $avoid, private ?Focus $focus, private array $picked = []) {}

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
        return new self($this->lastPlayed, $this->avoid, $focus, $this->picked);
    }

    /**
     * The Rotation that puts the Games the LLM picked first, in its order, after avoiding recent repeats.
     *
     * @param  list<string>  $gameIds
     */
    public function preferring(array $gameIds): self
    {
        return new self($this->lastPlayed, $this->avoid, $this->focus, array_values($gameIds));
    }

    /**
     * The Rotation for the visit after one planned for `$on` with these Games: they count as played that day,
     * and are avoided where others fit.
     *
     * @param  list<string>  $ids  Game ids and Drill ids
     */
    public function after(array $ids, string $on): self
    {
        return new self([...$this->lastPlayed, ...array_fill_keys($ids, $on)], $ids, $this->focus, $this->picked);
    }

    /** When the Game or Drill was last played, or null if never. */
    public function lastPlayed(string $id): ?string
    {
        return $this->lastPlayed[$id] ?? null;
    }

    /** Whether the Game was in the previous session, so it's picked only where nothing else fits. */
    public function avoids(string $id): bool
    {
        return in_array($id, $this->avoid, true);
    }

    /**
     * Not a recent repeat first, then the LLM's picks in its order, then a Focus match, then never played, then the longest since; a name breaks a tie.
     *
     * @param  Collection<int, Candidate>  $candidates
     * @return Collection<int, Candidate>
     */
    public function order(Collection $candidates): Collection
    {
        return $candidates->sort(fn (Candidate $a, Candidate $b) => $this->key($a) <=> $this->key($b))->values();
    }

    /** @return array{bool, int, bool, string, string} */
    private function key(Candidate $candidate): array
    {
        $picked = array_search($candidate->id(), $this->picked, true);

        return [
            in_array($candidate->id(), $this->avoid, true),
            $picked === false ? PHP_INT_MAX : $picked,
            ! ($this->focus?->prefers($candidate) ?? false),
            $this->lastPlayed[$candidate->id()] ?? '',
            $candidate->name(),
        ];
    }
}
