<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** The clubs in each golfer's Bag, one row per club ticked from the standard list. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('bag_clubs', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('user_id')->constrained()->cascadeOnDelete();
            $table->string('club', 20);
            $table->timestamps();

            $table->unique(['user_id', 'club']);
        });
    }

    public function down(): void
    {
        Schema::dropIfExists('bag_clubs');
    }
};
