//! The side effects of the proof's fixture patch (`laravel-patches/0001-side-effects.patch`): two mails over SMTP and a
//! webhook POST, run inside the request on the `sync` queue, after the write. Their texts are the Blade views
//! `resources/views/emails/*.blade.php`, where `{{ }}` escapes with `htmlspecialchars`.

use serde_json::{json, Value};
use std::time::Duration;
use tokio::io::{AsyncBufReadExt, AsyncReadExt, AsyncWriteExt, BufReader};
use tokio::net::TcpStream;

fn env(k: &str, d: &str) -> String {
    std::env::var(k).unwrap_or_else(|_| d.to_string())
}

async fn reply(r: &mut BufReader<TcpStream>) -> Result<u16, String> {
    // a reply may span lines `250-...`; the last line has a space after the code
    loop {
        let mut line = String::new();
        if r.read_line(&mut line).await.map_err(|e| e.to_string())? == 0 {
            return Err("connection closed".into());
        }
        if line.len() < 4 || line.as_bytes()[3] != b'-' {
            return line.get(..3).and_then(|c| c.parse().ok()).ok_or_else(|| format!("bad reply {line:?}"));
        }
    }
}

async fn command(r: &mut BufReader<TcpStream>, line: &str, ok: &[u16]) -> Result<(), String> {
    r.get_mut().write_all(format!("{line}\r\n").as_bytes()).await.map_err(|e| e.to_string())?;
    let code = reply(r).await?;
    if ok.contains(&code) { Ok(()) } else { Err(format!("{line}: {code}")) }
}

fn header_word(s: &str) -> String {
    use base64::Engine;
    if s.is_ascii() { s.to_string() } else { format!("=?utf-8?b?{}?=", base64::engine::general_purpose::STANDARD.encode(s)) }
}

/// One text mail: EHLO, MAIL, RCPT, DATA. A refused or failed delivery is an exception in the original (500).
pub async fn send_mail(to: &str, subject: &str, text: &str) -> Result<(), String> {
    let from_header = env("MAIL_FROM", "Conduit <conduit@example.test>");
    let from_addr = from_header.split('<').nth(1).and_then(|x| x.split('>').next()).unwrap_or(&from_header).to_string();
    let addr = format!("{}:{}", env("MAIL_HOST", "127.0.0.1"), env("MAIL_PORT", "25"));
    let io = async {
        let mut r = BufReader::new(TcpStream::connect(&addr).await.map_err(|e| e.to_string())?);
        if reply(&mut r).await? != 220 {
            return Err("no greeting".into());
        }
        command(&mut r, "EHLO localhost", &[250]).await?;
        command(&mut r, &format!("MAIL FROM:<{from_addr}>"), &[250]).await?;
        command(&mut r, &format!("RCPT TO:<{to}>"), &[250, 251]).await?;
        command(&mut r, "DATA", &[354]).await?;
        let mut body = text.replace("\r\n", "\n");
        if !body.ends_with('\n') {
            body.push('\n');
        }
        let body: String = body
            .split('\n')
            .map(|l| if l.starts_with('.') { format!(".{l}") } else { l.to_string() })
            .collect::<Vec<_>>()
            .join("\r\n");
        let msg = format!(
            "Subject: {}\r\nFrom: {from_header}\r\nTo: {to}\r\nContent-Type: text/plain; charset=\"utf-8\"\r\nContent-Transfer-Encoding: 8bit\r\nMIME-Version: 1.0\r\n\r\n{body}.\r\n",
            header_word(subject)
        );
        r.get_mut().write_all(msg.as_bytes()).await.map_err(|e| e.to_string())?;
        if reply(&mut r).await? != 250 {
            return Err("message refused".into());
        }
        let _ = command(&mut r, "QUIT", &[221]).await;
        Ok(())
    };
    tokio::time::timeout(Duration::from_secs(10), io).await.map_err(|_| "smtp timeout".to_string())?
}

/// Blade's `{{ }}`: `htmlspecialchars($value, ENT_QUOTES, 'UTF-8', true)`.
pub fn e(s: &str) -> String {
    s.replace('&', "&amp;").replace('<', "&lt;").replace('>', "&gt;").replace('"', "&quot;").replace('\'', "&#039;")
}

/// `NewFollowerMail` to the followed author.
pub async fn author_followed(author_email: &str, author: &str, follower: &str) -> Result<(), String> {
    send_mail(author_email, &format!("{follower} is now following you"), &format!("Hi {},\n\n{} is now following you.\n", e(author), e(follower))).await
}

/// `NewCommentMail` to the article's author (the listener skips the author's own comments).
pub async fn comment_posted(owner_email: &str, owner: &str, commenter: &str, title: &str, body: &str) -> Result<(), String> {
    send_mail(
        owner_email,
        &format!("New comment on \"{title}\""),
        &format!("Hi {},\n\n{} commented on \"{}\":\n\n{}\n", e(owner), e(commenter), e(title), e(body)),
    )
    .await
}

/// `PostArticleWebhook`: `Http::timeout(3)->post(WEBHOOK_URL, [...])`; none set: nothing is sent. Laravel's client does
/// not throw for a non-2xx answer, only when the connection fails or times out.
pub async fn article_published(slug: &str, title: &str, author: &str) -> Result<(), String> {
    let url = env("WEBHOOK_URL", "");
    if url.is_empty() {
        return Ok(());
    }
    let payload: Value = json!({ "event": "article.published", "slug": slug, "title": title, "author": author });
    let rest = url.strip_prefix("http://").ok_or("only http:// webhooks")?;
    let (hostport, path) = match rest.find('/') {
        Some(i) => (&rest[..i], &rest[i..]),
        None => (rest, "/"),
    };
    let hostport = if hostport.contains(':') { hostport.to_string() } else { format!("{hostport}:80") };
    let body = payload.to_string();
    let io = async {
        let mut s = TcpStream::connect(&hostport).await.map_err(|e| e.to_string())?;
        let req = format!(
            "POST {path} HTTP/1.1\r\nHost: {hostport}\r\nContent-Type: application/json\r\nAccept: application/json\r\nContent-Length: {}\r\nConnection: close\r\n\r\n{body}",
            body.len()
        );
        s.write_all(req.as_bytes()).await.map_err(|e| e.to_string())?;
        let mut resp = Vec::new();
        s.read_to_end(&mut resp).await.map_err(|e| e.to_string())?;
        let head = String::from_utf8_lossy(&resp);
        head.split_whitespace().nth(1).and_then(|c| c.parse::<u16>().ok()).ok_or("no status")?;
        Ok(())
    };
    tokio::time::timeout(Duration::from_secs(3), io).await.map_err(|_| "webhook timeout".to_string())?
}
