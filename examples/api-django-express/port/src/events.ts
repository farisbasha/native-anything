import nodemailer from 'nodemailer';
import { config } from './config.js';
import type { ArticleRow, CommentRow, UserRow } from './models.js';

/**
 * Side effects (the fixture patch, helpers/effects.py). They run inside the request, after the database write,
 * and a failure is a 500: `send_mail(...)` raises on an SMTP error and `urlopen(...)` on a non-2xx answer.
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
    // effects.author_followed
    async authorFollowed(author, follower) {
      await mailer.send(
        author.email,
        `${follower.username} is now following you`,
        `Hi ${author.username},\n\n${follower.username} is now following you.\n`,
      );
    },
    // effects.comment_posted: authors are not told about their own comments
    async commentPosted(comment, article, articleAuthor, commenter) {
      if (articleAuthor.id === comment.author_id) return;
      await mailer.send(
        articleAuthor.email,
        `New comment on "${article.title}"`,
        `Hi ${articleAuthor.username},\n\n${commenter.username} commented on "${article.title}":\n\n${comment.content}`,
      );
    },
    // effects.article_published
    async articlePublished(article, author) {
      if (!webhookUrl) return;
      const res = await fetch(webhookUrl, {
        method: 'POST',
        headers: { 'content-type': 'application/json', accept: 'application/json' },
        body: JSON.stringify({ event: 'article.published', slug: article.slug, title: article.title, author: author.username }),
        signal: AbortSignal.timeout(3000),
      });
      if (!res.ok) throw new Error(`webhook answered ${res.status}`);
    },
  };
}
