# Seventh sample: limits known before the run

Written with [the pre-registration](../../packs/react-web-to-expo/proof/taskify/PREREG.md), before the port. Kept from the porting agent: it says where the pack is silent.

- The pack has no rule for a web font, an icon set, a date field or a blurred backdrop. It does have one for dialogs (`mappings/routing.md`:
  draw them as an overlay in the same screen). I saw these while choosing the sample and **left the pack as it is**: a rule added now would be
  written for this sample.
- The checker was written by the same lane that chose this sample. The look check was designed before the sample was chosen. The colour scheme,
  corners, pressed toggles and blurred backdrops were changed after this sample's web pre-check; each removes a finding a faithful port could not avoid.
- Not measured: iOS, dark mode, behaviour beyond the scripted flows, shadows, blur, gradients, rings and outlines (the selected project colour is
  an outline), font family, the empty date field's own text, text hidden behind another view, animation, a release build.
- Launches: in one check run on the harness, the retry fired three times (guarita-log, run 49974892378) and each retry came up. The cause is not known; the
  stale UI dump found afterwards may have been part of it.
