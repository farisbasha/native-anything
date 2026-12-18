---
when: phase=plan|scaffold, mode=web
level: should
check: review
evidence: packs/backbone-to-react/proof/PREREG.md
---
# Before the port

- pre-port.01 List every view: its `el` (markup in the page or a `tagName`), its `events` hash, what it `listenTo`, what it `trigger`s, and who listens.
- pre-port.02 List every route and every branch of its handler (found, missing, reused, unknown action), and write a flow state for each.
- pre-port.03 List every `fetch`, `create`, `save` and `destroy`, with the URL and the moment the screen changes (before or after the server answers).
- pre-port.04 Read the server the application was written for, and give the mock its routes, status codes and shapes; add `reset` when the flow writes.
- pre-port.05 Type with real key events (`keys`, `press`) wherever a view listens to `keypress`, `keyup` or `blur`; move the focus with a real key (`press: Tab`) to fire a blur.
- pre-port.06 Note the versions of every vendored library from its file header (Backbone, Underscore, jQuery, Bootstrap, a Markdown converter) and pin the same versions of those the port keeps.
- pre-port.07 Capture the original twice at a phone and a desktop size with `--console` and open every capture before writing the state list.
