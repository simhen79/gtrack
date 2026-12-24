<?php

namespace App\Enums;

use Spatie\TypeScriptTransformer\Attributes\TypeScript;

/**
 * A club a golfer can carry in their Bag, from the standard list, in order from
 * least to most lofted (spec: Data model › Bag). No putter.
 */
#[TypeScript]
enum Club: string
{
    case Driver = 'driver';
    case Wood3 = '3_wood';
    case Wood4 = '4_wood';
    case Wood5 = '5_wood';
    case Wood7 = '7_wood';
    case Wood9 = '9_wood';
    case Hybrid2 = '2_hybrid';
    case Hybrid3 = '3_hybrid';
    case Hybrid4 = '4_hybrid';
    case Hybrid5 = '5_hybrid';
    case Hybrid6 = '6_hybrid';
    case Hybrid7 = '7_hybrid';
    case Iron2 = '2_iron';
    case Iron3 = '3_iron';
    case Iron4 = '4_iron';
    case Iron5 = '5_iron';
    case Iron6 = '6_iron';
    case Iron7 = '7_iron';
    case Iron8 = '8_iron';
    case Iron9 = '9_iron';
    case PitchingWedge = 'pitching_wedge';
    case GapWedge = 'gap_wedge';
    case SandWedge = 'sand_wedge';
    case LobWedge = 'lob_wedge';

    public function label(): string
    {
        return match ($this) {
            self::Driver => 'Driver',
            self::PitchingWedge => 'Pitching wedge',
            self::GapWedge => 'Gap wedge',
            self::SandWedge => 'Sand wedge',
            self::LobWedge => 'Lob wedge',
            default => str_replace('_', ' ', $this->value),
        };
    }

    /** Woods (with the driver), hybrids, irons or wedges: how the Bag lists them. */
    public function group(): string
    {
        return match (true) {
            $this === self::Driver, str_ends_with($this->value, '_wood') => 'woods',
            str_ends_with($this->value, '_hybrid') => 'hybrids',
            str_ends_with($this->value, '_iron') => 'irons',
            default => 'wedges',
        };
    }

    /** Where it sits from least to most lofted. */
    public function loftOrder(): int
    {
        return array_search($this, self::cases(), true);
    }

    /**
     * The typical 13 a Bag starts with at first sign-in.
     *
     * @return list<self>
     */
    public static function typical(): array
    {
        return [
            self::Driver, self::Wood3, self::Wood5, self::Hybrid4,
            self::Iron5, self::Iron6, self::Iron7, self::Iron8, self::Iron9,
            self::PitchingWedge, self::GapWedge, self::SandWedge, self::LobWedge,
        ];
    }
}
