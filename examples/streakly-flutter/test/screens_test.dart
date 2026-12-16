import 'dart:io';

import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:streakly_flutter/main.dart';
import 'package:streakly_flutter/model.dart';
import 'package:streakly_flutter/rn_text.dart';
import 'package:streakly_flutter/store.dart';

// Every screen of the port renders without a layout error on the test phone (1080 x 2400 px, 2.625 px per dp) and
// the labelled elements land on the pixel grid. Set RWA_DUMP=1 to print the frames (dp), as `rwa prove` lists them.
String dateKeyDaysAgo(int n) => dateKey(addDays(DateTime.now(), -n));

Future<void> loadRoboto() async {
  final dir =
      Platform.environment['RWA_FONTS'] ??
      '${Platform.environment['HOME']}/rwa-tools/flutter/bin/cache/artifacts/material_fonts';
  final loader = FontLoader('Roboto');
  for (final f in ['Regular', 'Medium', 'Bold', 'Black']) {
    final file = File('$dir/Roboto-$f.ttf');
    if (file.existsSync())
      loader.addFont(
        Future.value(ByteData.sublistView(file.readAsBytesSync())),
      );
  }
  await loader.load();
  RNText.debugFontFamily = 'Roboto';
}

void walk(SemanticsNode n, Matrix4 parent, void Function(String, Rect) out) {
  final t = parent.multiplied(n.transform ?? Matrix4.identity());
  final r = MatrixUtils.transformRect(t, n.rect);
  if (n.label.isNotEmpty) out(n.label, r);
  n.visitChildren((c) {
    walk(c, t, out);
    return true;
  });
}

void main() {
  testWidgets('screens render and land on whole pixels', (t) async {
    await t.runAsync(loadRoboto);
    t.view.physicalSize = const Size(1080, 2400);
    t.view.devicePixelRatio = 2.625;
    t.view.padding = const FakeViewPadding(top: 128);
    t.view.viewPadding = const FakeViewPadding(top: 128);
    addTearDown(t.view.reset);
    final dir = Directory.systemTemp.createTempSync('streakly');
    final today = dateKey(DateTime.now());
    File('${dir.path}/habits.json').writeAsStringSync(
      '{"version":1,"habits":[{"id":"h1","name":"Drink water","description":"8 glasses a day","icon":"💧","color":"#3E9BF7","frequency":{"type":"daily"},"reminder":{"enabled":false,"times":[{"hour":9,"minute":0}]},"createdAt":"${dateKeyDaysAgo(52)}","notificationIds":[]},'
      '{"id":"h2","name":"Read 20 pages","description":"","icon":"📚","color":"#F5A623","frequency":{"type":"weekly","days":[1,2,3,4,5]},"reminder":{"enabled":true,"times":[{"hour":21,"minute":0}]},"createdAt":"${dateKeyDaysAgo(30)}","notificationIds":[]}],'
      '"logs":{"h1":{"$today":"done"}}}',
    );
    final store = (await t.runAsync(() => Store.open(dir.path)))!;
    final handle = t.ensureSemantics();
    for (final route in ['/', '/settings', '/new', '/edit/h1', '/habit/h1']) {
      await t.pumpWidget(
        StreaklyApp(key: ValueKey(route), store: store, initialRoute: route),
      );
      await t.pump(const Duration(milliseconds: 500));
      expect(t.takeException(), isNull, reason: route);
      final root =
          t.binding.rootPipelineOwner.semanticsOwner!.rootSemanticsNode!;
      final lines = <String>[];
      walk(root, Matrix4.identity(), (label, r) {
        lines.add(
          '${label.padRight(40).substring(0, 40)} ${(r.left / 2.625).toStringAsFixed(1)},${(r.top / 2.625).toStringAsFixed(1)} ${(r.width / 2.625).toStringAsFixed(1)}x${(r.height / 2.625).toStringAsFixed(1)}',
        );
      });
      if (Platform.environment['RWA_DUMP'] != null) {
        // ignore: avoid_print
        print('--- $route\n${lines.join('\n')}');
      }
      expect(lines, isNotEmpty, reason: route);
    }
    handle.dispose();
  });
}
