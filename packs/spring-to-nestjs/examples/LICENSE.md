# Licence of the sample

The original is [gothinkster/spring-boot-realworld-example-app](https://github.com/gothinkster/spring-boot-realworld-example-app)
at commit `ee17e31aafe733d98c4853c8b9a74d7f2f6c924a`, MIT licence, copyright (c) 2022 Aisensiy (the licence text is
in that repository and in `examples/api-spring-to-nestjs/port/LICENSE-original`). It implements the RealWorld
("Conduit") API with Spring Boot 2.6.3, MyBatis and SQLite.

The port in `examples/api-spring-to-nestjs/port` is a NestJS rewrite of the REST part of the original: the SQL and the
schema are copied from it, the rest is new code. It is MIT licensed under the same terms. The RealWorld specification
and its Bruno collection (gothinkster/realworld) have no clear licence; they are cloned at run time from a pinned
commit and are not copied into this repository.
