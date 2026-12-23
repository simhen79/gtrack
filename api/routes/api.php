<?php

use App\Data\MeData;
use App\Http\Controllers\Api\BagController;
use App\Http\Controllers\Api\CatalogueController;
use App\Http\Controllers\Api\EmailCodeController;
use App\Http\Controllers\Api\GenerationsController;
use App\Http\Controllers\Api\GoogleController;
use App\Http\Controllers\Api\PracticeGroundsController;
use App\Http\Controllers\Api\PracticeSessionsController;
use App\Http\Controllers\Api\SessionItemsController;
use App\Http\Controllers\Api\UnplannedSessionsController;
use App\Http\Controllers\Api\WeeklyPlansController;
use App\Http\Controllers\CourseSearchController;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Route;

Route::post('/login/code', [EmailCodeController::class, 'send']);
Route::post('/login', [EmailCodeController::class, 'verify'])->middleware('throttle:10,1');
Route::post('/login/google', [GoogleController::class, 'store'])->middleware('throttle:10,1');

Route::middleware('auth:sanctum')->group(function () {
    Route::get('/me', fn (Request $request) => MeData::fromUser($request->user()));
    Route::post('/logout', [EmailCodeController::class, 'destroy']);
    Route::get('/bag', [BagController::class, 'show']);
    Route::put('/bag', [BagController::class, 'update']);
    Route::get('/courses', [CourseSearchController::class, 'index']);
    Route::get('/catalogue', [CatalogueController::class, 'index'])->middleware('can:catalogue.read');
    Route::apiResource('practice-grounds', PracticeGroundsController::class)->except('destroy')->names('api.practice-grounds');
    Route::post('/practice-grounds/{practice_ground}/archive', [PracticeGroundsController::class, 'archive']);
    Route::post('/practice-grounds/{practice_ground}/restore', [PracticeGroundsController::class, 'restore']);
    Route::get('/unplanned-sessions/setup', [UnplannedSessionsController::class, 'setup']);
    Route::get('/unplanned-sessions/split', [UnplannedSessionsController::class, 'split']);
    Route::post('/unplanned-sessions', [UnplannedSessionsController::class, 'store']);
    Route::get('/generations/{generation}', [GenerationsController::class, 'show']);
    Route::get('/weekly-plan', [WeeklyPlansController::class, 'show']);
    Route::post('/weekly-plan/rebuild', [WeeklyPlansController::class, 'rebuild']);
    Route::post('/weekly-plans/preview', [WeeklyPlansController::class, 'preview']);
    Route::post('/weekly-plans', [WeeklyPlansController::class, 'store']);
    Route::get('/practice-sessions/{practice_session}', [PracticeSessionsController::class, 'show']);
    Route::post('/practice-sessions/{practice_session}/start', [PracticeSessionsController::class, 'start']);
    Route::put('/practice-sessions/{practice_session}/snapshot', [PracticeSessionsController::class, 'snapshot']);
    Route::put('/practice-sessions/{practice_session}/note', [PracticeSessionsController::class, 'note']);
    Route::scopeBindings()->group(function () {
        Route::get('/practice-sessions/{practice_session}/items/{item}/alternatives', [SessionItemsController::class, 'alternatives']);
        Route::put('/practice-sessions/{practice_session}/items/{item}', [SessionItemsController::class, 'update']);
    });
});
