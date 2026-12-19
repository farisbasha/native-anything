// The side effects of the proof's fixture patch (helpers/effects.py): mail over SMTP and a webhook POST. They run
// inside the request, after the database write, and a failure is Django's 500 page with the row already stored:
// `send_mail` raises on an SMTP error and `urlopen` on an answer that is not 2xx (effects.*).
package main

import (
	"bytes"
	"encoding/json"
	"fmt"
	"mime"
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

// sendMail is `send_mail(subject, text, None, [to])` with DEFAULT_FROM_EMAIL as the sender: plain text, UTF-8.
// Django's SMTP backend without EMAIL_USE_TLS and EMAIL_HOST_USER never sends STARTTLS or AUTH, so the port drives
// net/smtp's Client itself: smtp.SendMail would switch to TLS whenever the server offers STARTTLS (effects.02).
func sendMail(to, subject, text string) error {
	from := env("MAIL_FROM", "Conduit <conduit@example.test>")
	envelope := from
	if a, err := mail.ParseAddress(from); err == nil {
		envelope = a.Address
	}
	var msg bytes.Buffer
	fmt.Fprintf(&msg, "Subject: %s\r\n", mime.BEncoding.Encode("utf-8", subject))
	fmt.Fprintf(&msg, "From: %s\r\nTo: %s\r\n", from, to)
	msg.WriteString("MIME-Version: 1.0\r\nContent-Type: text/plain; charset=\"utf-8\"\r\nContent-Transfer-Encoding: 8bit\r\n\r\n")
	msg.WriteString(strings.ReplaceAll(strings.ReplaceAll(text, "\r\n", "\n"), "\n", "\r\n"))
	addr := net.JoinHostPort(env("MAIL_HOST", "127.0.0.1"), env("MAIL_PORT", "25"))
	conn, err := net.DialTimeout("tcp", addr, 10*time.Second)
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
	if err := c.Mail(envelope); err != nil { // Mail sends EHLO first
		return err
	}
	if err := c.Rcpt(to); err != nil {
		return err
	}
	w, err := c.Data()
	if err != nil {
		return err
	}
	if _, err := w.Write(msg.Bytes()); err != nil {
		return err
	}
	if err := w.Close(); err != nil {
		return err
	}
	return c.Quit()
}

// authorFollowed is `author_followed(author, follower)`.
func authorFollowed(author, follower *User) error {
	return sendMail(author.Email, follower.Username+" is now following you",
		"Hi "+author.Username+",\n\n"+follower.Username+" is now following you.\n")
}

// commentPosted is `comment_posted(comment)`: the article's author is not told about their own comment.
func commentPosted(owner, commenter *User, title, content string) error {
	if owner.ID == commenter.ID {
		return nil
	}
	return sendMail(owner.Email, `New comment on "`+title+`"`,
		"Hi "+owner.Username+",\n\n"+commenter.Username+` commented on "`+title+"\":\n\n"+content)
}

var webhookClient = &http.Client{Timeout: 3 * time.Second}

// articlePublished is `article_published(article)`: a JSON POST to WEBHOOK_URL; none set, nothing is sent.
func articlePublished(slug, title, author string) error {
	url := env("WEBHOOK_URL", "")
	if url == "" {
		return nil
	}
	body, err := json.Marshal(map[string]string{"event": "article.published", "slug": slug, "title": title, "author": author})
	if err != nil {
		return err
	}
	req, err := http.NewRequest(http.MethodPost, url, bytes.NewReader(body))
	if err != nil {
		return err
	}
	req.Header.Set("Content-Type", "application/json")
	req.Header.Set("Accept", "application/json")
	res, err := webhookClient.Do(req)
	if err != nil {
		return err
	}
	defer res.Body.Close()
	if res.StatusCode < 200 || res.StatusCode > 299 {
		return fmt.Errorf("webhook answered %d", res.StatusCode)
	}
	return nil
}
