<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * A Game's goal: the number that completes it, such as 20 in a row. A Level can have its own,
 * and a started Session Item keeps the one it resolved.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('game_versions', function (Blueprint $table) {
            $table->unsignedSmallInteger('goal')->nullable()->after('score_entry');
        });
        Schema::table('game_levels', function (Blueprint $table) {
            $table->unsignedSmallInteger('goal')->nullable()->after('down');
        });
        Schema::table('session_items', function (Blueprint $table) {
            $table->unsignedSmallInteger('goal')->nullable()->after('down');
        });
    }

    public function down(): void
    {
        foreach (['session_items', 'game_levels', 'game_versions'] as $table) {
            Schema::table($table, function (Blueprint $table) {
                $table->dropColumn('goal');
            });
        }
    }
};
