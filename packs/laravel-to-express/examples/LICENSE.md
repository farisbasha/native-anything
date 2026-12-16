# Licence of the sample

The sample is [f1amy/laravel-realworld-example-app](https://github.com/f1amy/laravel-realworld-example-app),
pinned at commit `c14fb83` (3 Sep 2023), licence MIT (Copyright (c) 2021 f1amy). Licence text:
<https://github.com/f1amy/laravel-realworld-example-app/blob/c14fb83/LICENSE>.

This repository contains, under its own MIT licence:

- a patch against that commit (`examples/api-laravel-express/laravel-patches/0001-side-effects.patch`),
  which keeps the upstream licence for the lines it touches;
- the Express port, written for this project, in `examples/api-laravel-express/express`.

The original source is not vendored: the rig clones it at the pinned commit. The RealWorld request
collection is read from [realworld-apps/realworld](https://github.com/realworld-apps/realworld) at run time
and not copied here.
