import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../ui/theme.dart';

// A side view of the mouth and throat, as in tajweed books. No face.
// The tongue from its root to its tip, for each place a letter is made.
const _rest = <double>[296, 284, 284, 222, 250, 184, 198, 172, 146, 178, 106, 190];
const _tongue = <String, List<double>>{
  'open': [296, 288, 284, 236, 248, 212, 196, 206, 146, 206, 110, 208],
  'throat-deep': _rest,
  'throat-mid': [306, 284, 300, 230, 256, 190, 200, 178, 148, 184, 110, 194],
  'throat-near': [300, 284, 298, 206, 264, 170, 204, 176, 150, 186, 112, 196],
  'tongue-back': [298, 282, 294, 200, 268, 142, 208, 172, 150, 190, 112, 198],
  'tongue-back-2': [296, 282, 284, 198, 240, 124, 194, 160, 148, 186, 112, 196],
  'tongue-mid': [294, 284, 276, 212, 234, 150, 188, 112, 146, 150, 112, 184],
  'side-back': [296, 282, 286, 200, 246, 144, 198, 128, 148, 134, 108, 158],
  'side-front': [294, 284, 280, 222, 244, 188, 196, 176, 146, 160, 108, 146],
  'tip-gum': [294, 284, 280, 222, 244, 186, 196, 172, 150, 160, 112, 143],
  'tip-gum-top': [294, 284, 280, 220, 244, 184, 198, 172, 152, 156, 120, 136],
  'tip-root': [294, 284, 280, 218, 242, 180, 194, 164, 144, 154, 100, 152],
  'tip-close': [294, 284, 280, 218, 242, 178, 194, 162, 144, 158, 100, 172],
  'tip-edge': [294, 284, 280, 220, 242, 184, 194, 174, 142, 176, 80, 184],
};
const _spot = <String, Offset>{
  'open': Offset(170, 156),
  'throat-deep': Offset(318, 292),
  'throat-mid': Offset(318, 246),
  'throat-near': Offset(316, 200),
  'tongue-back': Offset(282, 148),
  'tongue-back-2': Offset(244, 118),
  'tongue-mid': Offset(190, 104),
  'side-back': Offset(214, 136),
  'side-front': Offset(134, 128),
  'tip-gum': Offset(113, 138),
  'tip-gum-top': Offset(122, 130),
  'tip-root': Offset(100, 148),
  'tip-close': Offset(93, 168),
  'tip-edge': Offset(82, 184),
  'lip-teeth': Offset(74, 184),
  'lips': Offset(54, 182),
  'nose': Offset(170, 66),
};
const _lip = <String, double>{'lips': -26, 'lip-teeth': -17, 'open': 10};

/// Reads the few path commands the drawing uses.
Path _path(String d) {
  final p = Path();
  for (final m in RegExp(r'([MCLZ])([^MCLZ]*)').allMatches(d)) {
    final n = RegExp(r'-?[\d.]+').allMatches(m[2]!).map((x) => double.parse(x[0]!)).toList();
    switch (m[1]) {
      case 'M':
        p.moveTo(n[0], n[1]);
      case 'L':
        for (var i = 0; i + 1 < n.length; i += 2) {
          p.lineTo(n[i], n[i + 1]);
        }
      case 'C':
        for (var i = 0; i + 5 < n.length; i += 6) {
          p.cubicTo(n[i], n[i + 1], n[i + 2], n[i + 3], n[i + 4], n[i + 5]);
        }
      default:
        p.close();
    }
  }
  return p;
}

final _flesh = _path('M36 150C30 118 44 96 62 86C78 44 150 20 232 30C316 40 352 96 352 168L352 330L278 330C268 310 244 300 200 296C140 290 96 272 82 244C64 246 44 238 46 214L44 190L60 184L46 176Z');
final _nose = _path(
  'M66 112C110 74 210 62 276 92C318 112 336 150 336 200L336 330L304 330L300 230C300 190 290 150 268 128C240 102 190 98 150 112C122 122 100 136 92 150L70 168L70 204L92 206L104 224C150 262 210 276 250 290L304 330L304 200C306 160 296 122 262 104C210 84 120 90 74 124Z',
)..fillType = PathFillType.evenOdd;
final _mouth = _path('M74 166L96 148C120 124 160 106 206 106C250 106 282 132 292 172L304 200L304 330L268 330C262 300 200 290 150 262C118 246 100 230 92 208L70 202Z');
final _wall = _path('M66 110C110 74 210 62 276 92C318 112 336 150 336 200L336 330M92 150C112 126 158 106 206 106C250 106 280 130 292 164C296 178 290 184 286 176');
final _tooth = _path('M82 148L96 146L94 172C93 180 86 180 85 172Z');
final _upper = _path('M46 150C52 140 74 142 78 152C80 166 70 178 58 176C46 174 42 160 46 150Z');
final _under = _path('M86 214L97 216L95 196C94 190 89 190 88 196Z');
final _lower = _path('M46 222C52 234 76 234 80 222C82 208 72 198 60 198C46 200 42 212 46 222Z');

/// Numbered pins pushed apart, so none cover each other.
List<Offset> _spread(List<String> zones) {
  final at = [for (final z in zones) _spot[z]!];
  for (var k = 0; k < 60; k++) {
    for (var i = 0; i < at.length; i++) {
      for (var j = 0; j < i; j++) {
        var d = at[i] - at[j];
        if (d == Offset.zero) d = const Offset(.1, .1);
        if (d.distance < 46) {
          final s = d * ((46 - d.distance) / 2 / d.distance);
          at[i] += s;
          at[j] -= s;
        }
      }
    }
  }
  return [for (final p in at) Offset(p.dx.clamp(20, 372), p.dy.clamp(20, 312))];
}

class Mouth extends StatefulWidget {
  const Mouth({super.key, this.zone, this.pins = const [], this.chosen, this.answer, this.onPick, this.label = 'Side view of the mouth and throat'});
  final String? zone;
  final List<String> pins;
  final int? chosen, answer;
  final ValueChanged<int>? onPick;
  final String label;
  @override
  State<Mouth> createState() => _MouthState();
}

class _MouthState extends State<Mouth> with SingleTickerProviderStateMixin {
  late final _move = AnimationController(vsync: this, duration: const Duration(milliseconds: 1000));
  List<double> _from = _rest;

  String? get _show => widget.zone ?? (widget.answer == null ? null : widget.pins[widget.answer!]);

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    context.still ? _move.value = 1 : _move.forward();
  }

  @override
  void didUpdateWidget(Mouth old) {
    super.didUpdateWidget(old);
    final was = old.zone ?? (old.answer == null ? null : old.pins[old.answer!]);
    if (was != _show) {
      _from = _tongue[was] ?? _rest;
      context.still ? _move.value = 1 : _move.forward(from: 0);
    }
  }

  @override
  void dispose() {
    _move.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final pins = _spread(widget.pins);
    return Semantics(
      image: true,
      label: widget.label,
      child: AspectRatio(
        aspectRatio: 400 / 330,
        child: LayoutBuilder(
          builder: (context, box) => GestureDetector(
            onTapUp: widget.onPick == null || widget.answer != null
                ? null
                : (d) {
                    final p = d.localPosition * (400 / box.maxWidth);
                    for (final (i, o) in pins.indexed) {
                      if ((o - p).distance < 27) return widget.onPick!(i);
                    }
                  },
            child: AnimatedBuilder(
              animation: _move,
              builder: (_, _) => CustomPaint(painter: _MouthPaint(Curves.easeInOutCubic.transform(_move.value), _from, _show, pins, widget.pins, widget.chosen, widget.answer, context.dark)),
            ),
          ),
        ),
      ),
    );
  }
}

class _MouthPaint extends CustomPainter {
  _MouthPaint(this.t, this.from, this.show, this.pins, this.zones, this.chosen, this.answer, this.dark);
  final double t;
  final List<double> from;
  final String? show;
  final List<Offset> pins;
  final List<String> zones;
  final int? chosen, answer;
  final bool dark;

  Path _shape(List<double> n) {
    final p = [for (var i = 0; i < n.length; i += 2) Offset(n[i], n[i + 1])], d = Path()..moveTo(n[0], n[1]);
    for (var i = 0; i < p.length - 1; i++) {
      final a = i > 0 ? p[i - 1] : p[i], b = p[i], c = p[i + 1], e = i + 2 < p.length ? p[i + 2] : c;
      final x = b + (c - a) / 6, y = c - (e - b) / 6;
      d.cubicTo(x.dx, x.dy, y.dx, y.dy, c.dx, c.dy);
    }
    final k = p.last;
    return d
      ..cubicTo(k.dx - 8, k.dy + 10, k.dx + 6, k.dy + 20, k.dx + 24, k.dy + 22)
      ..cubicTo(170, 240, 200, 262, 236, 292)
      ..close();
  }

  @override
  void paint(Canvas canvas, Size size) {
    canvas.scale(size.width / 400);
    Paint fill(Color c) => Paint()..color = c;
    final to = _tongue[show] ?? _rest;
    canvas.drawPath(_flesh, fill(dark ? const Color(0xFF8E5F52) : const Color(0xFFEBC0AE)));
    final space = fill(dark ? const Color(0xFF0A241B) : const Color(0xFFFBF1EC));
    canvas.drawPath(_nose, space);
    canvas.drawPath(_mouth, space);
    canvas.drawPath(
      _wall,
      Paint()
        ..color = const Color(0xFF9C5B4A)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 3.5,
    );
    canvas.drawPath(_shape([for (var i = 0; i < to.length; i++) from[i] + (to[i] - from[i]) * t]), fill(const Color(0xFFC65B52)));
    final teeth = fill(const Color(0xFFFFFDF6)), lip = fill(const Color(0xFFB64A46));
    canvas.drawPath(_tooth, teeth);
    canvas.drawPath(_upper, lip);
    canvas.save();
    canvas.translate(0, (_lip[show] ?? 0) * t);
    canvas.drawPath(_under, teeth);
    canvas.drawPath(_lower, lip);
    canvas.restore();
    if (show != null && t > .6) {
      final k = (t - .6) / .4, at = _spot[show]!, r = show == 'open' ? 42.0 : 18.0;
      canvas.drawCircle(at, r * k, fill(Pigment.gold.withValues(alpha: .6 * k)));
      canvas.drawCircle(
        at,
        r * k,
        Paint()
          ..color = const Color(0xFF8A6010)
          ..style = PaintingStyle.stroke
          ..strokeWidth = 2.5,
      );
    }
    for (final (i, p) in pins.indexed) {
      final o = _spot[zones[i]]!;
      final c = answer == null ? (chosen == i ? Pigment.lapis : Pigment.green) : (i == answer ? const Color(0xFF1E8A5C) : (chosen == i ? Pigment.vermilion : const Color(0xFF7C9086)));
      canvas.drawLine(
        p,
        o,
        Paint()
          ..color = c
          ..strokeWidth = 2,
      );
      canvas.drawCircle(o, 3.5, fill(c));
      canvas.drawCircle(p, math.max(17, chosen == i ? 19 : 17), fill(c));
      final text = TextPainter(
        text: TextSpan(
          text: '${i + 1}',
          style: const TextStyle(fontFamily: 'Inter', fontWeight: FontWeight.w700, fontSize: 17, color: Colors.white),
        ),
        textDirection: TextDirection.ltr,
      )..layout();
      text.paint(canvas, p - Offset(text.width / 2, text.height / 2));
    }
  }

  @override
  bool shouldRepaint(_MouthPaint o) => o.t != t || o.show != show || o.chosen != chosen || o.answer != answer || o.dark != dark;
}
