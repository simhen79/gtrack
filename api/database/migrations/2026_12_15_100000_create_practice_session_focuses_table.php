<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** The Focus a Practice Session was built with: per SG Category it covers, a distance group, a miss direction or both. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('practice_session_focuses', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('practice_session_id')->constrained()->cascadeOnDelete();
            $table->string('sg_category');
            $table->foreignUuid('distance_group_id')->nullable()->constrained()->restrictOnDelete();
            $table->string('miss_direction')->nullable();

            $table->unique(['practice_session_id', 'sg_category'], 'practice_session_focuses_unique');
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('practice_session_focuses');
    }
};
