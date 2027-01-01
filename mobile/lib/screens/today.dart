import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../api.dart';
import '../prayer.dart';
import '../theme.dart';
import '../widgets.dart';
import 'news.dart';
import 'quran.dart';

class Today extends StatefulWidget {
  const Today({super.key, required this.onTab, this.now});
  final void Function(int) onTab;

  /// A fixed time, for tests.
  final DateTime? now;

  @override
  State<Today> createState() => _TodayState();
}

class _TodayState extends State<Today> {
  late DateTime _now = zaria(widget.now);
  Timer? _tick;
  int _turn = 0;

  @override
  void initState() {
    super.initState();
    if (widget.now == null) _tick = Timer.periodic(const Duration(seconds: 20), (_) => setState(() => _now = zaria()));
  }

  @override
  void dispose() {
    _tick?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => AnnotatedRegion<SystemUiOverlayStyle>(
    value: SystemUiOverlayStyle.light.copyWith(statusBarColor: Colors.transparent),
    child: Scaffold(
      body: RefreshIndicator(
        onRefresh: () async {
          await Future.wait([
            for (final p in ['/prayer-times', '/islam/votd', '/home']) api.fresh(p).then((_) {}, onError: (_) {}),
          ]);
          if (mounted) setState(() => _turn++);
        },
        child: ListView(
          key: ValueKey(_turn),
          padding: const EdgeInsets.only(bottom: 32),
          children: [
            Load('/prayer-times', (_, d) => PrayerSky(prayers: Prayer.read(d['schedule']), now: _now, set: '${d['schedule']?['date'] ?? ''}')),
            Load('/islam/votd', quiet: true, (_, d) => _Verse(d)),
            Load('/home', quiet: true, (context, d) => _News(d)),
          ],
        ),
      ),
    ),
  );
}

/// The day as an arc of sky, with the five prayers where they fall on it.
class PrayerSky extends StatelessWidget {
  const PrayerSky({super.key, required this.prayers, required this.now, this.set = ''});
  final List<Prayer> prayers;
  final DateTime now;
  final String set;

  static (List<Color>, bool) sky(List<Prayer> p, int m) {
    int at(String n, int other) => p.where((x) => x.name == n).firstOrNull?.minutes ?? other;
    final fajr = at('Fajr', 300), asr = at('Asr', 960), maghrib = at('Maghrib', 1120), isha = at('Isha', 1185);
    if (m < fajr || m >= isha) return (const [Color(0xFF0B1330), Color(0xFF1D2A55)], true);
    if (m < fajr + 75) return (const [Color(0xFF26305F), Color(0xFFB8646B)], true);
    if (m < asr) return (const [Color(0xFF1F6FA8), Color(0xFF5FA9CF)], false);
    if (m < maghrib - 40) return (const [Color(0xFF2C6A94), Color(0xFFB98A55)], false);
    return (const [Color(0xFF3A2A5E), Color(0xFFB9573C)], true);
  }

  @override
  Widget build(BuildContext context) {
    final m = now.hour * 60 + now.minute, n = next(prayers, now), colours = sky(prayers, m).$1;
    final changed = dayOf(set);
    return Container(
      padding: EdgeInsets.fromLTRB(20, MediaQuery.paddingOf(context).top + 18, 20, 20),
      decoration: BoxDecoration(
        gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, colors: colours),
      ),
      child: DefaultTextStyle(
        style: const TextStyle(color: Colors.white, fontSize: 15.5, height: 1.4),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Row(
              children: [
                Image.asset('assets/images/mark.png', width: 38, semanticLabel: 'NAMETS'),
                const SizedBox(width: 12),
                Expanded(
                  child: Text(day(now, week: true), style: const TextStyle(fontWeight: FontWeight.w600)),
                ),
              ],
            ),
            const SizedBox(height: 22),
            if (n == null)
              const Text(
                'Prayer times have not been set yet.',
                style: TextStyle(fontFamily: 'Lora', fontSize: 26, fontWeight: FontWeight.w700),
              )
            else ...[
              Text(
                '${n.$1.name} at ${n.$1.time}',
                style: const TextStyle(fontFamily: 'Lora', fontSize: 34, height: 1.15, fontWeight: FontWeight.w700),
              ),
              const SizedBox(height: 4),
              Text('in ${wait(n.$2)}', style: const TextStyle(fontSize: 19)),
              const SizedBox(height: 8),
              ExcludeSemantics(
                child: SizedBox(
                  height: 118,
                  width: double.infinity,
                  child: CustomPaint(painter: _Arc(prayers, m, n.$1.name)),
                ),
              ),
              const SizedBox(height: 10),
              MediaQuery.withClampedTextScaling(
                maxScaleFactor: 1.3,
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    for (final p in prayers)
                      Expanded(
                        child: Semantics(
                          label: '${p.name}, ${p.time}${p.iqama.isEmpty ? '' : ', iqama ${p.iqama}'}',
                          excludeSemantics: true,
                          child: Container(
                            padding: const EdgeInsets.symmetric(vertical: 7),
                            decoration: p.name == n.$1.name ? BoxDecoration(color: Colors.white.withValues(alpha: .22), borderRadius: BorderRadius.circular(12)) : null,
                            child: FittedBox(
                              fit: BoxFit.scaleDown,
                              child: Column(
                                children: [
                                  Text(p.name, style: const TextStyle(fontSize: 14, fontWeight: FontWeight.w600)),
                                  Text(p.time.split(' ').first, style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w700)),
                                  Text(p.time.split(' ').last, style: const TextStyle(fontSize: 13)),
                                ],
                              ),
                            ),
                          ),
                        ),
                      ),
                  ],
                ),
              ),
              if (changed != null)
                Padding(
                  padding: const EdgeInsets.only(top: 12),
                  child: Text('Adhan times for Zaria, last updated on $changed.', style: const TextStyle(fontSize: 14)),
                ),
            ],
          ],
        ),
      ),
    );
  }
}

class _Arc extends CustomPainter {
  _Arc(this.prayers, this.now, this.next);
  final List<Prayer> prayers;
  final int now;
  final String next;

  @override
  void paint(Canvas canvas, Size size) {
    final first = prayers.first.minutes - 50, last = prayers.last.minutes + 50, w = size.width, h = size.height;
    Offset at(num m) {
      final t = ((m - first) / (last - first)).clamp(0.0, 1.0);
      return Offset(8 + t * (w - 16), h - 10 - math.sin(t * math.pi) * (h - 34));
    }

    final line = Path()..moveTo(at(first).dx, at(first).dy), done = Path()..moveTo(at(first).dx, at(first).dy);
    for (var m = first; m <= last; m += 6) {
      line.lineTo(at(m).dx, at(m).dy);
      if (m <= now) done.lineTo(at(m).dx, at(m).dy);
    }
    final pen = Paint()
      ..style = PaintingStyle.stroke
      ..strokeCap = StrokeCap.round
      ..strokeWidth = 3;
    canvas.drawPath(line, pen..color = Colors.white.withValues(alpha: .35));
    if (now >= first && now <= last) canvas.drawPath(done, pen..color = gold);
    for (final p in prayers) {
      canvas.drawCircle(at(p.minutes), p.name == next ? 7 : 5, Paint()..color = p.minutes <= now ? gold : Colors.white);
    }
    final day = now >= prayers.first.minutes + 75 && now <= prayers.where((p) => p.name == 'Maghrib').fold(last, (_, p) => p.minutes), here = at(now.clamp(first, last));
    canvas.drawCircle(here, 24, Paint()..color = (day ? gold : Colors.white).withValues(alpha: .22));
    canvas.drawCircle(here, 13, Paint()..color = day ? const Color(0xFFFFD77A) : const Color(0xFFF2F4FF));
  }

  @override
  bool shouldRepaint(_Arc o) => o.now != now || o.prayers != prayers || o.next != next;
}

class _Verse extends StatelessWidget {
  const _Verse(this.d);
  final dynamic d;

  @override
  Widget build(BuildContext context) {
    final v = d['verse'], hijri = d['hijri']?['formatted'];
    if (v == null) return const SizedBox.shrink();
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        const Heading('Verse of the day'),
        InkWell(
          onTap: () => openSurah(context, v['surah'], '${v['surah_name']}', ayah: v['ayah']),
          child: Padding(
            padding: const EdgeInsets.fromLTRB(20, 0, 20, 12),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                Arabic('${v['arabic']}', quran: true, size: 29, height: 2),
                const SizedBox(height: 10),
                Text('${v['translation']}', style: context.type.bodyLarge),
                const SizedBox(height: 6),
                Text('${v['reference']}', style: context.type.bodySmall),
                if (hijri != null) Text('$hijri', style: context.type.bodySmall),
              ],
            ),
          ),
        ),
      ],
    );
  }
}

class _News extends StatelessWidget {
  const _News(this.d);
  final dynamic d;

  @override
  Widget build(BuildContext context) {
    final events = (d['upcoming_events'] as List? ?? const []), news = (d['pinned_announcements'] as List? ?? const []);
    void open(Widget page) => Navigator.push(context, MaterialPageRoute(builder: (_) => page));
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (events.isNotEmpty) ...[Heading('Coming up', more: 'All events', onMore: () => open(const ListPage.events())), for (final e in events.take(3)) EventTile(e)],
        if (news.isNotEmpty) ...[Heading('Announcements', more: 'See all', onMore: () => open(const ListPage.news())), for (final a in news.take(3)) NewsTile(a)],
      ],
    );
  }
}
