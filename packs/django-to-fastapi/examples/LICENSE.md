# Licence of the sample

The original is [c4ffein/realworld-django-ninja](https://github.com/c4ffein/realworld-django-ninja) at commit
`33b88f12b9d1b67bf26c330d5d293478fc97d797`, MIT licence (Copyright (c) 2021 RealWorld; the licence text is in that
repository and in `examples/api-django-to-fastapi/port/LICENSE-original`). It implements the RealWorld ("Conduit") API.

This repository contains, under its own MIT licence:

- a patch against that commit (`examples/api-django-to-fastapi/django-patches/0001-side-effects.patch`), which keeps the
  upstream licence for the lines it touches and only adds mail, a webhook and a soft delete for comments (the original
  has none, so the proof would have nothing to compare for them). Apart from that patch the original is untouched;
- the FastAPI port, written for this project, in `examples/api-django-to-fastapi/port`.

The original source is not vendored: the rig clones it at the pinned commit. The RealWorld request collection
(gothinkster/realworld) has no clear licence; it is cloned at run time from a pinned commit and not copied here.
