<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * A golfer's Weekly Plans, each covering 7 days, and the planned Practice Sessions that belong to
 * one. A planned visit keeps the SG Categories the golfer picked for it, so a rebuild keeps them.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('weekly_plans', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->constrained()->cascadeOnDelete();
            $table->date('starts_on');
            $table->date('ends_on');
            // The week's minutes for each SG Category from its shares, weakest first, as planned or last rebuilt.
            $table->json('targets');
            $table->timestamps();

            $table->index(['user_id', 'ends_on']);
        });

        Schema::table('practice_sessions', function (Blueprint $table) {
            $table->foreignUuid('weekly_plan_id')->nullable()->after('practice_ground_id')->constrained()->cascadeOnDelete();
            // Null for the automatic choice, else the one or two SG Categories picked for the visit.
            $table->json('picked_sg_categories')->nullable()->after('ball_cap');
        });
    }

    public function down(): void
    {
        Schema::table('practice_sessions', function (Blueprint $table) {
            $table->dropConstrainedForeignId('weekly_plan_id');
            $table->dropColumn('picked_sg_categories');
        });
        Schema::dropIfExists('weekly_plans');
    }
};
