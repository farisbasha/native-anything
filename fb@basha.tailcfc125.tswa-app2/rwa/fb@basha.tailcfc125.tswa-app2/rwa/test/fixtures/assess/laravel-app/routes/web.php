<?php
Route::get('/', fn () => 'ok');
Route::post('/login', [AuthController::class, 'login']);
Route::resource('posts', PostController::class);
