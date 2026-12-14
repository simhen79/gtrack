<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * A golfer's Practice Sessions and their Session Items. An Unplanned Session has no
 * Weekly Plan; the Weekly Plan's key and the Generation's arrive with those slices.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('practice_sessions', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('practice_ground_id')->constrained()->cascadeOnDelete();
            $table->date('date');
            $table->unsignedSmallInteger('minutes');
            $table->unsignedSmallInteger('ball_cap')->nullable();
            $table->boolean('ai_limit_reached')->default(false);
            $table->string('status');
            $table->unsignedInteger('snapshot_revision')->default(0);
            $table->timestamp('started_at')->nullable();
            $table->timestamps();

            // One in_progress session per golfer: the golfer's id only while in progress, unique.
            $table->uuid('in_progress_user_id')->nullable()
                ->storedAs("if(status = 'in_progress', user_id, null)")
                ->unique();
        });

        Schema::create('practice_session_facility', function (Blueprint $table) {
            $table->foreignUuid('practice_session_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('facility_id')->constrained()->restrictOnDelete();

            $table->primary(['practice_session_id', 'facility_id']);
        });

        // The split: each SG Category the session covers and its minutes, weakest first.
        Schema::create('practice_session_categories', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('practice_session_id')->constrained()->cascadeOnDelete();
            $table->unsignedTinyInteger('position');
            $table->string('sg_category');
            $table->unsignedSmallInteger('minutes');

            $table->unique(['practice_session_id', 'sg_category'], 'practice_session_categories_unique');
        });

        // An SG Category the session would have covered but couldn't, and why.
        Schema::create('practice_session_skips', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('practice_session_id')->constrained()->cascadeOnDelete();
            $table->string('sg_category');
            $table->string('reason');

            $table->unique(['practice_session_id', 'sg_category'], 'practice_session_skips_unique');
        });

        Schema::create('session_items', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('practice_session_id')->constrained()->cascadeOnDelete();
            $table->unsignedSmallInteger('position');
            $table->string('kind');
            $table->string('sg_category')->nullable();
            $table->foreignUuid('facility_id')->constrained()->restrictOnDelete();
            $table->unsignedSmallInteger('minutes');
            $table->unsignedSmallInteger('balls')->nullable();
            $table->string('game_id', 26)->nullable();
            $table->foreign('game_id')->references('id')->on('games')->restrictOnDelete();
            $table->foreignUuid('game_version_id')->nullable()->constrained()->restrictOnDelete();
            $table->string('drill_id', 26)->nullable();
            $table->foreign('drill_id')->references('id')->on('drills')->restrictOnDelete();
            $table->foreignUuid('variation_id')->nullable()->constrained()->nullOnDelete();
            $table->timestamp('started_at')->nullable();
            // Fixed when the session starts.
            $table->unsignedTinyInteger('level')->nullable();
            $table->integer('up')->nullable();
            $table->integer('down')->nullable();
            $table->text('wording')->nullable();
            $table->timestamps();

            $table->unique(['practice_session_id', 'position']);
            // A Game never appears twice in a session.
            $table->unique(['practice_session_id', 'game_id']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('session_items');
        Schema::dropIfExists('practice_session_skips');
        Schema::dropIfExists('practice_session_categories');
        Schema::dropIfExists('practice_session_facility');
        Schema::dropIfExists('practice_sessions');
    }
};
