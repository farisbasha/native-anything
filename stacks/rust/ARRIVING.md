---
when: phase=scaffold|port|fix
evidence: test/fixtures/detect/axum/src/main.rs
---
# Rust (Axum and Actix Web): arriving (the port is Rust)

## setup.01 Bind to the PORT variable on all interfaces
- level: must
- check: G8

Read `std::env::var("PORT")` and bind `0.0.0.0` on it. Build with `cargo build --release` and run the binary.
Do: `PORT=3001 ./target/release/app`.
Don't: hard-code the original's port; both sides run at once.

## setup.02 Write paths in the syntax of the axum version
- level: must
- check: G8

axum 0.8 takes `/x/{id}`, 0.7 takes `/x/:id`; 0.8 panics at startup on a `:` segment. Actix takes `/x/{id}`.
Do: pin the axum version in `Cargo.toml` and write every path in its syntax.
Don't: copy 0.7 paths into a 0.8 port.

## setup.03 Shape rejections and the fallback like the original
- level: must
- check: G16

Axum: handle `JsonRejection` in a custom extractor and set `.fallback`. Actix: set `JsonConfig::error_handler`,
`PathConfig::error_handler` and `default_service`. Use the original's status codes and bodies.
Do: copy the shape from the original's handler or from the findings of the first run.
Don't: leave the framework's plain-text rejections where the original answers JSON.

## setup.04 Reset with the original's data
- level: must
- check: G9

The `reset` command drops the port's database, runs its migrations and loads the same seed as the original.
Do: load the seed from the original's SQL as a migration or a seed file.
Don't: seed with values that change per run.

## setup.05 Name fields with serde attributes
- level: should
- check: review

Put `#[serde(rename_all = "...")]` on every response type to match the original's keys, and `skip_serializing_if`
only where the original leaves the key out.
