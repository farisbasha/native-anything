<?php

use App\Http\Controllers\Admin\BlogController as AdminBlog;
use App\Http\Controllers\BlogController;
use App\Http\Controllers\HomeController;
use App\Http\Controllers\LiveComponentController;
use App\Http\Controllers\SecurityController;
use App\Http\Controllers\UserController;
use Illuminate\Support\Facades\Route;

/*
 * The original's routes (config/routes.yaml and the #[Route] attributes of src/Controller), with the same names, paths, HTTP
 * methods and requirements. `{_locale}` is limited to the enabled locales (framework.enabled_locales); `{page}` and `{id}` are
 * positive integers (Requirement::POSITIVE_INT); `{slug}` is an ASCII slug (Requirement::ASCII_SLUG).
 * Route defaults carry what Symfony expressed with attributes: `smaxage` (#[Cache]), `granted` and `granted_too` (#[IsGranted]).
 */
$locales = implode('|', config('demo.locales'));
$positiveInt = '[1-9][0-9]*';
$slug = '[A-Za-z0-9]+(?:-[A-Za-z0-9]+)*';

Route::get('/', [HomeController::class, 'index'])->name('homepage_default')->defaults('_locale', 'en');
Route::get('/{_locale}', [HomeController::class, 'index'])->name('homepage')->where('_locale', $locales);
Route::get('/logout', [SecurityController::class, 'logout'])->name('_logout_main')->defaults('_locale', 'en');

Route::prefix('{_locale}')->where(['_locale' => $locales])->group(function () use ($positiveInt, $slug) {
    Route::get('/blog/', [BlogController::class, 'index'])->name('blog_index')->defaults('page', '1')->defaults('smaxage', 10);
    Route::get('/blog/rss.xml', [BlogController::class, 'rss'])->name('blog_rss')->defaults('page', '1')->defaults('smaxage', 10);
    Route::get('/blog/page/{page}', [BlogController::class, 'index'])->name('blog_index_paginated')->where('page', $positiveInt)->defaults('smaxage', 10);
    Route::get('/blog/posts/{slug}', [BlogController::class, 'postShow'])->name('blog_post')->where('slug', $slug);
    Route::post('/blog/comment/{postSlug}/new', [BlogController::class, 'commentNew'])->name('comment_new')->where('postSlug', $slug)
        ->defaults('granted', 'IS_AUTHENTICATED');
    Route::get('/blog/search', [BlogController::class, 'search'])->name('blog_search');
    Route::match(['GET', 'POST'], '/login', [SecurityController::class, 'login'])->name('security_login');
    Route::post('/_components/{_live_component}', [LiveComponentController::class, 'render'])->name('ux_live_component');

    Route::prefix('admin/post')->group(function () use ($positiveInt) {
        Route::get('/', [AdminBlog::class, 'index'])->name('admin_post_index')->defaults('granted', 'ROLE_ADMIN');
        Route::match(['GET', 'POST'], '/new', [AdminBlog::class, 'new'])->name('admin_post_new')->defaults('granted', 'ROLE_ADMIN');
        Route::get('/{id}', [AdminBlog::class, 'show'])->name('admin_post_show')->where('id', $positiveInt)->defaults('granted', 'ROLE_ADMIN');
        Route::match(['GET', 'POST'], '/{id}/edit', [AdminBlog::class, 'edit'])->name('admin_post_edit')->where('id', $positiveInt)
            ->defaults('granted', 'ROLE_ADMIN')->defaults('granted_too', 'edit@id')->defaults('granted_message', 'Posts can only be edited by their authors.');
        Route::post('/{id}/delete', [AdminBlog::class, 'delete'])->name('admin_post_delete')->where('id', $positiveInt)
            ->defaults('granted', 'ROLE_ADMIN')->defaults('granted_too', 'delete@id');
    });

    Route::prefix('profile')->group(function () {
        Route::match(['GET', 'POST'], '/edit', [UserController::class, 'edit'])->name('user_edit')->defaults('granted', 'ROLE_USER');
        Route::match(['GET', 'POST'], '/change-password', [UserController::class, 'changePassword'])->name('user_change_password')
            ->defaults('granted', 'ROLE_USER');
    });
});

// `{slug:post}`, `{id:post}`, `#[MapEntity(mapping: ['postSlug' => 'slug'])]`: the entity is loaded before access checks, 404 if missing
Route::bind('slug', fn (string $v) => \App\Models\Post::where('slug', $v)->firstOrFail());
Route::bind('postSlug', fn (string $v) => \App\Models\Post::where('slug', $v)->firstOrFail());
Route::bind('id', fn (string $v) => \App\Models\Post::findOrFail((int) $v));
