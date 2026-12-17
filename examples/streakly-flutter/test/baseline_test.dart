import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/rendering.dart';
import 'package:flutter/services.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:streakly_flutter/rn_text.dart';

// RNText draws Flutter text with its baseline on the pixel row React Native uses (`baseline` px below the top of the
// box, from the `textBox` channel). SkParagraph rounds a line's baseline to a whole logical pixel when it draws the glyphs
// (skparagraph TextLine.cpp), so without compensation text at 35/37 px lands 1 px low and at 40/42/45 px 1 px high on
// a 2.625 px/dp phone: the Streakly Settings defect of android-proof run 49854046830. Needs Roboto (RWA_FONTS or the
// Flutter SDK's material_fonts); skipped without it.
const dpr = 2.625;

String? robotoDir() {
  final dir =
      Platform.environment['RWA_FONTS'] ??
      '${Platform.environment['FLUTTER_ROOT'] ?? '${Platform.environment['HOME']}/rwa-tools/flutter'}/bin/cache/artifacts/material_fonts';
  return File('$dir/Roboto-Bold.ttf').existsSync() ? dir : null;
}

void main() {
  final dir = robotoDir();
  testWidgets('Flutter-drawn text sits on RN\'s baseline at every size', (
    tester,
  ) async {
    final loader = FontLoader('Roboto');
    for (final f in ['Regular', 'Medium', 'Bold']) {
      loader.addFont(
        Future.value(
          ByteData.sublistView(File('$dir/Roboto-$f.ttf').readAsBytesSync()),
        ),
      );
    }
    await loader.load();
    RNText.debugFontFamily = 'Roboto';
    tester.view.devicePixelRatio = dpr;
    tester.view.physicalSize = const Size(1080, 400);
    addTearDown(tester.view.reset);

    final wrong = <String>[];
    // 13-17 sp are 35/37/40/42/45 px; the rest covers the other sizes a port uses
    for (var sizePx = 20; sizePx <= 100; sizePx++) {
      // Roboto's FontMetricsInt as Android gives it: the StaticLayout box with font padding, baseline at -top
      final top = (-2163 / 2048 * sizePx).floor();
      final bottom = (555 / 2048 * sizePx).ceil();
      final box = bottom - top, baseline = -top;
      RNMetrics.debugSet('A', sizePx, 700, 0, box, baseline);
      final key = GlobalKey();
      await tester.pumpWidget(
        Directionality(
          textDirection: TextDirection.ltr,
          child: Align(
            alignment: Alignment.topLeft,
            child: RepaintBoundary(
              key: key,
              child: Container(
                color: const Color(0xFFFFFFFF),
                child: RNText(
                  'HHHH',
                  size: (sizePx - 0.5) / dpr,
                  weight: 700,
                  nativeRaster: false,
                ),
              ),
            ),
          ),
        ),
      );
      final boundary =
          key.currentContext!.findRenderObject()! as RenderRepaintBoundary;
      final rows = await tester.runAsync(() async {
        final img = await boundary.toImage(pixelRatio: dpr);
        final data = (await img.toByteData(
          format: ui.ImageByteFormat.rawRgba,
        ))!;
        final ink = <double>[];
        for (var y = 0; y < img.height; y++) {
          var sum = 0.0;
          for (var x = 0; x < img.width; x++) {
            // premultiplied: alpha - red is 0 for white and for the transparent edge rows of a fractional-dp box
            final i = (y * img.width + x) * 4;
            sum += (data.getUint8(i + 3) - data.getUint8(i)) / 255;
          }
          ink.add(sum);
        }
        return ink;
      });
      // 'H' stands on the baseline: its last row of ink is the row just above it
      final last = rows!.lastIndexWhere((s) => s > 0.5);
      if (last + 1 != baseline)
        wrong.add('$sizePx px: drawn ${last + 1}, RN $baseline');
    }
    expect(wrong, isEmpty);
  }, skip: dir == null);
}
