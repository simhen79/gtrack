<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;

/**
 * Club Climb, Short Clock and Reverse Ladder are scored by their best Streak, but went in as
 * counter Games, so the phone saved their total hits. Every version becomes a Streak Game in
 * place, and their saved scores, which counted the wrong thing, are deleted. Nobody but the
 * developers had played them yet.
 */
return new class extends Migration
{
    private const GAMES = [
        '01m83wz3h66xbjk1nqnpqg8x50', // Club Climb
        '01m83kxb29de431f6q321npwd8', // Short Clock
        '01m83wz3htqtj9fh0aq305wt48', // Reverse Ladder
    ];

    public function up(): void
    {
        DB::table('game_versions')->whereIn('game_id', self::GAMES)->update(['score_entry' => 'streak']);
        DB::table('scores')
            ->whereIn('session_item_id', DB::table('session_items')->whereIn('game_id', self::GAMES)->select('id'))
            ->delete();
    }

    /** Back to counter Games; the deleted scores stay deleted. */
    public function down(): void
    {
        DB::table('game_versions')->whereIn('game_id', self::GAMES)->update(['score_entry' => 'counter']);
    }
};
