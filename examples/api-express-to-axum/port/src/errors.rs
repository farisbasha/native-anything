//! The original's error classes and its error middleware: every error becomes `{"errors":{"body":[message]}}`,
//! 401/403/404/422 for its own classes and 500 for everything else (a TypeError, a database error, a JSON
//! syntax error), with the error's message as the body. The message texts are part of the API.

use axum::http::{header, HeaderValue, StatusCode};
use axum::response::{IntoResponse, Response};
use serde_json::{json, Value};

#[derive(Debug)]
pub enum AppError {
    /// UnauthorizedError
    Unauthorized,
    /// ForbiddenError("article") -> "You are not the author of this article"
    Forbidden(&'static str),
    /// NotFoundError(property, message) -> "<property> not found <message>"
    NotFound(&'static str, &'static str),
    /// ValidationError and its subclasses (FieldRequiredError, AlreadyTakenError): 422
    Validation(String),
    /// anything else: 500 with the message
    Internal(String),
}

pub type R<T> = Result<T, AppError>;

impl AppError {
    pub fn required(field: &str) -> Self {
        AppError::Validation(format!("{field} is required"))
    }
    pub fn taken(property: &str, message: &str) -> Self {
        AppError::Validation(format!("{property} already exists.. {message}"))
    }
    pub fn js(msg: impl Into<String>) -> Self {
        AppError::Internal(msg.into())
    }
    fn parts(&self) -> (StatusCode, String) {
        match self {
            AppError::Unauthorized => (StatusCode::UNAUTHORIZED, "You need to login first!".into()),
            AppError::Forbidden(what) => (StatusCode::FORBIDDEN, format!("You are not the author of this {what}")),
            AppError::NotFound(p, m) => (StatusCode::NOT_FOUND, format!("{p} not found {m}")),
            AppError::Validation(m) => (StatusCode::UNPROCESSABLE_ENTITY, m.clone()),
            AppError::Internal(m) => (StatusCode::INTERNAL_SERVER_ERROR, m.clone()),
        }
    }
}

impl From<sqlx::Error> for AppError {
    fn from(e: sqlx::Error) -> Self {
        match &e {
            // Sequelize names a unique violation "Validation error"; every other database error keeps Postgres' text
            sqlx::Error::Database(d) if d.code().as_deref() == Some("23505") => AppError::js("Validation error"),
            sqlx::Error::Database(d) => AppError::js(d.message().to_string()),
            _ => AppError::js(e.to_string()),
        }
    }
}

/// `res.json(value)` with Express' content type.
pub fn json(status: StatusCode, v: Value) -> Response {
    let mut r = (status, serde_json::to_string(&v).unwrap_or_default()).into_response();
    r.headers_mut()
        .insert(header::CONTENT_TYPE, HeaderValue::from_static("application/json; charset=utf-8"));
    r
}

impl IntoResponse for AppError {
    fn into_response(self) -> Response {
        let (status, msg) = self.parts();
        eprintln!("error {}: {msg}", status.as_u16());
        json(status, json!({ "errors": { "body": [msg] } }))
    }
}
