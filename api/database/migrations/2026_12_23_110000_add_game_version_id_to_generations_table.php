<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * A Generation can also be an admin's request for an LLM Draft: it then points at the Draft it
 * wrote. Deleting the Draft keeps the Generation, so its LLM calls still count against the cap.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('generations', function (Blueprint $table) {
            $table->foreignUuid('game_version_id')->nullable()->after('input')->constrained()->nullOnDelete();
        });
    }

    public function down(): void
    {
        Schema::table('generations', function (Blueprint $table) {
            $table->dropConstrainedForeignId('game_version_id');
        });
    }
};
