<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Str;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

/**
 * Baselines stop being each golfer's own and become one list that admins maintain. The list is
 * seeded Tour, 0, 5, 10, 15, 20, 25, with 0 as the list default, and each golfer's old Baselines
 * fold into it by trimmed, case-insensitive name, "scratch" going to 0. Any other name becomes
 * its own Baseline at the end. Rounds and golfers' defaults are repointed.
 */
return new class extends Migration
{
    private const SEEDS = ['Tour', '0', '5', '10', '15', '20', '25'];

    private const LIST_DEFAULT = '0';

    /** Old names that fold into a seeded Baseline of another name. */
    private const ALIASES = ['scratch' => '0'];

    public function up(): void
    {
        $old = DB::table('baselines')->orderBy('created_at')->orderBy('id')->get(['id', 'name']);

        Schema::table('baselines', function (Blueprint $table) {
            $table->dropForeign(['user_id']);
            $table->dropUnique(['user_id', 'name']);
            $table->dropColumn('user_id');
            $table->unsignedSmallInteger('position')->nullable()->after('name');
            $table->boolean('is_default')->default(false)->after('position');
            $table->timestamp('retired_at')->nullable()->after('is_default');
        });

        // Shared Baselines by trimmed, lower-case name.
        $shared = [];
        $add = function (string $name) use (&$shared) {
            $id = (string) Str::uuid7();
            DB::table('baselines')->insert([
                'id' => $id,
                'name' => $name,
                'position' => count($shared),
                'is_default' => $name === self::LIST_DEFAULT,
                'created_at' => now(),
                'updated_at' => now(),
            ]);

            return $shared[mb_strtolower($name)] = $id;
        };
        foreach (self::SEEDS as $name) {
            $add($name);
        }

        foreach ($old as $baseline) {
            $key = mb_strtolower(trim($baseline->name));
            $key = self::ALIASES[$key] ?? $key;
            $id = $shared[$key] ?? $add(trim($baseline->name));

            DB::table('rounds')->where('baseline_id', $baseline->id)->update(['baseline_id' => $id]);
            DB::table('settings')->where('default_baseline_id', $baseline->id)->update(['default_baseline_id' => $id]);
            DB::table('baselines')->where('id', $baseline->id)->delete();
        }

        Schema::table('baselines', function (Blueprint $table) {
            $table->unsignedSmallInteger('position')->nullable(false)->change();
            // A name is unique ignoring case and surrounding spaces, retired ones included.
            $table->string('name_key')->storedAs('lower(trim(name))')->unique()->after('name');
            // At most one list default.
            $table->boolean('default_key')->nullable()->storedAs('if(is_default, 1, null)')->unique()->after('is_default');
        });

        Permission::create(['name' => 'baselines.manage']);
        Role::findByName('admin')->givePermissionTo('baselines.manage');
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }

    /** Gives each golfer their own copy of every Baseline their Rounds or default use, and drops the rest. */
    public function down(): void
    {
        Permission::findByName('baselines.manage')->delete();
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        Schema::table('baselines', function (Blueprint $table) {
            $table->dropUnique(['name_key']);
            $table->dropUnique(['default_key']);
            $table->dropColumn(['name_key', 'default_key', 'position', 'is_default', 'retired_at']);
            $table->foreignUuid('user_id')->nullable()->after('id')->constrained()->cascadeOnDelete();
        });

        $used = DB::table('rounds')->select('user_id', 'baseline_id')
            ->union(DB::table('settings')->whereNotNull('default_baseline_id')->select('user_id', 'default_baseline_id'))
            ->get();
        foreach ($used as $use) {
            $id = (string) Str::uuid7();
            DB::table('baselines')->insert([
                'id' => $id,
                'user_id' => $use->user_id,
                'name' => DB::table('baselines')->where('id', $use->baseline_id)->value('name'),
                'created_at' => now(),
                'updated_at' => now(),
            ]);
            DB::table('rounds')->where('user_id', $use->user_id)->where('baseline_id', $use->baseline_id)->update(['baseline_id' => $id]);
            DB::table('settings')->where('user_id', $use->user_id)->where('default_baseline_id', $use->baseline_id)->update(['default_baseline_id' => $id]);
        }
        DB::table('baselines')->whereNull('user_id')->delete();

        Schema::table('baselines', function (Blueprint $table) {
            $table->foreignUuid('user_id')->nullable(false)->change();
            $table->unique(['user_id', 'name']);
        });
    }
};
