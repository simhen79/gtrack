<?php

namespace App\Data;

use App\Enums\Club;
use Spatie\LaravelData\Data;
use Spatie\TypeScriptTransformer\Attributes\LiteralTypeScriptType;
use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/** A club on the standard list a Bag is ticked from. */
#[TypeScript]
class ClubData extends Data
{
    public function __construct(
        public Club $club,
        public string $label,
        #[LiteralTypeScriptType("'woods' | 'hybrids' | 'irons' | 'wedges'")]
        public string $group,
    ) {}

    public static function fromClub(Club $club): self
    {
        return new self($club, $club->label(), $club->group());
    }
}
