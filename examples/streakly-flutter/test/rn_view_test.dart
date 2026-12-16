import 'package:flutter/widgets.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:streakly_flutter/rn_text.dart';
import 'package:streakly_flutter/rn_view.dart';

// Yoga's numbers for a 2.8125 px per dp screen (the test phone), worked out by hand from PixelGrid.cpp.
const dpr = 2.8125;

Widget host(Widget child, {double width = 384}) => MediaQuery(
  data: const MediaQueryData(devicePixelRatio: dpr),
  child: Directionality(
    textDirection: TextDirection.ltr,
    child: Align(
      alignment: Alignment.topLeft,
      child: SizedBox(width: width, child: child),
    ),
  ),
);

Rect rectOf(WidgetTester t, Key k) {
  final box = t.renderObject<RenderBox>(find.byKey(k));
  final o = box.localToGlobal(Offset.zero);
  return Rect.fromLTWH(
    o.dx * dpr,
    o.dy * dpr,
    box.size.width * dpr,
    box.size.height * dpr,
  );
}

void main() {
  test('rnRound: half up with tolerance, text floors', () {
    expect(rnRound(22.5), 23);
    expect(rnRound(22.4999), 23);
    expect(rnRound(22.4), 22);
    expect(rnRound(140.625), 141);
    expect(rnRound(22.5, floor: true), 22);
    expect(rnRound(22.0, floor: true), 22);
    expect(rnRound(22.5, ceil: true), 23);
  });

  testWidgets(
    'column: offsets round against the parent, sizes from unrounded edges',
    (t) async {
      const a = Key('a'), b = Key('b'), c = Key('c');
      // 16 dp padding (45 px), boxes 18 dp (50.625 px), gap 16 dp (45 px)
      await t.pumpWidget(
        host(
          RNView(
            padding: const EdgeInsets.all(16),
            gap: 16,
            children: [
              RNView(key: a, height: 18),
              RNView(key: b, height: 18),
              RNView(key: c, height: 18),
            ],
          ),
        ),
      );
      // tops: 45, 140.625, 236.25; bottoms: 95.625, 191.25, 286.875
      expect(
        rectOf(t, a),
        const Rect.fromLTWH(45, 45, 1080 - 90, 51),
      ); // round(95.625) - round(45) = 96 - 45
      expect(rectOf(t, b).top, 141); // round(140.625)
      expect(
        rectOf(t, b).height,
        50,
      ); // round(191.25) - round(140.625) = 191 - 141
      expect(rectOf(t, c).top, 236); // round(236.25)
      expect(
        rectOf(t, c).height,
        51,
      ); // round(286.875) - round(236.25) = 287 - 236
    },
  );

  testWidgets('row: flex shares the space left, space-between, centre', (
    t,
  ) async {
    const a = Key('a'), b = Key('b'), c = Key('c');
    await t.pumpWidget(
      host(
        RNView(
          row: true,
          gap: 8,
          align: RNAlign.center,
          height: 40,
          children: [
            RNView(key: a, width: 40, height: 20),
            RNView(key: b, flex: 1, height: 10),
            RNView(key: c, width: 40, height: 20),
          ],
        ),
      ),
    );
    // row 1080 px, boxes 112.5 px each, gaps 22.5 px: b gets 1080 - 225 - 45 = 810 px
    expect(rectOf(t, a).left, 0);
    expect(rectOf(t, b).left, 135); // round(112.5 + 22.5)
    expect(rectOf(t, b).width, 810);
    expect(
      rectOf(t, c).left,
      closeTo(968, 1e-6),
    ); // round(135 + 810 + 22.5) = round(967.5) = 968
    // centred in 112.5 px: a is 56.25 px high at (112.5 - 56.25) / 2 = 28.125
    expect(rectOf(t, a).top, 28);
    expect(
      rectOf(t, a).height,
      56,
    ); // round(28.125 + 56.25 = 84.375) - 28 = 84 - 28
  });

  testWidgets('proxies and RNItem are looked through', (t) async {
    const a = Key('a');
    await t.pumpWidget(
      host(
        RNView(
          row: true,
          children: [
            Opacity(
              opacity: 0.5,
              child: RNItem(width: 100, child: RNView(key: a, height: 10)),
            ),
            const RNItem(flex: 1, child: RNView()),
          ],
        ),
      ),
    );
    expect(
      rectOf(t, a).width,
      281,
    ); // 100 dp = 281.25 px, from 0: round(281.25)
  });

  testWidgets('text node: offset rounds down', (t) async {
    const k = Key('t');
    await t.pumpWidget(
      host(
        RNView(
          children: [
            RNView(height: 8.1), // 22.78 px
            RNText('Hello', key: k, size: 15),
          ],
        ),
      ),
    );
    final r = rectOf(t, k);
    expect(r.top, 22); // floor, a box would round to 23
  });

  testWidgets(
    'scroll: content is laid out under the viewport and scrolls by whole pixels',
    (t) async {
      const k = Key('last');
      await t.pumpWidget(
        host(
          RNView(
            height: 300,
            children: [
              RNScroll(
                child: RNView(
                  children: [
                    RNView(height: 400),
                    RNView(key: k, height: 50),
                  ],
                ),
              ),
            ],
          ),
        ),
      );
      expect(rectOf(t, k).top, 1125); // 400 dp
      await t.drag(find.byType(Scrollable), const Offset(0, -100));
      await t.pump();
      expect(rectOf(t, k).top, lessThan(1125));
    },
  );
}
