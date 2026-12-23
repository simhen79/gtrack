<?php

namespace App\Data;

use App\Enums\Club;
use App\Models\BagClub;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/** The golfer's Bag and the standard list it's ticked from, on web and from `/api/bag`. */
#[TypeScript]
class BagData extends Data
{
    /**
     * @param  list<Club>  $clubs
     * @param  list<ClubData>  $options
     */
    public function __construct(
        /** Ordered by loft. The typical 13 until the golfer saves a Bag. */
        public array $clubs,
        /** Whether the golfer has saved a Bag: a golfer without one is asked for it. */
        public bool $saved,
        /** The standard list, ordered by loft. */
        public array $options,
    ) {}

    public static function current(): self
    {
        $bag = BagClub::bag();

        return new self(
            $bag ?: Club::typical(),
            $bag !== [],
            array_map(ClubData::fromClub(...), Club::cases()),
        );
    }
}
