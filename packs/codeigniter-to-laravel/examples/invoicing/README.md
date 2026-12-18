# Web proof: an invoicing application, CodeIgniter 3 to Laravel 13

The states and what counts are fixed in [PREREG.md](../../proof/PREREG.md). The original is named there only to say what it is; its
logo and branded artwork are replaced by neutral placeholders on both sides before any capture (`orig/placeholders.txt`).

| File | What it is |
| --- | --- |
| `php/` | the one PHP 8.3 image both sides run in (pinned base image, mysqli and pdo_mysql, `libfaketime`) |
| `db.sh` | one MariaDB 11.8 per side (pinned), its clock frozen for the application's user |
| `orig/` | the original's configuration (`env.sh`, `ipconfig.sh`), its setup and seed through its own pages, the fixed keys, the placeholders |
| `build-original.sh`, `start-original.sh` | the original at its pinned commit, built with Composer and its own front-end build, set up and seeded; started on the seed |
| `build-port.sh`, `start-port.sh` | the port ([examples/api-codeigniter-to-laravel/port](../../../../examples/api-codeigniter-to-laravel/port)), shared with the API proof; it takes the original's compiled assets, language file and country names from the same pinned build |
| `reset.sh` | puts a side's database back to the seed before each capture run |
| `flow.json` | the 20 states |
