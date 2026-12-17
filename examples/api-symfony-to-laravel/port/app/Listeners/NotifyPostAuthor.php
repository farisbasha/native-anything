<?php

namespace App\Listeners;

use App\Events\CommentCreated;
use Illuminate\Support\Facades\Mail;

/** src/EventSubscriber/CommentNotificationSubscriber.php: the post's author gets an e-mail with a link to the new comment. */
final class NotifyPostAuthor
{
    public function handle(CommentCreated $event): void
    {
        $comment = $event->comment;
        $post = $comment->post;
        $link = url_abs('blog_post', ['slug' => $post->slug]).'#comment_'.$comment->id;
        $subject = t('notification.comment_created');
        $body = t('notification.comment_created.description', ['title' => $post->title, 'link' => $link]);
        Mail::html($body, function ($m) use ($post, $subject) {
            $m->from(config('demo.email_sender'))->to($post->author->email)->subject($subject);
        });
    }
}
