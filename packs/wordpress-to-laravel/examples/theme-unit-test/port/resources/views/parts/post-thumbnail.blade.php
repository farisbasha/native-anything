{{-- twenty_twenty_one_post_thumbnail(). GPL-2.0-or-later, see LICENSE. --}}
@php $att = $post['featured'] && ! $post['protected'] ? (\App\Wp\Site::ix()['attachments'][$post['featured']] ?? null) : null; @endphp
@if ($att)
@php $img = \App\Wp\Theme::attachmentImage($att, 'post-thumbnail', 'attachment-post-thumbnail size-post-thumbnail wp-post-image', $first, ! $singular && $lazy); @endphp
<figure class="post-thumbnail">
@if ($singular)
{!! $img !!}
@else
<a class="post-thumbnail-inner alignwide" href="{{ \App\Wp\Content::url($post['path'] ?? '/') }}" aria-hidden="true" tabindex="-1">{!! $img !!}</a>
@endif
@if ($att['caption'])
<figcaption class="wp-caption-text">{!! $att['caption'] !!}</figcaption>
@endif
</figure>
@endif
