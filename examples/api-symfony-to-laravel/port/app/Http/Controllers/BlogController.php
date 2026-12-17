<?php

namespace App\Http\Controllers;

use App\Events\CommentCreated;
use App\Forms\Field;
use App\Forms\Form;
use App\Models\Comment;
use App\Models\Post;
use App\Models\Tag;
use App\Security\Security;
use App\Support\Posts;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\RedirectResponse;

/** src/Controller/BlogController.php */
class BlogController
{
    public function index(Request $request, string $_locale, int|string $page = 1)
    {
        $tag = $request->query->has('tag') ? Tag::where('name', $request->query('tag'))->first() : null;

        return response()->view('blog.index', ['paginator' => Posts::findLatest((int) $page, $tag), 'tagName' => $tag?->name]);
    }

    /** `/blog/rss.xml`, the `_format: xml` route of the same action: index.xml.twig, served as text/xml */
    public function rss(Request $request, string $_locale)
    {
        $tag = $request->query->has('tag') ? Tag::where('name', $request->query('tag'))->first() : null;

        return response()->view('blog.index-xml', ['paginator' => Posts::findLatest(1, $tag), 'tagName' => $tag?->name])
            ->header('Content-Type', 'text/xml; charset=UTF-8');
    }

    public function postShow(string $_locale, Post $slug)
    {
        return view('blog.post_show', ['post' => $slug]);
    }

    /**
     * POST only, signed-in users. The original's first argument is `#[CurrentUser] User $user`, resolved before the post:
     * a visitor who is not signed in goes to the sign-in page even for an unknown post, so the post is loaded here, after the
     * access check (routes/web.php has no binding for `postSlug`).
     */
    public function commentNew(Request $request, string $_locale, string $postSlug)
    {
        $user = Security::user(false);
        $post = Post::where('slug', $postSlug)->firstOrFail();
        $form = self::commentForm_();
        $form->handle($request);
        if ($form->submitted) {
            $content = $form->input($request, 'content');
            $form->f('content')->value = $content;
            $this->validateComment($form, $content);
        }
        if ($form->isValid()) {
            $comment = Comment::create([
                'post_id' => $post->id,
                'author_id' => $user->id,
                'content' => $form->f('content')->value,
                'published_at' => now()->format('Y-m-d H:i:s'),
            ]);
            event(new CommentCreated($comment));

            return new RedirectResponse(path('blog_post', ['slug' => $post->slug]), 303);
        }

        return response()->view('blog.comment_form_error', ['post' => $post, 'form' => $form], 422);
    }

    /** The comment form block of the post page (a sub-request in the original: `render(controller(...))`). */
    public function commentForm(Post $post): string
    {
        return view('blog._comment_form', ['post' => $post, 'form' => self::commentForm_()])->render();
    }

    public function search(Request $request, string $_locale)
    {
        return view('blog.search', ['query' => (string) $request->query('q', '')]);
    }

    /** CommentType: one textarea with a help text. */
    private static function commentForm_(): Form
    {
        return (new Form('comment'))->add('content', new Field('comment_content', 'comment[content]', 'textarea', 'label.content', help: 'help.comment_content'));
    }

    /** The constraints of src/Entity/Comment.php: NotBlank, Length(5, 10000) on the content, IsTrue on isLegitComment(). */
    private function validateComment(Form $form, ?string $content): void
    {
        $f = $form->f('content');
        $len = mb_strlen((string) $content);
        if (null === $content) {
            $f->errors[] = t('comment.blank', [], 'validators');
        } elseif ($len < 5) {
            $f->errors[] = t('comment.too_short', ['{{ limit }}' => 5, '%count%' => 5], 'validators');
        } elseif ($len > 10000) {
            $f->errors[] = t('comment.too_long', ['{{ limit }}' => 10000, '%count%' => 10000], 'validators');
        }
        if (str_contains((string) $content, '@')) {
            $form->errors[] = t('comment.is_spam', [], 'validators');
        }
    }
}
