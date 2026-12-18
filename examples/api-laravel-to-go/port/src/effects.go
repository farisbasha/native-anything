package main

// The side effects of the proof's fixture patch (`laravel-patches/0001-side-effects.patch`): two mails over SMTP and
// a webhook POST, run inside the request on the `sync` queue after the write; a failure is the request's 500 (rules
// effects.01 to effects.04). The texts are the Blade views `resources/views/emails/*.blade.php`.

import (
	"bytes"
	"context"
	"encoding/base64"
	"fmt"
	"net"
	"net/http"
	"net/mail"
	"net/smtp"
	"os"
	"strings"
	"time"
)

func env(k, d string) string {
	if v, ok := os.LookupEnv(k); ok {
		return v
	}
	return d
}

func headerWord(s string) string {
	for i := 0; i < len(s); i++ {
		if s[i] >= 0x80 {
			return "=?utf-8?b?" + base64.StdEncoding.EncodeToString([]byte(s)) + "?="
		}
	}
	return s
}

// sendMail sends one text mail. A refused or failed delivery is an exception in the original.
func sendMail(to, subject, text string) error {
	from := env("MAIL_FROM", "Conduit <conduit@example.test>")
	addr, err := mail.ParseAddress(from)
	if err != nil {
		return err
	}
	host := net.JoinHostPort(env("MAIL_HOST", "127.0.0.1"), env("MAIL_PORT", "25"))
	conn, err := net.DialTimeout("tcp", host, 10*time.Second)
	if err != nil {
		return err
	}
	_ = conn.SetDeadline(time.Now().Add(10 * time.Second))
	c, err := smtp.NewClient(conn, env("MAIL_HOST", "127.0.0.1"))
	if err != nil {
		conn.Close()
		return err
	}
	defer c.Close()
	if err := c.Hello("localhost"); err != nil {
		return err
	}
	if err := c.Mail(addr.Address); err != nil {
		return err
	}
	if err := c.Rcpt(to); err != nil {
		return err
	}
	w, err := c.Data()
	if err != nil {
		return err
	}
	body := strings.ReplaceAll(text, "\r\n", "\n")
	if !strings.HasSuffix(body, "\n") {
		body += "\n"
	}
	msg := fmt.Sprintf("Subject: %s\r\nFrom: %s\r\nTo: %s\r\nContent-Type: text/plain; charset=\"utf-8\"\r\n"+
		"Content-Transfer-Encoding: 8bit\r\nMIME-Version: 1.0\r\n\r\n%s",
		headerWord(subject), from, to, strings.ReplaceAll(body, "\n", "\r\n"))
	if _, err := w.Write([]byte(msg)); err != nil {
		return err
	}
	if err := w.Close(); err != nil {
		return err
	}
	return c.Quit()
}

// e is Blade's `{{ }}`: `htmlspecialchars($value, ENT_QUOTES, 'UTF-8', true)`.
func e(s string) string { return bladeEscape.Replace(s) }

var bladeEscape = strings.NewReplacer("&", "&amp;", "<", "&lt;", ">", "&gt;", `"`, "&quot;", "'", "&#039;")

// authorFollowed is `SendNewFollowerMail` with `NewFollowerMail`, to the followed author.
func authorFollowed(authorEmail, author, follower string) error {
	return sendMail(authorEmail, follower+" is now following you",
		fmt.Sprintf("Hi %s,\n\n%s is now following you.\n", e(author), e(follower)))
}

// commentPosted is `NewCommentMail` to the article's author (the listener skips the author's own comments).
func commentPosted(ownerEmail, owner, commenter, title, body string) error {
	return sendMail(ownerEmail, `New comment on "`+title+`"`,
		fmt.Sprintf("Hi %s,\n\n%s commented on \"%s\":\n\n%s\n", e(owner), e(commenter), e(title), e(body)))
}

var webhookClient = &http.Client{Timeout: 3 * time.Second}

// articlePublished is `PostArticleWebhook`: `Http::timeout(3)->post(WEBHOOK_URL, [...])`; with no URL nothing is
// sent. Laravel's client throws only when the connection fails or times out, not for a 4xx or 5xx answer.
func articlePublished(ctx context.Context, slug, title, author string) error {
	u := env("WEBHOOK_URL", "")
	if u == "" {
		return nil
	}
	payload := phpEncode(obj("event", "article.published", "slug", slug, "title", title, "author", author))
	req, err := http.NewRequestWithContext(ctx, http.MethodPost, u, bytes.NewReader(payload))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Accept", "application/json")
	res, err := webhookClient.Do(req)
	if err != nil {
		return err
	}
	return res.Body.Close()
}
