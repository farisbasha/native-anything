# Licence of the sample

The original is [TonyMckes/conduit-realworld-example-app](https://github.com/TonyMckes/conduit-realworld-example-app)
at commit `5e127d8569b300e0a21dc2c20ea680da4967b1aa`, MIT licence (the licence text is in that repository and in
`examples/api-express-to-hono/port/LICENSE-original`). It implements the RealWorld ("Conduit") API.

The port in `examples/api-express-to-hono/port` keeps the original's models, helpers and config files unchanged
and rewrites the HTTP layer for Hono (hono 4, @hono/node-server, both MIT). It is MIT licensed under the same terms. The RealWorld specification and
its Bruno collection (gothinkster/realworld) have no clear licence; they are cloned at run time from a pinned commit
and are not copied into this repository.
