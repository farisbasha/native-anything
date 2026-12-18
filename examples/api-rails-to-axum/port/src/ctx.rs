//! What a controller action sees: `params` (parsed when first read, as in Rails, so a token check can answer before a
//! bad body), `doorkeeper_token`, `current_user`, `doorkeeper_authorize!`, and `requires!` / `optional!` of
//! `Api::V3::ApplicationController`.

use crate::db::{self, Conn};
use crate::models;
use crate::rails::{gi, gs, is_null, parameter_missing, to_i, Row, E, R};
use serde_json::Value;

pub struct Ctx {
    pub method: String,
    pub authorization: Option<String>,
    query: Option<String>,
    content_type: String,
    body: Vec<u8>,
    route: Vec<(String, String)>,
    params: Option<Row>,
    token: Option<Option<Row>>,
    user: Option<Option<Row>>,
}

/// `values: 1..150` or `values: %w[ios android]`.
pub enum Values {
    Range(i64, i64),
    List(&'static [&'static str]),
}

impl Ctx {
    pub fn new(method: String, authorization: Option<String>, query: Option<String>, content_type: String, body: Vec<u8>, route: Vec<(String, String)>) -> Ctx {
        Ctx { method, authorization, query, content_type, body, route, params: None, token: None, user: None }
    }

    pub fn params(&mut self) -> R<&mut Row> {
        if self.params.is_none() {
            self.params = Some(crate::params::build(self.query.as_deref(), &self.content_type, &self.body, &self.route)?);
        }
        Ok(self.params.as_mut().expect("params"))
    }

    pub fn param(&mut self, k: &str) -> R<Option<Value>> {
        Ok(self.params()?.get(k).cloned())
    }

    /// `Doorkeeper.config.access_token_methods`: a Bearer header, then the `access_token` and `bearer_token` parameters.
    fn token_string(&mut self) -> R<Option<String>> {
        if let Some(h) = &self.authorization {
            if h.len() >= 7 && h[..7].eq_ignore_ascii_case("bearer ") {
                return Ok(Some(h[7..].to_string()));
            }
        }
        for k in ["access_token", "bearer_token"] {
            if let Some(Value::String(s)) = self.params()?.get(k) {
                if !s.is_empty() {
                    return Ok(Some(s.clone()));
                }
            }
        }
        Ok(None)
    }

    /// `doorkeeper_token`: the stored token, whatever its state.
    pub async fn doorkeeper_token(&mut self, c: &mut Conn) -> R<Option<Row>> {
        if let Some(t) = &self.token {
            return Ok(t.clone());
        }
        let t = match self.token_string()? {
            Some(s) => db::one(c, "select * from oauth_access_tokens where token = $1", vec![db::s(&s)]).await?,
            None => None,
        };
        self.token = Some(t.clone());
        Ok(t)
    }

    /// `current_user`: the token's owner, without checking the token (outside `doorkeeper_authorize!`).
    pub async fn current_user(&mut self, c: &mut Conn) -> R<Option<Row>> {
        if let Some(u) = &self.user {
            return Ok(u.clone());
        }
        let t = self.doorkeeper_token(c).await?;
        let u = match t.and_then(|t| gi(&t, "resource_owner_id")) {
            Some(id) => models::find_user_by_id(c, id).await?,
            None => None,
        };
        self.user = Some(u.clone());
        Ok(u)
    }

    /// `doorkeeper_authorize!`
    pub async fn authorize(&mut self, c: &mut Conn) -> R<Row> {
        let t = self.doorkeeper_token(c).await?;
        let reason = match &t {
            None => Some("The access token is invalid"),
            Some(t) if !is_null(t, "revoked_at") => Some("The access token was revoked"),
            Some(t) if expired(t) => Some("The access token expired"),
            Some(t) if !gs(t, "scopes").unwrap_or_default().split(' ').any(|s| s == "all") => Some("The access token is invalid"),
            _ => None,
        };
        if let Some(r) = reason {
            return Err(E::Unauthorized(r.into()));
        }
        self.current_user(c).await?.ok_or_else(|| E::Server("token without user".into()))
    }

    /// `requires!`
    pub fn requires(&mut self, name: &str, values: Option<Values>) -> R<()> {
        if !self.params()?.contains_key(name) {
            return Err(parameter_missing(name));
        }
        self.check_values(name, values)
    }

    /// `optional!`: check the values when present, then `params[name] ||= default`.
    pub fn optional(&mut self, name: &str, default: Option<Value>, values: Option<Values>) -> R<()> {
        if self.params()?.contains_key(name) {
            self.check_values(name, values)?;
        }
        let p = self.params()?;
        let unset = matches!(p.get(name), None | Some(Value::Null) | Some(Value::Bool(false)));
        if unset {
            match default {
                Some(d) => {
                    p.insert(name.to_string(), d);
                }
                None => {
                    p.remove(name);
                }
            }
        }
        Ok(())
    }

    fn check_values(&mut self, name: &str, values: Option<Values>) -> R<()> {
        let Some(values) = values else { return Ok(()) };
        let v = self.params()?.get(name).cloned();
        let list: Vec<Value> = match &values {
            Values::Range(a, b) => (*a..=*b).map(Value::from).collect(),
            Values::List(l) => l.iter().map(|s| Value::String(s.to_string())).collect(),
        };
        if let Some(v) = &v {
            if list.iter().any(|x| x == v) {
                return Ok(());
            }
        }
        let n = to_i(v.as_ref())?;
        if list.iter().any(|x| x.as_i64() == Some(n)) {
            return Ok(());
        }
        let shown = match values {
            Values::Range(a, b) => format!("{a}..{b}"),
            Values::List(l) => format!("[{}]", l.iter().map(|s| serde_json::to_string(s).unwrap_or_default()).collect::<Vec<_>>().join(", ")),
        };
        Err(E::ParamMissing(format!("param is missing or the value is empty or invalid: param: {name} value only allowed in: {shown}")))
    }
}

fn expired(t: &Row) -> bool {
    let Some(exp) = gi(t, "expires_in") else { return false };
    let Some(created) = gs(t, "created_at").and_then(|s| chrono::NaiveDateTime::parse_from_str(&s, "%Y-%m-%d %H:%M:%S%.f").ok()) else {
        return false;
    };
    created + chrono::Duration::seconds(exp) <= chrono::Utc::now().naive_utc()
}
