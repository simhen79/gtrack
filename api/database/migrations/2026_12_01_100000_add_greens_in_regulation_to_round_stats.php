<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Greens in Regulation, an optional Approach percentage beside the miss cross. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('round_stats', function (Blueprint $table) {
            $table->unsignedTinyInteger('greens_in_regulation_percent')->nullable()->after('penalties');
        });
    }

    public function down(): void
    {
        Schema::table('round_stats', function (Blueprint $table) {
            $table->dropColumn('greens_in_regulation_percent');
        });
    }
};
