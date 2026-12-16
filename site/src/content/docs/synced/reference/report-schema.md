---
title: Parity report schema
slug: reference/report-schema
description: "The v0 parity report format: boundary, corpus, noise floor, comparator, results, waivers. Generated from the JSON Schema."
sidebar:
  order: 2
---

Every run of rewrite-anything can write one **parity report**: a JSON file that says what was compared, how noisy the measurement is, how it was judged and what happened. Check a file with `rwa report validate <file>`. This is **schema v0 (alpha)**: it may change before 0.2.0 final.

Schema id: `https://github.com/farisbasha/rewrite-anything/blob/main/src/core/schema/parity-report.v0.json`. Top-level fields:

| Field | Type | Required | Meaning |
| --- | --- | --- | --- |
| `schema` | `"rewrite-anything/parity-report@0"` | yes |  |
| `generated` | `string` | yes | When the report was produced (ISO 8601 date or date-time). |
| `tool` | `object` | yes |  |
| `title` | `string` | yes |  |
| `mode` | `app`, `api`, `lib` | yes | Which mode produced the report. |
| `direction` | `object` | no | What was rewritten into what. |
| `boundary` | `object` | yes | The line the claim holds inside. Anything not in `covers` is NOT claimed. |
| `corpus` | `object` | yes | The inputs the comparison ran on. |
| `noiseFloor` | `object` | yes | How different the ORIGINAL is from itself between two captures. Thresholds below this are meaningless. |
| `comparators` | `array` | no | Optional: the comparators that together produced each result, when more than one decides (web to web: structure and replica pixel). `comparator` stays the combined comparator older readers know; readers that do not know `comparators` ignore it. Never changes summary.verdict. |
| `comparator` | `object` | yes |  |
| `results` | `array` | yes |  |
| `summary` | `object` | yes |  |
| `waivers` | `array` | yes | Rules that excuse a difference. Every waiver is listed here so a reader can audit it. |
| `environment` | `object` | yes |  |
| `flows` | `object` | no | Optional (rwa flows): the same Maestro flow on original and port, compared per checkpoint; summary.flowParity is flows passed over flows run. Readers that do not know it ignore it. Never changes summary.verdict. |
| `variants` | `object` | no | Optional (rwa matrix): the same screens grouped by appearance, text size and language variant. Readers that do not know it ignore it. Never changes summary.verdict. |
| `a11y` | `object` | no | Optional (rwa a11y): accessibility comparison of original and port, one result per screen with findings and fix hints. Readers that do not know it ignore it. Never changes summary.verdict. |

## A real report, shortened

The Gin to Express report committed at [examples/api-realworld](https://github.com/farisbasha/rewrite-anything/tree/main/examples/api-realworld/results/gin-vs-express), cut to two corpus items and two results:

```json
{
  "schema": "rewrite-anything/parity-report@0",
  "generated": "2026-12-15T16:36:18.239Z",
  "tool": {
    "name": "rewrite-anything",
    "version": "0.2.0-alpha.1"
  },
  "title": "RealWorld (Conduit): gin to express",
  "mode": "api",
  "direction": {
    "from": {
      "framework": "gin"
    },
    "to": {
      "framework": "express"
    }
  },
  "boundary": {
    "unit": "request (one HTTP exchange), plus logical DB table, side effect and endpoint-by-role cell",
    "covers": [
      "Status code, content type and these headers: content-type, www-authenticate, allow, location",
      "JSON bodies after normalisation (ids, timestamps, tokens, uuids, values captured per side; 0 mask and 0 ignore rule(s); float tolerance 1e-9; extra fields in NEW reported)",
      "157 corpus request(s) and 212 generated edge probe(s), replayed on both sides from a clean reset",
      "Database state after the run, through the logical mapping: tables users, articles, comments, follows, favorites, tags",
      "Access matrix: 10 endpoint(s) x roles anon, other-user, as-written"
    ],
    "excludes": [
      "Anything the corpus does not request: endpoints, roles and states that no request or generated probe reaches",
      "Live traffic capture and replay (use Diffy, Keploy or GoReplay for that; this tool replays a corpus)",
      "Performance, load and latency",
      "Streaming, websockets, file uploads and background jobs",
      "Authentication beyond headers a request carries (no OAuth dance, no browser sessions)",
      "Password-hash and token portability between the two backends",
      "Database tables that have no logical mapping in the config; only mapped tables and named checks are compared",
      "gRPC, GraphQL subscriptions and message queues"
    ]
  },
  "corpus": {
    "kind": "requests",
    "count": 385,
    "items": [
      {
        "id": "articles/01-setup-register",
        "locator": "POST /api/users"
      },
      {
        "id": "articles/02-create-article-with-tags",
        "locator": "POST /api/articles"
      }
    ]
  },
  "noiseFloor": {
    "status": "measured",
    "method": "gin was run 2 times from a clean reset with the same corpus and run id; the runs were compared with the same comparators",
    "runs": 2,
    "total": 369,
    "differing": 0,
    "note": "No request differed between runs of the original: the normalisation is sufficient for this corpus."
  },
  "comparator": {
    "id": "api-differential",
    "description": "Black-box replay of one corpus against OLD and NEW; normalised status/header/body diff, DB state diff through a logical mapping, side-effect diff, access matrix. The script decides, no model is involved. OLD is the reference.",
    "thresholds": {
      "floatTolerance": 1e-9,
      "allowExtraFields": false,
      "nullEqualsMissing": false,
      "probesPerRequest": 8,
      "noiseRuns": 1
    }
  },
  "results": [
    {
      "id": "articles/01-setup-register",
      "status": "pass",
      "iterations": 1,
      "metrics": {
        "oldStatus": 201,
        "newStatus": 201,
        "sourceExpectedStatus": 201,
        "findings": []
      }
    },
    {
      "id": "articles/02-create-article-with-tags",
      "status": "fail",
      "iterations": 1,
      "metrics": {
        "oldStatus": 201,
        "newStatus": 201,
        "sourceExpectedStatus": 201,
        "findings": [
          {
            "id": "response:articles/02-create-article-with-tags:field-added",
            "severity": "medium",
            "category": "field-added",
            "summary": "POST /api/articles: express adds field(s) `article.author.followersCount` that gin does not return"
          }
        ]
      },
      "reasons": [
        "Remove `article.author.followersCount` from the express response."
      ]
    }
  ],
  "summary": {
    "total": 385,
    "pass": 42,
    "candidate": 22,
    "close": 3,
    "fail": 318,
    "verdict": "fail"
  },
  "waivers": [],
  "environment": {
    "tools": {
      "node": "v22.12.0",
      "rewrite-anything": "0.2.0-alpha.1",
      "old": "gin (http://127.0.0.1:18081)",
      "new": "express (http://127.0.0.1:18083)"
    }
  }
}
```

The full files: [Streakly to SwiftUI](/rewrite-anything/reports/streakly-swiftui.json), [Streakly to Compose](/rewrite-anything/reports/streakly-compose.json), [Gin to Express](/rewrite-anything/reports/gin-vs-express.json), [Gin to Flask](/rewrite-anything/reports/gin-vs-flask.json).
