<?php

namespace App\Providers;

use App\Ci\Ci;
use App\View\KeepWhitespaceEngine;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->scoped(Ci::class);
        // PHP views keep a page's leading whitespace; Laravel's PhpEngine trims it (stacks/laravel ARRIVING setup.06)
        $this->app->resolving('view.engine.resolver', function ($resolver) {
            $resolver->register('blade', fn () => new KeepWhitespaceEngine($this->app->make('blade.compiler'), $this->app->make('files')));
        });
    }
}
