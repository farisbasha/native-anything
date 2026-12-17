# Web proof: Symfony Demo application, Symfony 7.4 to Laravel 13

Status: **port written, first hosted runs pending**. The states and what counts are fixed in [PREREG.md](PREREG.md).

| File | What it is |
| --- | --- |
| `php/` | the one PHP 8.3 image both sides run in (pinned base images, ICU, `libfaketime`) |
| `build-original.sh`, `start-original.sh` | the original at its pinned commit, built with Composer in that image; started on a fresh copy of its data |
| `build-port.sh`, `start-port.sh` | the port ([examples/api-symfony-to-laravel/port](../../../../examples/api-symfony-to-laravel/port)), shared with the API proof; it takes the original's compiled front-end, icons and catalogues from the same pinned build |
| `flow.json` | the 27 states |
