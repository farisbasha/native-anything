---
when: phase=plan|port|fix
evidence: test/fixtures/detect/axum
---
# Rust (Axum and Actix Web): leaving (the original is Rust)

Behaviour these frameworks give for free that a port drops unless you keep it. Pack rules for the pair come after these.

## keep.01 Keep extractor rejections
- level: must
- check: G16

When an extractor fails, the framework answers before the handler with a plain-text message. Axum's `Json` answers 415
without a JSON content type, 400 for bad syntax and 422 for wrong types. Actix's `JsonConfig` and `PathConfig`
decide its answers.
Do: copy status, content type and body of each probe from the original's answers.
Don't: answer with the target's JSON validation body.

## keep.02 Keep the empty 404
- level: must
- check: G16

Axum without `.fallback` and Actix without `default_service` answer an unknown route with 404 and no body.
Do: answer the same status with an empty body.
Don't: add a JSON error body the original does not send.

## keep.03 Keep serde's field names and nulls
- level: must
- check: G16

serde writes field names as declared (`snake_case`) unless `#[serde(rename_all = "camelCase")]` or `rename` says
otherwise. `None` is `null` unless `skip_serializing_if` drops the key. chrono dates are RFC 3339.
Do: read every `#[serde(...)]` attribute on response types before writing the port's serializer.
Don't: drop `null` keys or change the case of keys.

## keep.04 Keep exact path matching
- level: should
- check: review

Neither router matches `/x/` to `/x` unless `NormalizePath` (Actix) or a tower-http normalize layer (Axum) is set.

## keep.05 Keep the answer to a wrong method
- level: should
- check: review

Axum answers a known path with an unrouted method with 405. Read the original's status and `Allow` header for Actix.
