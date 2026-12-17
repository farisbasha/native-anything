---
when: phase=plan|scaffold, mode=web
level: should
check: review
evidence: packs/jquery-to-react/proof/PREREG.md
---
# Before the port

- pre-port.01 List every plugin the page loads and which elements it is applied to; note each plugin's version from its file header.
- pre-port.02 List every handler (`.on`, `.bind`, `.click`, inline `onclick`) with its event and element, and write a flow state for each one a person can trigger.
- pre-port.03 Type with real key events (`keys`) wherever a handler listens to the keyboard.
- pre-port.04 Find the state that lives only in the DOM (field values, `hidden`, rows of a plugin's table) and name where each piece goes in the port.
- pre-port.05 Capture the original twice at a phone and a desktop size with `--console`; a backend that keeps what the flow writes is reset before each run, and a state that differs from itself (an animated picture, a timer) is noted in PREREG before the port.
- pre-port.06 Third-party brands in the original (logos, names) are not stored in the repository: fetch them from the pinned commit at build time.
- pre-port.07 Photographs of people in the original are replaced, on both sides and before each capture, by neutral pictures of the same file name, pixel size and format, pinned by hash; the pinned original is never edited.
