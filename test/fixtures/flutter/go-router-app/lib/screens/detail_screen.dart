import 'package:flutter/material.dart';
import 'package:tiny_router/screens/chart_painter.dart';

class DetailScreen extends StatefulWidget {
  const DetailScreen({super.key, required this.id});
  final String id;
  @override
  State<DetailScreen> createState() => _DetailScreenState();
}

class _DetailScreenState extends State<DetailScreen> {
  @override
  Widget build(BuildContext context) => CustomPaint(painter: ChartPainter());
}
