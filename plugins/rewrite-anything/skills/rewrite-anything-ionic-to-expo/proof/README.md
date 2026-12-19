# Proof

The proof of this pack is pre-registered in [PREREG.md](PREREG.md): ionic-team/ionic-conference-app (Ionic Angular 9.1,
Capacitor 8.7, MIT) against its Expo SDK 58 port on the hosted Android emulator. No report yet: the port is the next pull
request.

Status: experimental until the report is reproduced in this project's CI. See
[the style guide](https://github.com/farisbasha/rewrite-anything/blob/main/docs/packs/STYLE.md) for what each status needs.

## Result

None yet. The original against itself on the hosted emulator, as registered (runs 50427949035 light, 50427956876 dark):
12 of 12 screens pass in both appearances (noise floor of 5 captures: 100 % ink, 0 px, except one photo drawn twice), and
19 of 19 flow checkpoints in both.

## Not covered

- Everything listed under "Not compared" in PREREG.md: the map, the production web build, scrolling, swipes, search, the
  date popover and location select, toasts and alerts, external links, transitions, other languages, RTL, font scale,
  rotation, tablets, iOS, a physical phone.
