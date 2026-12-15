---
type: feature
---
**`express-to-fastify` pack (verified)** and its example `examples/api-express-to-fastify`: the RealWorld backend as
Express 5 + Sequelize + Postgres and as a Fastify 5 port. 436 of 436 items pass in a hosted CI run (noise floor 0 of
419; one visible waiver for 22 requests the original itself cannot serve). The first run scored 357 of 385 with 6 low
findings and one cause (Fastify's built-in text/plain parser).
