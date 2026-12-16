import nodemailer from 'nodemailer';
import { config } from './config.js';
import type { ArticleRow, CommentRow, UserRow } from './models.js';

/**
 * Side effects. Laravel: Events + Listeners (app/Listeners), Mailables (app/Mail), `Http::post`.
 * They ran synchronously inside the request (QUEUE_CONNECTION=sync) and an exception failed the request
 * (500), so they are awaited here too.
 */
export interface Mailer {
  send(to: string, subject: string, text: string): Promise<void>;
}

export function smtpMailer(): Mailer {
  const transport = nodemailer.createTransport({
    host: config.mail.host,
    port: config.mail.port,
    secure: false,
    ignoreTLS: true,
  });
  return {
    async send(to, subject, text) {
      await transport.sendMail({ from: config.mail.from, to, subject, text });
    },
  };
}

export interface Events {
  authorFollowed(author: UserRow, follower: UserRow): Promise<void>;
  commentPosted(comment: CommentRow, article: ArticleRow, articleAuthor: UserRow, commenter: UserRow): Promise<void>;
  articlePublished(article: ArticleRow, author: UserRow): Promise<void>;
}

export function createEvents(mailer: Mailer, webhookUrl: string): Events {
  return {
    // Listeners/SendNewFollowerMail + Mail/NewFollowerMail
    async authorFollowed(author, follower) {
      await mailer.send(
        author.email,
        `${follower.username} is now following you`,
        `Hi ${author.username},\n\n${follower.username} is now following you.\n`,
      );
    },
    // Listeners/SendNewCommentMail: authors are not told about their own comments
    async commentPosted(comment, article, articleAuthor, commenter) {
      if (articleAuthor.id === comment.author_id) return;
      await mailer.send(
        articleAuthor.email,
        `New comment on "${article.title}"`,
        `Hi ${articleAuthor.username},\n\n${commenter.username} commented on "${article.title}":\n\n${comment.body}`,
      );
    },
    // Listeners/PostArticleWebhook (queued listener on the sync driver)
    async articlePublished(article, author) {
      if (!webhookUrl) return;
      const res = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ event: 'article.published', slug: article.slug, title: article.title, author: author.username }),
        signal: AbortSignal.timeout(3000),
      });
      void res;
    },
  };
}
