// Scratch copy of the Flutter original only: keep the accessibility tree on so `uiautomator dump` (the frame check) sees every widget.
// Call it first in main(), after WidgetsFlutterBinding.ensureInitialized(). List this edit in MAPPING.md.
import 'package:flutter/semantics.dart';
import 'package:flutter/widgets.dart';

void keepSemanticsOn() {
  WidgetsFlutterBinding.ensureInitialized();
  SemanticsBinding.instance.ensureSemantics();
}
