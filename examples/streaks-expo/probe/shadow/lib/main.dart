// Platform probe: three Material surfaces with known elevations on a flat white page, nothing else, so the shadow under each
// can be measured column by column. Not part of the Streaks port; evidence for packs/flutter-to-expo/mappings/ios-rules.md.
import 'package:flutter/material.dart';

void main() => runApp(const Probe());

const elevations = [2.0, 6.0, 12.0];

class Probe extends StatelessWidget {
  const Probe({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      debugShowCheckedModeBanner: false,
      theme: ThemeData(useMaterial3: true, colorScheme: ColorScheme.fromSeed(seedColor: const Color(0xFFF59E0B))),
      home: Builder(builder: (context) {
        final dpr = MediaQuery.devicePixelRatioOf(context);
        return ColoredBox(
          color: Colors.white,
          child: Stack(children: [
            for (var i = 0; i < elevations.length; i++)
              Positioned(
                left: 40,
                top: 150.0 + i * 200,
                width: 160,
                height: 56,
                child: Material(
                  color: Colors.white,
                  elevation: elevations[i],
                  shadowColor: Colors.black,
                  surfaceTintColor: Colors.transparent,
                  borderRadius: BorderRadius.circular(16),
                ),
              ),
            // the device pixel ratio the framework sees, as text far from the shadows
            Positioned(
              left: 240,
              top: 150,
              child: Text('dpr ${dpr.toStringAsFixed(2)}', textDirection: TextDirection.ltr, style: const TextStyle(color: Colors.black, fontSize: 14)),
            ),
          ]),
        );
      }),
    );
  }
}
