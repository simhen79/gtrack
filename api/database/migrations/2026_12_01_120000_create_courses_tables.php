<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Database\Schema\Blueprint;
use Illuminate\Support\Facades\Schema;
use Spatie\Permission\Models\Permission;
use Spatie\Permission\Models\Role;
use Spatie\Permission\PermissionRegistrar;

/**
 * The shared list of Courses that admins maintain, each with its Tees, and the Round's link to
 * them. Rounds from before the list keep their typed course_name and tees, with no Course, until
 * an admin maps that spelling onto one; new Rounds leave both empty. The list itself is filled by
 * CourseSeeder, not here.
 */
return new class extends Migration
{
    public function up(): void
    {
        Schema::create('courses', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->string('name');
            $table->string('area');
            $table->timestamps();

            $table->unique(['name', 'area']);
            $table->index('area');
        });

        Schema::create('course_tees', function (Blueprint $table) {
            $table->uuid('id')->primary();
            $table->foreignUuid('course_id')->constrained()->cascadeOnDelete();
            $table->unsignedTinyInteger('position');
            $table->string('name', 50);
            $table->unsignedTinyInteger('holes');
            $table->unsignedTinyInteger('par')->nullable();
            $table->timestamps();

            $table->unique(['course_id', 'name']);
        });

        Schema::table('rounds', function (Blueprint $table) {
            $table->foreignUuid('course_id')->nullable()->after('played_on')->constrained()->restrictOnDelete();
            $table->foreignUuid('course_tee_id')->nullable()->after('course_id')->constrained()->restrictOnDelete();
            $table->string('course_name')->nullable()->change();
        });

        Permission::create(['name' => 'courses.manage']);
        Role::findByName('admin')->givePermissionTo('courses.manage');
        app(PermissionRegistrar::class)->forgetCachedPermissions();
    }

    public function down(): void
    {
        Permission::findByName('courses.manage')->delete();
        app(PermissionRegistrar::class)->forgetCachedPermissions();

        Schema::table('rounds', function (Blueprint $table) {
            $table->dropConstrainedForeignId('course_tee_id');
            $table->dropConstrainedForeignId('course_id');
        });
        Schema::dropIfExists('course_tees');
        Schema::dropIfExists('courses');
    }
};
