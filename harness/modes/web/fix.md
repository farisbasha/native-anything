---
when: phase=fix, mode=web
---
# Web mode: fix

## web.fix.01 Look for text node shape first
- level: should
- check: review

A difference of a few pixels inside a line of text is often text split into different nodes. Chrome shapes each text node separately: keep text and the spaces around a link in the same nodes as the original's template.

## web.fix.02 Keep accessible names the same
- level: must
- check: `rwa web compare <orig> <port>` reports no role or name difference

Match each control's name and role to the original's, including names a wrapper gives by accident.
Do: keep a link a link and its text the same.
Don't: turn a link into a button with a click handler.
Why: the structural tree reads names and roles.

## web.fix.03 Keep component, class and route names
- level: should
- check: review

Keep the original's component names, class names and routes. Fix the port's markup, not the shared CSS.

## web.fix.04 Seed one defect when you doubt the check
- level: should
- check: review

Change one word in a copy of the port and confirm the compare fails that state. Remove the change before proving again.
