<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;

/** Whether Focus changed a Session Item's pick: picking without Focus would have chosen a different Game. */
return new class extends Migration
{
    public function up(): void
    {
        Schema::table('session_items', function (Blueprint $table) {
            $table->boolean('picked_for_focus')->default(false)->after('variation_id');
        });
    }

    public function down(): void
    {
        Schema::table('session_items', function (Blueprint $table) {
            $table->dropColumn('picked_for_focus');
        });
    }
};
