//! PostgreSQL access: rows as maps (the API's views read columns by name, as ActiveRecord does), timestamps as text
//! with microseconds (the fragment cache versions are made of them), the original's schema (`db/schema.rb`, the tables
//! the API touches) and the time Rails writes.

use crate::rails::{Row, R};
use chrono::NaiveDateTime;
use serde_json::{Map, Value};
use sqlx_core::column::Column;
use sqlx_core::query::query;
use sqlx_core::row::Row as _;
use sqlx_core::type_info::TypeInfo;
use sqlx_postgres::{PgConnection, PgRow};

pub const SCHEMA: &str = include_str!("schema.sql");

pub type Conn = PgConnection;

/// A bound value. Every parameter is typed, so each call says which column type it fills.
pub enum B {
    I(Option<i64>),
    S(Option<String>),
    Bo(Option<bool>),
    T(NaiveDateTime),
    Ia(Vec<i32>),
    Sa(Vec<String>),
}

/// Time as Rails writes it into a `timestamp` column: UTC, microseconds.
pub fn now() -> NaiveDateTime {
    let n = chrono::Utc::now().naive_utc();
    use chrono::Timelike;
    n.with_nanosecond(n.nanosecond() / 1000 * 1000).unwrap_or(n)
}

fn cell(r: &PgRow, i: usize) -> Value {
    let ty = r.columns()[i].type_info().name().to_string();
    match ty.as_str() {
        "INT2" | "INT4" => r.try_get::<Option<i32>, _>(i).ok().flatten().map(|v| Value::from(v as i64)).unwrap_or(Value::Null),
        "INT8" => r.try_get::<Option<i64>, _>(i).ok().flatten().map(Value::from).unwrap_or(Value::Null),
        "BOOL" => r.try_get::<Option<bool>, _>(i).ok().flatten().map(Value::from).unwrap_or(Value::Null),
        "TIMESTAMP" => r
            .try_get::<Option<NaiveDateTime>, _>(i)
            .ok()
            .flatten()
            .map(|t| Value::String(t.format("%Y-%m-%d %H:%M:%S%.6f").to_string()))
            .unwrap_or(Value::Null),
        "INT4[]" => r
            .try_get::<Option<Vec<i32>>, _>(i)
            .ok()
            .flatten()
            .map(|a| Value::Array(a.into_iter().map(|x| Value::from(x as i64)).collect()))
            .unwrap_or(Value::Null),
        _ => r.try_get::<Option<String>, _>(i).ok().flatten().map(Value::String).unwrap_or(Value::Null),
    }
}

fn row(r: &PgRow) -> Row {
    let mut m = Map::new();
    for (i, c) in r.columns().iter().enumerate() {
        m.insert(c.name().to_string(), cell(r, i));
    }
    m
}

/// One statement, its rows as maps.
pub async fn q(c: &mut Conn, sql: &str, binds: Vec<B>) -> R<Vec<Row>> {
    let mut qr = query(sql);
    for b in binds {
        qr = match b {
            B::I(v) => qr.bind(v),
            B::S(v) => qr.bind(v),
            B::Bo(v) => qr.bind(v),
            B::T(v) => qr.bind(v),
            B::Ia(v) => qr.bind(v),
            B::Sa(v) => qr.bind(v),
        };
    }
    Ok(qr.fetch_all(&mut *c).await?.iter().map(row).collect())
}

pub async fn one(c: &mut Conn, sql: &str, binds: Vec<B>) -> R<Option<Row>> {
    Ok(q(c, sql, binds).await?.into_iter().next())
}

pub fn i(v: i64) -> B {
    B::I(Some(v))
}
pub fn s(v: &str) -> B {
    B::S(Some(v.to_string()))
}
