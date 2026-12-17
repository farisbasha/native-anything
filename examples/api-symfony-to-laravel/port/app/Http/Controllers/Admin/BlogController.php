<?php

namespace App\Http\Controllers\Admin;

use App\Forms\PostForm;
use App\Models\Post;
use App\Security\Csrf;
use App\Security\Security;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\RedirectResponse;
use Symfony\Component\HttpKernel\Exception\AccessDeniedHttpException;

/** src/Controller/Admin/BlogController.php: every action needs ROLE_ADMIN (routes/web.php, `granted`). */
class BlogController
{
    public function index(string $_locale)
    {
        $user = Security::user(false);
        $posts = Post::where('author_id', $user->id)->orderBy('published_at', 'desc')->get();

        return view('admin.blog.index', ['posts' => $posts]);
    }

    public function new(Request $request, string $_locale)
    {
        $post = new Post();
        $post->author_id = Security::user(false)->id;
        $post->published_at = now()->toImmutable();
        $form = new PostForm($post);
        if ($form->handle($request) && $form->form->isValid()) {
            $form->save();
            add_flash('success', 'post.created_successfully');
            if (null !== $form->form->input($request, 'saveAndCreateNew') || $request->request->has('post') && array_key_exists('saveAndCreateNew', (array) $request->request->all('post'))) {
                return new RedirectResponse(path('admin_post_new'), 303);
            }

            return new RedirectResponse(path('admin_post_index'), 303);
        }

        return response()->view('admin.blog.new', ['post' => $post, 'form' => $form->form], $form->form->submitted ? 422 : 200);
    }

    public function show(string $_locale, Post $id)
    {
        if (! Security::isGranted('show', $id)) {
            throw new AccessDeniedHttpException('Posts can only be shown to their authors.');
        }

        return view('admin.blog.show', ['post' => $id]);
    }

    public function edit(Request $request, string $_locale, Post $id)
    {
        $post = $id->load('tags');
        $form = new PostForm($post);
        if ($form->handle($request) && $form->form->isValid()) {
            $form->save();
            add_flash('success', 'post.updated_successfully');

            return new RedirectResponse(path('admin_post_edit', ['id' => $post->id]), 303);
        }

        return response()->view('admin.blog.edit', ['post' => $post, 'form' => $form->form], $form->form->submitted ? 422 : 200);
    }

    public function delete(Request $request, string $_locale, Post $id)
    {
        if (! Csrf::isValid('delete', $request->request->get('token'), $request)) {
            return new RedirectResponse(path('admin_post_index'), 303);
        }
        $id->tags()->detach();
        $id->comments()->delete();
        $id->delete();
        add_flash('success', 'post.deleted_successfully');

        return new RedirectResponse(path('admin_post_index'), 303);
    }
}
