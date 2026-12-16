# Licence of the sample

The sample is [c4ffein/realworld-django-ninja](https://github.com/c4ffein/realworld-django-ninja), pinned at
commit `33b88f1` ("chore: realworld update"), licence MIT (Copyright (c) 2021 RealWorld). Licence text:
<https://github.com/c4ffein/realworld-django-ninja/blob/33b88f1/LICENSE>.

This repository contains, under its own MIT licence:

- a patch against that commit (`examples/api-django-express/django-patches/0001-side-effects.patch`), which keeps
  the upstream licence for the lines it touches;
- the Express port, written for this project, in `examples/api-django-express/express`.

The original source is not vendored: the rig clones it at the pinned commit. The RealWorld request collection is
read from [realworld-apps/realworld](https://github.com/realworld-apps/realworld) at run time and not copied here.
