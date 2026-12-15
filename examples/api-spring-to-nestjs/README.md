# RealWorld (Conduit): Spring Boot to NestJS

Status: work in progress, first hosted run pending. The numbers will be written here from a committed report.

The original is [gothinkster/spring-boot-realworld-example-app](https://github.com/gothinkster/spring-boot-realworld-example-app)
(Spring Boot 2.6.3, Java 11, MyBatis, SQLite, MIT) at the commit in `pins.env`. The port in `port/` is NestJS 11 on Node 22
with `node:sqlite`. Only the REST API is in the proof boundary; the original's GraphQL endpoint (`/graphql`, DGS) is not ported
and not tested.
