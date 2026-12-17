---
when: phase=port|fix, area=views
level: must
check: G16
evidence: proof/PORT-LOG.md
---
# PHP views to Blade, byte for byte

| id | CodeIgniter 3 | Laravel | Why |
|---|---|---|---|
| view.01 | `<?php echo x; ?>` at the end of a line prints no newline (PHP eats one after `?>`) | join the next line to the echo (`{!! x !!}        </button>`); keep `@if`, `@foreach`, `@php` on their own lines (their compiled `?>` eats the newline as before) | Blade's compiled echo keeps the newline (log 9). |
| view.02 | a comment-free template | no `{{-- --}}` line where the original has none; one `@php` form per file; `<?php endif; ?>` right after a word character | Blade comments leave their newline; `@php(` swallows up to the next `@endphp`; `\B@` does not compile after a letter (log 10). |
| view.03 | `$this->mdl_x` resolved by name, `$this->session->__get()`, models loaded onto the controller by HMVC `load->module()` | pass the model objects and `userdata()` into the view explicitly | The first complete run answered 500 on 26 pages for these three (log 11). |
| view.04 | `$this->load->view()` keeps every variable for the views after it; `Layout::buffer()` renders partials first, in order | `@include` with the including view's variables, the buffered partials rendered in the original's order | Same values on every scoped page (log 12). |
| view.05 | Laravel left-trims a rendered view | the Blade engine without the trim (`stacks/laravel/ARRIVING.md` setup.06, `../../../examples/api-codeigniter-to-laravel/port/app/View/KeepWhitespaceEngine.php`) | Applied from the start: no difference found (log 9). |

Evidence: [PORT-LOG.md](../proof/PORT-LOG.md) entries 9 to 12.
