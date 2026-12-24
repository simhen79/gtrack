<?php

namespace App\Models;

use App\Enums\Club;
use App\Models\Concerns\BelongsToGolfer;
use Illuminate\Database\Eloquent\Concerns\HasUuids;
use Illuminate\Database\Eloquent\Model;
use Illuminate\Support\Facades\DB;

/** One club in the golfer's Bag. */
class BagClub extends Model
{
    use BelongsToGolfer, HasUuids;

    protected $fillable = ['club'];

    protected function casts(): array
    {
        return ['club' => Club::class];
    }

    /**
     * The golfer's Bag, ordered by loft: empty until they've saved one.
     *
     * @return list<Club>
     */
    public static function bag(): array
    {
        return self::pluck('club')->sortBy(fn (Club $club) => $club->loftOrder())->values()->all();
    }

    /**
     * Replaces the golfer's Bag with these clubs, all at once.
     *
     * @param  list<Club>  $clubs
     */
    public static function replaceBag(array $clubs): void
    {
        DB::transaction(function () use ($clubs) {
            self::query()->delete();
            foreach ($clubs as $club) {
                self::create(['club' => $club]);
            }
        });
    }
}
