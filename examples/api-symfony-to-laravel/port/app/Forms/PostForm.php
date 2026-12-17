<?php

namespace App\Forms;

use App\Models\Post;
use App\Models\Tag;
use Illuminate\Http\Request;
use Symfony\Component\String\Slugger\AsciiSlugger;

/**
 * src/Form/PostType.php with the constraints of src/Entity/Post.php. Field by field: title (NotBlank, the slug made from it must
 * be unique: post.slug_unique on the title), summary (NotBlank post.blank_summary, Length max 255), content (NotBlank
 * post.blank_content, Length min 10 post.too_short_content), publishedAt (the date-time picker, pattern "yyyy-MM-dd HH:mm"),
 * tags (a comma-separated list, at most 4: post.too_many_tags).
 */
final class PostForm
{
    private const DATE_PATTERN = 'yyyy-MM-dd HH:mm';

    public Form $form;
    /** @var list<string> */
    public array $tagNames = [];
    public ?\DateTimeImmutable $publishedAt = null;

    public function __construct(public Post $post)
    {
        $f = new Form('post');
        $f->add('title', new Field('post_title', 'post[title]', 'text', 'label.title', attr: ['autofocus' => 'autofocus'], value: $post->title));
        $f->add('summary', new Field('post_summary', 'post[summary]', 'textarea', 'label.summary', help: 'help.post_summary', value: $post->summary));
        $f->add('content', new Field('post_content', 'post[content]', 'textarea', 'label.content', attr: ['rows' => 20], help: 'help.post_content', value: $post->content));
        $f->add('publishedAt', new Field('post_publishedAt', 'post[publishedAt]', 'datetime', 'label.published_at', attr: ['data-input' => 'data-input'], help: 'help.post_publication',
            value: $post->published_at ? self::formatter()->format($post->published_at) : null));
        $f->add('tags', new Field('post_tags', 'post[tags]', 'tags', 'label.tags', required: false,
            value: $post->exists ? $post->tags->pluck('name')->implode(',') : null));
        $this->form = $f;
    }

    /**
     * Submit and validate. Throws \TypeError on an empty date, like the original (Post::setPublishedAt() takes a non-null
     * DateTimeImmutable), which the application answers with its 500 page.
     */
    public function handle(Request $request): bool
    {
        $f = $this->form;
        if (! $f->handle($request)) {
            return false;
        }
        $title = $f->input($request, 'title');
        $summary = $f->input($request, 'summary');
        $content = $f->input($request, 'content');
        $date = $f->input($request, 'publishedAt');
        $tags = $f->input($request, 'tags');
        $f->f('title')->value = $title;
        $f->f('summary')->value = $summary;
        $f->f('content')->value = $content;
        $f->f('publishedAt')->value = $date;
        $f->f('tags')->value = $tags;

        // view -> model: the date (a transformation failure is a field error and skips that field's constraints)
        $dateValid = true;
        if (null !== $date) {
            $parsed = self::formatter()->parse($date);
            if (false === $parsed) {
                $f->f('publishedAt')->errors[] = t('Please enter a valid date and time.', [], 'validators');
                $dateValid = false;
            } else {
                $this->publishedAt = (new \DateTimeImmutable('@'.$parsed))->setTimezone(new \DateTimeZone('UTC'));
            }
        }
        $this->tagNames = null === $tags ? [] : array_values(array_filter(array_unique(array_map('trim', explode(',', $tags))), fn ($t) => '' !== $t));

        // the model is written while the form is submitted: an empty date fails in the setter, as in the original
        $this->post->title = $title;
        $this->post->summary = $summary;
        $this->post->content = $content;
        if ($dateValid) {
            $this->setPublishedAt($this->publishedAt);
        }
        if (! $this->post->exists && null === $this->post->slug && null !== $title) {
            $this->post->slug = (string) (new AsciiSlugger())->slug($title)->lower();
        }

        // constraints of the entity
        if (null === $title) {
            $f->f('title')->errors[] = t('This value should not be blank.', [], 'validators');
        } elseif (Post::where('slug', $this->post->slug)->where('id', '!=', $this->post->id ?? 0)->exists()) {
            $f->f('title')->errors[] = t('post.slug_unique', [], 'validators');
        }
        if (null === $summary) {
            $f->f('summary')->errors[] = t('post.blank_summary', [], 'validators');
        } elseif (mb_strlen($summary) > 255) {
            $f->f('summary')->errors[] = t('This value is too long. It should have {{ limit }} character or less.|This value is too long. It should have {{ limit }} characters or less.', ['{{ limit }}' => 255, '{{ value }}' => '"'.$summary.'"', '%count%' => 255], 'validators');
        }
        if (null === $content) {
            $f->f('content')->errors[] = t('post.blank_content', [], 'validators');
        } elseif (mb_strlen($content) < 10) {
            $f->f('content')->errors[] = t('post.too_short_content', ['{{ limit }}' => 10, '%count%' => 10], 'validators');
        }
        if (count($this->tagNames) > 4) {
            $f->f('tags')->errors[] = t('post.too_many_tags', ['{{ limit }}' => 4, '%count%' => 4], 'validators');
        }

        return true;
    }

    private function setPublishedAt(?\DateTimeImmutable $date): void
    {
        if (null === $date) {
            throw new \TypeError('Expected argument of type "DateTimeImmutable", "null" given at property path "publishedAt".');
        }
        $this->post->published_at = $date;
    }

    /** Store the post, its new tags and the post-tag links. */
    public function save(): void
    {
        $this->post->save();
        $ids = [];
        foreach ($this->tagNames as $name) {
            $ids[] = Tag::firstOrCreate(['name' => $name])->id;
        }
        $this->post->tags()->sync($ids);
    }

    private static function formatter(): \IntlDateFormatter
    {
        $f = new \IntlDateFormatter('en', \IntlDateFormatter::NONE, \IntlDateFormatter::NONE, 'UTC', \IntlDateFormatter::GREGORIAN, self::DATE_PATTERN);
        $f->setLenient(false);

        return $f;
    }
}
