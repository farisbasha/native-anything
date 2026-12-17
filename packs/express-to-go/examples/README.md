# Example

The sample port is `examples/api-express-to-go` in the rewrite-anything repository: the RealWorld backend on Express 5,
Sequelize 6 and Postgres, and its Go port (net/http, pgx, sqlc, log/slog). The folder holds the rig (`rig/`), the proof
config, the port, and the committed report. The same original and shared requests back `express-to-fastify`,
`express-to-hono` and `express-to-nestjs`, so the ports can be read side by side. Licence: see [LICENSE.md](LICENSE.md).
