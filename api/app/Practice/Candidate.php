<?php

namespace App\Practice;

use App\Enums\SessionItemKind;
use App\Enums\SgCategory;
use App\Models\Drill;
use App\Models\Facility;
use App\Models\GameVersion;
use Illuminate\Support\Collection;

/** A Game or Drill from the Catalogue that today's Facilities allow, where it would be played and for how long. */
final readonly class Candidate
{
    public function __construct(
        public SessionItemKind $kind,
        public SgCategory $category,
        public Facility $facility,
        public ?GameVersion $version,
        public ?Drill $drill,
        public int $minutes,
        public ?int $balls,
    ) {}

    public static function of(GameVersion|Drill $item, Facility $facility): self
    {
        $pace = $item->seconds_per_ball ?? $facility->seconds_per_ball;

        return new self(
            $item instanceof GameVersion ? SessionItemKind::Game : SessionItemKind::Drill,
            $item->sg_category,
            $facility,
            $item instanceof GameVersion ? $item : null,
            $item instanceof Drill ? $item : null,
            // Balls × pace, or the estimated minutes when it has no ball count.
            $item->estimated_minutes ?? (int) ceil($item->balls * $pace / 60),
            $item->balls,
        );
    }

    /** The Game's id, which stays the same across versions, or the Drill's. */
    public function id(): string
    {
        return $this->version->game_id ?? $this->drill->id;
    }

    public function name(): string
    {
        return $this->version->name ?? $this->drill->name;
    }

    /** @return Collection<int, string> the distance groups it works in */
    public function distanceGroupIds(): Collection
    {
        return ($this->version ?? $this->drill)->distanceGroups->pluck('id');
    }

    public function isGame(): bool
    {
        return $this->kind === SessionItemKind::Game;
    }

    /** Whether its balls come out of the range ball cap. */
    public function usesRangeBalls(): bool
    {
        return $this->facility->key === 'range_bay';
    }

    /**
     * The Session Item it makes, with the plain Variation for a Game.
     *
     * @return array<string, mixed>
     */
    public function itemAttributes(): array
    {
        return [
            'kind' => $this->kind,
            'sg_category' => $this->category,
            'facility_id' => $this->facility->id,
            'minutes' => $this->minutes,
            'balls' => $this->balls,
            'game_id' => $this->version?->game_id,
            'game_version_id' => $this->version?->id,
            'drill_id' => $this->drill?->id,
            'variation_id' => $this->version?->variations()->where('is_plain', true)->whereNull('retired_at')->value('id'),
        ];
    }
}
