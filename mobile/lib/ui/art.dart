import 'dart:math' as math;

import 'package:flutter/material.dart';

/// The pointed arch of a mihrab, used to frame pictures.
Path archPath(Size s) {
  final w = s.width, h = s.height, k = math.min(h * .46, w * .6);
  return Path()
    ..moveTo(0, h)
    ..lineTo(0, k)
    ..cubicTo(0, k * .46, w * .3, k * .3, w / 2, 0)
    ..cubicTo(w * .7, k * .3, w, k * .46, w, k)
    ..lineTo(w, h)
    ..close();
}

class ArchClip extends CustomClipper<Path> {
  const ArchClip();
  @override
  Path getClip(Size size) => archPath(size);
  @override
  bool shouldReclip(ArchClip oldClipper) => false;
}

class ArchLine extends CustomPainter {
  const ArchLine(this.color, [this.width = 2, this.inset = 0]);
  final Color color;
  final double width, inset;
  @override
  void paint(Canvas canvas, Size size) {
    canvas.translate(inset, inset);
    canvas.drawPath(
      archPath(Size(size.width - inset * 2, size.height - inset)),
      Paint()
        ..color = color
        ..style = PaintingStyle.stroke
        ..strokeWidth = width,
    );
  }

  @override
  bool shouldRepaint(ArchLine o) => o.color != color || o.width != width;
}

/// A row of little arches that joins a picture to the page below it.
class Arcade extends StatelessWidget {
  const Arcade({super.key, required this.color, this.height = 18});
  final Color color;
  final double height;
  @override
  Widget build(BuildContext context) => SizedBox(
    height: height,
    width: double.infinity,
    child: CustomPaint(painter: _Arcade(color)),
  );
}

class _Arcade extends CustomPainter {
  const _Arcade(this.color);
  final Color color;
  @override
  void paint(Canvas canvas, Size size) {
    final n = math.max(6, (size.width / 26).round()), w = size.width / n, h = size.height;
    final p = Path()..addRect(Rect.fromLTWH(0, 0, size.width, h + 1));
    for (var i = 0; i < n; i++) {
      final a = archPath(Size(w - 3, h)).transform((Matrix4.identity()..scaleByDouble(1, -1, 1, 1)).storage).shift(Offset(i * w + 1.5, h - 2));
      p.addPath(a, Offset.zero);
    }
    p.fillType = PathFillType.evenOdd;
    canvas.drawPath(p, Paint()..color = color);
  }

  @override
  bool shouldRepaint(_Arcade o) => o.color != color;
}

/// The eight-pointed star that marks a place in the mushaf.
class StarMark extends StatelessWidget {
  const StarMark(this.text, {super.key, this.size = 44, this.color, this.fill, this.textColor});
  final String text;
  final double size;
  final Color? color, fill, textColor;
  @override
  Widget build(BuildContext context) {
    final c = color ?? Theme.of(context).colorScheme.secondary;
    return SizedBox.square(
      dimension: size,
      child: CustomPaint(
        painter: _Star(c, fill),
        child: Center(
          child: MediaQuery.withNoTextScaling(
            child: Text(
              text,
              style: TextStyle(fontFamily: 'Inter', fontWeight: FontWeight.w600, fontSize: size * (text.length > 2 ? .26 : .3), color: textColor ?? Theme.of(context).colorScheme.onSurface),
            ),
          ),
        ),
      ),
    );
  }
}

class _Star extends CustomPainter {
  const _Star(this.color, this.fill);
  final Color color;
  final Color? fill;
  @override
  void paint(Canvas canvas, Size s) {
    final r = s.width * .36, p = Path();
    for (final t in [0.0, math.pi / 4]) {
      final q = Path()..addRRect(RRect.fromRectAndRadius(Rect.fromCircle(center: Offset.zero, radius: r), Radius.circular(r * .12)));
      p.addPath(q.transform(Matrix4.rotationZ(t).storage), Offset.zero);
    }
    canvas.translate(s.width / 2, s.height / 2);
    final whole = Path.combine(PathOperation.union, p, Path());
    if (fill != null) canvas.drawPath(whole, Paint()..color = fill!);
    canvas.drawPath(
      whole,
      Paint()
        ..color = color
        ..style = PaintingStyle.stroke
        ..strokeWidth = s.width * .032,
    );
  }

  @override
  bool shouldRepaint(_Star o) => o.color != color || o.fill != fill;
}

/// A painted rosette. Its rings fill with gold, one for each star earned.
class Rosette extends StatelessWidget {
  const Rosette({super.key, this.rings = 0, this.size = 72, this.color = const Color(0xFF1B4C93), this.dim = false, this.child});
  final int rings;
  final double size;
  final Color color;
  final bool dim;
  final Widget? child;
  @override
  Widget build(BuildContext context) => SizedBox.square(
    dimension: size,
    child: CustomPaint(
      painter: _Rosette(rings, color, dim),
      child: Center(child: child),
    ),
  );
}

class _Rosette extends CustomPainter {
  const _Rosette(this.rings, this.color, this.dim);
  final int rings;
  final Color color;
  final bool dim;

  @override
  void paint(Canvas canvas, Size s) {
    const gold = Color(0xFFE3B04A);
    final r = s.width / 2;
    canvas.translate(r, r);
    final base = dim ? Color.lerp(color, const Color(0xFF8FA39A), .72)! : color;
    final petals = Path();
    const n = 16;
    for (var i = 0; i < n; i++) {
      final m = Matrix4.rotationZ(i * 2 * math.pi / n);
      final p = Path()
        ..moveTo(-r * .17, -r * .7)
        ..quadraticBezierTo(-r * .17, -r * .9, 0, -r * .985)
        ..quadraticBezierTo(r * .17, -r * .9, r * .17, -r * .7)
        ..close();
      petals.addPath(p.transform(m.storage), Offset.zero);
    }
    canvas.drawPath(petals, Paint()..color = rings >= 3 ? gold : base);
    canvas.drawCircle(Offset.zero, r * .8, Paint()..color = base);
    void ring(double at, bool on) => canvas.drawCircle(
      Offset.zero,
      r * at,
      Paint()
        ..color = on ? gold : Colors.white.withValues(alpha: dim ? .28 : .24)
        ..style = PaintingStyle.stroke
        ..strokeWidth = r * .055,
    );
    ring(.74, rings >= 2);
    ring(.62, rings >= 1);
    final dot = Paint()..color = (rings >= 1 ? gold : Colors.white).withValues(alpha: rings >= 1 ? .95 : .3);
    for (var i = 0; i < n; i++) {
      final a = i * 2 * math.pi / n;
      canvas.drawCircle(Offset(math.cos(a), math.sin(a)) * r * .68, r * .018, dot);
    }
    canvas.drawCircle(Offset.zero, r * .5, Paint()..color = Color.lerp(base, Colors.black, .22)!);
  }

  @override
  bool shouldRepaint(_Rosette o) => o.rings != rings || o.color != color || o.dim != dim;
}

/// Domes and minarets against the sky, drawn so the page can grow out of them.
class Skyline extends CustomPainter {
  const Skyline(this.near, this.far);
  final Color near, far;

  static Path _dome(double x, double base, double w, double h) => Path()
    ..moveTo(x - w / 2, base)
    ..lineTo(x - w / 2, base - h * .18)
    ..cubicTo(x - w * .66, base - h * .55, x - w * .2, base - h * .74, x, base - h)
    ..cubicTo(x + w * .2, base - h * .74, x + w * .66, base - h * .55, x + w / 2, base - h * .18)
    ..lineTo(x + w / 2, base)
    ..close();

  static Path _tower(double x, double base, double w, double h) {
    final p = Path()
      ..addRect(Rect.fromLTRB(x - w / 2, base - h * .74, x + w / 2, base))
      ..addRect(Rect.fromLTRB(x - w * .85, base - h * .76, x + w * .85, base - h * .73))
      ..addRect(Rect.fromLTRB(x - w * .34, base - h * .88, x + w * .34, base - h * .75))
      ..addRect(Rect.fromLTRB(x - w * .6, base - h * .89, x + w * .6, base - h * .87))
      ..addRect(Rect.fromLTRB(x - w * .05, base - h * 1.04, x + w * .05, base - h * .95));
    return p..addPath(_dome(x, base - h * .88, w * .7, h * .09), Offset.zero);
  }

  @override
  void paint(Canvas canvas, Size s) {
    final w = s.width, h = s.height, u = math.min(w, 560.0);
    void all(Color c, List<Path> ps) {
      final paint = Paint()..color = c;
      for (final p in ps) {
        canvas.drawPath(p, paint);
      }
    }

    all(far, [_tower(w * .1, h, u * .03, h * .78), _dome(w * .25, h, u * .2, h * .44), _dome(w * .8, h, u * .24, h * .5), _tower(w * .95, h, u * .03, h * .86), Path()..addRect(Rect.fromLTRB(0, h * .8, w, h))]);
    all(near, [
      _dome(w * .5, h * .9, u * .31, h * .68),
      _dome(w * .33, h * .93, u * .14, h * .36),
      _dome(w * .67, h * .93, u * .14, h * .36),
      _tower(w * .215, h, u * .04, h * .96),
      _tower(w * .785, h, u * .04, h * .96),
      Path()..addRect(Rect.fromLTRB(0, h * .88, w, h + 1)),
      Path()..addRect(Rect.fromLTRB(w * .5 - 1, h * .15, w * .5 + 1, h * .24)),
    ]);
    // Lit windows along the hall.
    final glow = Paint()..color = const Color(0xFFE3B04A).withValues(alpha: .75);
    final n = (w / 30).round();
    for (var i = 0; i < n; i++) {
      final x = (i + .5) * w / n;
      canvas.drawPath(archPath(const Size(6, 9)).shift(Offset(x - 3, h * .93 - 4)), glow);
    }
  }

  @override
  bool shouldRepaint(Skyline o) => o.near != near || o.far != far;
}

/// Eight-pointed stars and crosses, the tiling of mosque walls, for a cover with no picture.
class Lattice extends CustomPainter {
  const Lattice(this.color, {this.cell = 92});
  final Color color;
  final double cell;
  @override
  void paint(Canvas canvas, Size size) {
    final pen = Paint()
      ..color = color
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.6
      ..strokeJoin = StrokeJoin.round;
    final star = Path(), r = cell / 2, inner = r * math.cos(math.pi / 4) / math.cos(math.pi / 8);
    for (var i = 0; i <= 16; i++) {
      final a = i * math.pi / 8, d = i.isEven ? r : inner;
      final p = Offset(math.cos(a) * d, math.sin(a) * d);
      i == 0 ? star.moveTo(p.dx, p.dy) : star.lineTo(p.dx, p.dy);
    }
    final core = Path()..addOval(Rect.fromCircle(center: Offset.zero, radius: r * .3));
    canvas.clipRect(Offset.zero & size);
    for (var y = -r * .4; y < size.height + cell; y += cell) {
      for (var x = size.width % cell / 2; x < size.width + cell; x += cell) {
        canvas
          ..save()
          ..translate(x, y)
          ..drawPath(star, pen)
          ..drawPath(core, pen)
          ..restore();
      }
    }
  }

  @override
  bool shouldRepaint(Lattice o) => o.color != color;
}
