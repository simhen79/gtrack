<?php

use App\Http\Controllers\AccountController;
use App\Http\Controllers\Admin\BaselinesController;
use App\Http\Controllers\Admin\CatalogueController;
use App\Http\Controllers\Admin\CoursesController;
use App\Http\Controllers\Admin\DraftsController;
use App\Http\Controllers\Admin\DrillsController;
use App\Http\Controllers\Admin\GamesController;
use App\Http\Controllers\Admin\LlmUsageController;
use App\Http\Controllers\Admin\StartingLevelsController;
use App\Http\Controllers\Admin\UsersController;
use App\Http\Controllers\Auth\EmailCodeController;
use App\Http\Controllers\Auth\GoogleController;
use App\Http\Controllers\BagController;
use App\Http\Controllers\CourseSearchController;
use App\Http\Controllers\FallbackHandicapController;
use App\Http\Controllers\HomeController;
use App\Http\Controllers\PracticeController;
use App\Http\Controllers\PracticeGroundsController;
use App\Http\Controllers\PracticeSessionsController;
use App\Http\Controllers\RoundsController;
use App\Http\Controllers\SettingsController;
use App\Http\Controllers\TrendsController;
use Illuminate\Support\Facades\Route;

Route::middleware(['auth', 'golfer.settings'])->group(function () {
    Route::get('/', [HomeController::class, 'index']);
    Route::get('/settings', [SettingsController::class, 'index'])->name('settings');
    Route::put('/settings/baseline', [SettingsController::class, 'updateBaseline']);
    Route::get('/settings/bag', [BagController::class, 'edit']);
    Route::put('/settings/bag', [BagController::class, 'update']);
    Route::get('/settings/google', [GoogleController::class, 'link']);
    Route::get('/settings/google/callback', [GoogleController::class, 'linkCallback']);
    Route::resource('rounds', RoundsController::class);
    Route::get('/courses', [CourseSearchController::class, 'index']);
    Route::get('/trends', [TrendsController::class, 'index']);
    Route::resource('practice-grounds', PracticeGroundsController::class)->except('show', 'destroy');
    Route::post('/practice-grounds/{practice_ground}/archive', [PracticeGroundsController::class, 'archive'])->name('practice-grounds.archive');
    Route::post('/practice-grounds/{practice_ground}/restore', [PracticeGroundsController::class, 'restore'])->name('practice-grounds.restore');
    Route::get('/practice', [PracticeController::class, 'index'])->name('practice');
    Route::post('/practice/weekly-plans/preview', [PracticeController::class, 'preview'])->name('practice.preview');
    Route::post('/practice/weekly-plans', [PracticeController::class, 'store'])->name('practice.store');
    Route::post('/practice/weekly-plan/rebuild', [PracticeController::class, 'rebuild'])->name('practice.rebuild');
    Route::get('/practice-sessions/{practice_session}', [PracticeSessionsController::class, 'show'])->name('practice-sessions.show');
    Route::post('/practice-sessions/{practice_session}/abandon', [PracticeSessionsController::class, 'abandon'])->name('practice-sessions.abandon');
});

Route::middleware('auth')->group(function () {
    Route::get('/settings/handicap', [FallbackHandicapController::class, 'edit']);
    Route::post('/settings/handicap', [FallbackHandicapController::class, 'store']);
    Route::delete('/settings/account', [AccountController::class, 'destroy']);
});

Route::middleware('guest')->group(function () {
    Route::get('/login', [EmailCodeController::class, 'create'])->name('login');
    Route::post('/login/code', [EmailCodeController::class, 'send']);
    Route::get('/login/code', [EmailCodeController::class, 'show'])->name('login.code');
    Route::post('/login', [EmailCodeController::class, 'verify'])->middleware('throttle:10,1');
});

// Not guest-only: a phone's sign-in browser may share cookies with a signed-in web session.
Route::get('/auth/google', [GoogleController::class, 'redirect']);
Route::get('/auth/google/callback', [GoogleController::class, 'callback']);

Route::post('/logout', [EmailCodeController::class, 'destroy'])->middleware('auth')->name('logout');

Route::middleware(['auth', 'golfer.settings', 'can:users.manage'])->prefix('admin')->name('admin.')->group(function () {
    Route::get('/users', [UsersController::class, 'index'])->name('users.index');
    Route::post('/users', [UsersController::class, 'store'])->name('users.store');
    Route::post('/users/{user}/invite', [UsersController::class, 'resendInvite'])->name('users.invite');
    Route::put('/users/{user}/roles', [UsersController::class, 'updateRoles'])->name('users.roles');
    Route::post('/users/{user}/disable', [UsersController::class, 'disable'])->name('users.disable');
    Route::post('/users/{user}/enable', [UsersController::class, 'enable'])->name('users.enable');
});

Route::middleware(['auth', 'golfer.settings', 'can:catalogue.write'])->prefix('admin')->name('admin.')->group(function () {
    Route::get('/catalogue', [CatalogueController::class, 'index'])->name('catalogue');
    Route::get('/drills/create', [DrillsController::class, 'create'])->name('drills.create');
    Route::post('/drills', [DrillsController::class, 'store'])->name('drills.store');
    Route::get('/drills/{drill}/edit', [DrillsController::class, 'edit'])->name('drills.edit');
    Route::put('/drills/{drill}', [DrillsController::class, 'update'])->name('drills.update');
    Route::post('/drills/{drill}/retire', [DrillsController::class, 'retire'])->name('drills.retire');
    Route::get('/games/create', [GamesController::class, 'create'])->name('games.create');
    Route::post('/games', [GamesController::class, 'store'])->name('games.store');
    Route::get('/games/{game}/edit', [GamesController::class, 'edit'])->name('games.edit');
    Route::put('/games/{game}', [GamesController::class, 'update'])->name('games.update');
    Route::post('/games/{game}/retire', [GamesController::class, 'retire'])->name('games.retire');
    Route::get('/starting-levels', [StartingLevelsController::class, 'edit'])->name('starting-levels');
    Route::put('/starting-levels', [StartingLevelsController::class, 'update'])->name('starting-levels.update');
});

Route::middleware(['auth', 'golfer.settings', 'can:drafts.manage'])->prefix('admin')->name('admin.')->group(function () {
    Route::get('/drafts/create', [DraftsController::class, 'create'])->name('drafts.create');
    Route::post('/drafts', [DraftsController::class, 'store'])->name('drafts.store');
    Route::post('/drafts/{draft}/approve', [DraftsController::class, 'approve'])->name('drafts.approve');
    Route::delete('/drafts/{draft}', [DraftsController::class, 'destroy'])->name('drafts.destroy');
});

Route::middleware(['auth', 'golfer.settings', 'can:usage.read_all'])->prefix('admin')->name('admin.')->group(function () {
    Route::get('/llm-usage', [LlmUsageController::class, 'index'])->name('llm-usage');
    Route::put('/llm-usage/{user}', [LlmUsageController::class, 'update'])->middleware('can:users.manage')->name('llm-usage.update');
});

Route::middleware(['auth', 'golfer.settings', 'can:courses.manage'])->prefix('admin')->name('admin.')->group(function () {
    Route::get('/courses', [CoursesController::class, 'index'])->name('courses.index');
    Route::get('/courses/create', [CoursesController::class, 'index'])->name('courses.create');
    Route::post('/courses', [CoursesController::class, 'store'])->name('courses.store');
    Route::post('/courses/spellings', [CoursesController::class, 'mapSpelling'])->name('courses.spellings');
    Route::put('/courses/{course}', [CoursesController::class, 'update'])->name('courses.update');
    Route::delete('/courses/{course}', [CoursesController::class, 'destroy'])->name('courses.destroy');
});

Route::middleware(['auth', 'golfer.settings', 'can:baselines.manage'])->prefix('admin')->name('admin.')->group(function () {
    Route::get('/baselines', [BaselinesController::class, 'index'])->name('baselines.index');
    Route::get('/baselines/create', [BaselinesController::class, 'index'])->name('baselines.create');
    Route::post('/baselines', [BaselinesController::class, 'store'])->name('baselines.store');
    Route::put('/baselines/{baseline}', [BaselinesController::class, 'update'])->name('baselines.update');
    Route::post('/baselines/{baseline}/move', [BaselinesController::class, 'move'])->name('baselines.move');
    Route::post('/baselines/{baseline}/retire', [BaselinesController::class, 'retire'])->name('baselines.retire');
    Route::post('/baselines/{baseline}/default', [BaselinesController::class, 'makeDefault'])->name('baselines.default');
    Route::delete('/baselines/{baseline}', [BaselinesController::class, 'destroy'])->name('baselines.destroy');
});
