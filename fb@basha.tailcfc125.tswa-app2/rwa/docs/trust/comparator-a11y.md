# Comparator conformance: a11y

Accessibility trees of original and port: labels, roles, hints, states, tree order, hit targets and text contrast; findings with fix hints. Never changes the replica verdict.

Planted defects caught: **30/30 (100%)**. False alarms: 0/35 benign probes, 0/6 clean inputs.

## Planted defects

| id | what | size | result |
|---|---|---|---|
| label-dropped | Accessible label missing (pixels identical) | one named element removed from the port tree | caught (6/6) |
| label-wrong | Accessible label says something else | one label replaced by "Item" | caught (6/6) |
| label-cleared-control | Interactive control without a name | the name of one control emptied | caught (1/1) |
| hint-dropped | Accessibility hint missing | one hint removed from the port tree | caught (1/1) |
| state-dropped | Selected / checked / disabled state not exposed | one state flag cleared in the port tree | caught (2/2) |
| order-swapped | Two elements listed in the wrong order | two named elements swapped in tree order | caught (6/6) |
| hit-target-shrunk | Tap target smaller than the minimum | one control resized to 30 x 30 | caught (1/1) |
| role-flattened | Button exposed as plain text | one control role changed to text | caught (1/1) |
| contrast-faded | Text faded toward the background | one text box blended 65 % toward its background colour (needs an original contrast of 7:1 or more) | caught (5/5) |
| hit-target-just-small | Tap target a little under the minimum | one control resized to 44 x 44 (the Android minimum is 48) | caught (1/1) |
| hint-reworded (probe) | Accessibility hint reworded | one hint changed to different words | missed (0/1) |

## Benign probes (must not fail)

| id | what | size | result |
|---|---|---|---|
| benign-case-and-spacing | Same label, different case and spacing | one label upper-cased with a doubled space | ok (6/6) |
| benign-extra-nodes | Port tree has more nodes than the original | two extra named elements in the port | ok (6/6) |
| benign-subpixel-rects | Every box moved 1 pt | 1 pt shift of every element in the port tree | ok (6/6) |
| benign-zero-width | Invisible characters in a label | a zero-width space inside one label | ok (6/6) |
| benign-contrast-above-aa | Text slightly lighter but still above WCAG AA | one text box blended 20 % toward its background colour | ok (5/5) |
| benign-inherited-small-target | Small tap target that the original has too | one control 30 x 30 in both the original and the port | ok (1/1) |
| benign-dither | Colour dither of +-2 levels on the port screenshot | deterministic noise of at most 2 levels per channel | ok (5/5) |

## Limits

- Recorded inputs: five Streakly screens on an iPhone 16 simulator (Maestro hierarchy plus screenshots) and one Android uiautomator dump used as a clean pair with itself. One app, light mode, first viewport only.
- The Maestro iOS hierarchy has no roles, traits or clickable flags, so role, heading and hit-target defects can only be planted and caught on the Android input. The iOS inputs measure labels, hints, states, tree order and contrast.
- Tree order is the order the platform lists nodes. It is not VoiceOver or TalkBack focus order, which apply their own rules; the comparator only checks that port and original agree.
- Contrast is measured from screenshot pixels (background = most common colour in the box, text = most common far colour), so it is an estimate for text drawn over flat colour; boxes over images or gradients are skipped.
- Planted edits are applied to recorded trees and pixels; they never exercise live accessibility-tree capture. Magnitudes are fixed in src/modes/app/a11y/kit.ts and never tuned to raise the catch rate.
