<?php

namespace App\Practice;

use App\Enums\SgCategory;
use App\Models\Facility;
use App\Models\PracticeGround;
use App\Models\PracticeSession;
use Illuminate\Support\Collection;

/** What the golfer has for one visit: a Practice Ground, minutes, the Facilities on hand and an optional range ball cap. */
final readonly class Setup
{
    /**
     * @param  Collection<int, Facility>  $facilities  in their fixed order
     */
    public function __construct(
        public PracticeGround $ground,
        public int $minutes,
        public Collection $facilities,
        public ?int $ballCap,
    ) {}

    /** @param  list<string>  $facilityIds */
    public static function of(PracticeGround $ground, int $minutes, array $facilityIds, ?int $ballCap): self
    {
        return new self($ground, $minutes, Facility::whereIn('id', $facilityIds)->orderBy('position')->get(), $ballCap);
    }

    /**
     * The setup a Generation kept from its request.
     *
     * @param  array{practice_ground_id: string, minutes: int, facility_ids: list<string>, ball_cap: int|null, sg_categories?: list<string>}  $input
     */
    public static function ofInput(array $input): self
    {
        return self::of(PracticeGround::with(PracticeGround::WITH)->findOrFail($input['practice_ground_id']), $input['minutes'], $input['facility_ids'], $input['ball_cap']);
    }

    /**
     * The SG Categories a Generation's request picked, or null for the automatic choice.
     *
     * @param  array{sg_categories?: list<string>}  $input
     * @return list<SgCategory>|null
     */
    public static function chosenOfInput(array $input): ?array
    {
        return array_map(SgCategory::from(...), $input['sg_categories'] ?? []) ?: null;
    }

    public static function ofSession(PracticeSession $session): self
    {
        return new self($session->practiceGround->load(PracticeGround::WITH), $session->minutes, $session->facilities, $session->ball_cap);
    }

    public function has(string $facilityKey): bool
    {
        return $this->facilities->contains('key', $facilityKey);
    }

    public function facility(string $key): ?Facility
    {
        return $this->facilities->firstWhere('key', $key);
    }

    /**
     * The ids of the ground's features on today's Facilities.
     *
     * @return Collection<int, string>
     */
    public function featureIds(): Collection
    {
        return $this->ground->features->whereIn('facility_id', $this->facilities->pluck('id'))->pluck('id');
    }
}
