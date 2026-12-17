# RealWorld backend in Go

Go port of the `backend/` of TonyMckes/conduit-realworld-example-app (Express 5, Sequelize, Postgres), written for
rewrite-anything's API proof. Standard library net/http, pgx and sqlc, log/slog. It reads the original's environment
(`DEV_DB_USERNAME`, `DEV_DB_PASSWORD`, `DEV_DB_NAME`, `DEV_DB_HOSTNAME`, `JWT_KEY`, `PORT`) and creates the same schema.

`go test ./...` runs the unit tests; after a change to `src/store/queries.sql` run `sqlc generate` (sqlc 1.31).
MIT; the original's notice is in `LICENSE-original`.
