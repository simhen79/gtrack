<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/**
 * A finished Game's final score, keyed by its Session Item so a repeat upload changes nothing.
 * A timed Game's score is seconds, with the times it went back one hole beside it.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('scores', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->constrained()->cascadeOnDelete();
            $table->foreignUuid('session_item_id')->unique()->constrained()->cascadeOnDelete();
            $table->integer('score');
            $table->unsignedSmallInteger('setbacks')->nullable();
            $table->timestamp('played_at');
            $table->timestamps();
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('scores');
    }
};
