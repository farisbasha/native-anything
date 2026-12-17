//! The original's `verifyToken` route middleware, as an Axum extractor. No Authorization header: no user (the
//! handler decides). A header: its second space-separated word is the token, whatever the scheme.

use crate::db::{user_where, where_eq, User, USER_COLS_NO_EMAIL};
use crate::errors::AppError;
use crate::jwt;
use crate::AppState;
use axum::extract::FromRequestParts;
use axum::http::request::Parts;
use serde_json::Value;

#[derive(Clone, Debug)]
pub struct LoggedUser {
    /// loaded without the email column, as the original did
    pub user: User,
    pub token: String,
    /// the email claim of the token (what GET /api/user answers as `email`)
    pub token_email: Option<Value>,
}

pub struct MaybeUser(pub Option<LoggedUser>);

impl FromRequestParts<AppState> for MaybeUser {
    type Rejection = AppError;
    async fn from_request_parts(parts: &mut Parts, st: &AppState) -> Result<Self, AppError> {
        let Some(h) = parts.headers.get("authorization") else { return Ok(MaybeUser(None)) };
        let h = String::from_utf8_lossy(h.as_bytes()).into_owned();
        if h.is_empty() {
            return Ok(MaybeUser(None));
        }
        let token = h.split(' ').nth(1).unwrap_or("");
        if token.is_empty() {
            return Err(AppError::js("Token missing or malformed"));
        }
        let payload = jwt::verify(token).map_err(AppError::js)?;
        let email = match &payload {
            Value::Object(m) => m.get("email").cloned(),
            _ => None,
        };
        let cond = where_eq(r#""User"."email""#, "email", email.as_ref())?;
        let user = user_where(&st.db, USER_COLS_NO_EMAIL, &cond).await?;
        let Some(user) = user else { return Err(AppError::NotFound("User", "")) };
        Ok(MaybeUser(Some(LoggedUser { user, token: token.to_string(), token_email: email })))
    }
}
