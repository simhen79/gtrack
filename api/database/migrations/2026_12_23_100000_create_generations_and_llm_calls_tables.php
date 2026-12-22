<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * A golfer's Generations, one per request for a Practice Session, and a row for every LLM call,
 * failed ones included, so usage counts against the golfer's monthly cap.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('generations', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->constrained()->cascadeOnDelete();
            // The phone's id for the request, so a repeat request finds this Generation.
            $table->uuid('request_id');
            $table->string('status');
            // The setup the Practice Session is generated from.
            $table->json('input');
            $table->string('error')->nullable();
            $table->timestamp('finished_at')->nullable();
            $table->timestamps();

            $table->unique(['user_id', 'request_id']);
        });

        Schema::table('practice_sessions', function (Blueprint $table) {
            $table->foreignUuid('generation_id')->nullable()->after('weekly_plan_id')->constrained()->nullOnDelete();
        });

        Schema::create('llm_calls', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('generation_id')->nullable()->constrained()->cascadeOnDelete();
            $table->string('purpose');
            $table->string('model');
            // Input less what was read from or written to the prompt cache.
            $table->unsignedInteger('uncached_input_tokens');
            $table->unsignedInteger('output_tokens');
            $table->unsignedInteger('cache_read_tokens');
            $table->unsignedInteger('cache_write_tokens');
            // In dollars, at the prices when the call was made.
            $table->decimal('cost', 10, 6);
            // The golfer's local calendar month, such as 2026-12.
            $table->char('month', 7);
            $table->string('error')->nullable();
            $table->timestamps();

            $table->index(['user_id', 'month']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('llm_calls');
        Schema::table('practice_sessions', function (Blueprint $table) {
            $table->dropConstrainedForeignId('generation_id');
        });
        Schema::dropIfExists('generations');
    }
};
