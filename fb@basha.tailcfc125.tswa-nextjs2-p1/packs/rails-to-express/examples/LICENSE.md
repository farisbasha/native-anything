# Licence of the sample

The sample is [ruby-china/ruby-china](https://github.com/ruby-china/ruby-china), pinned at commit
`0bad08a46d205544af189fa53d1b70a2b32a1e20` (Ruby China, Rails 8.0.3), licence MIT (Copyright (c) 2021 Ruby China).
Licence text: <https://github.com/ruby-china/ruby-china/blob/0bad08a46d205544af189fa53d1b70a2b32a1e20/LICENSE>.

This repository contains, under its own MIT licence:

- two one-line patches against that commit (`examples/api-rails-to-express/patches`), which keep the upstream licence
  for the lines they touch;
- the Express port, written for this project, in `examples/api-rails-to-express/port`. It carries the four error pages of
  the original (`public/*.html`) and a copy of the licence (`LICENSE-original`), as the MIT licence asks.

The original source is not vendored: the rig clones it at the pinned commit.
