<?php

namespace App\Providers;

use App\Events\CommentCreated;
use App\Listeners\NotifyPostAuthor;
use App\Models\Post;
use App\Policies\PostPolicy;
use App\Support\Context;
use Illuminate\Support\Facades\Event;
use Illuminate\Support\Facades\Gate;
use Illuminate\Support\ServiceProvider;

class AppServiceProvider extends ServiceProvider
{
    public function register(): void
    {
        $this->app->scoped(Context::class);
        $this->app->resolving('view.engine.resolver', function ($resolver) {
            $resolver->register('blade', fn () => new \App\View\KeepWhitespaceEngine($this->app->make('blade.compiler'), $this->app->make('files')));
        });
    }

    public function boot(): void
    {
        Gate::policy(Post::class, PostPolicy::class);
        Event::listen(CommentCreated::class, NotifyPostAuthor::class);
        // the first view of a request is the page template (the layout renders after it): the "Show code" panel shows it
        \Illuminate\Support\Facades\View::composer('*', function ($view) {
            Context::get()->view = Context::get()->view ?: $view->name();
        });
    }
}
