import 'dart:async';
import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../core/data.dart';
import '../core/prayer.dart';
import '../core/session.dart';
import '../core/store.dart';
import '../ui/art.dart';
import '../ui/kit.dart';
import '../ui/theme.dart';
import 'links.dart';
import 'me.dart';
import 'news.dart';
import 'quran.dart';
import 'search.dart';
import 'tajweed.dart';
import 'prophets.dart';

/// The colours of the sky over Zaria through the day: minute, top, middle, horizon.
const _skies = [
  (0, Color(0xFF050B1F), Color(0xFF0B1B3A), Color(0xFF17345A)),
  (270, Color(0xFF0A1433), Color(0xFF26305F), Color(0xFF6B4A78)),
  (345, Color(0xFF27447F), Color(0xFF8B6A93), Color(0xFFF0A57C)),
  (430, Color(0xFF2E74B5), Color(0xFF7DB2D6), Color(0xFFF6DDB0)),
  (720, Color(0xFF1665A8), Color(0xFF4E9CCB), Color(0xFFB9DDE6)),
  (960, Color(0xFF2A6DA6), Color(0xFF85AFC4), Color(0xFFF3D59B)),
  (1090, Color(0xFF3A3F7C), Color(0xFFB05C5F), Color(0xFFF2A950)),
  (1150, Color(0xFF1A2250), Color(0xFF593A6C), Color(0xFFB65A4E)),
  (1230, Color(0xFF070E26), Color(0xFF10224A), Color(0xFF223D63)),
  (1440, Color(0xFF050B1F), Color(0xFF0B1B3A), Color(0xFF17345A)),
];

List<Color> sky(int minute) {
  for (var i = 1; i < _skies.length; i++) {
    final a = _skies[i - 1], b = _skies[i];
    if (minute <= b.$1) {
      final t = (minute - a.$1) / (b.$1 - a.$1);
      return [Color.lerp(a.$2, b.$2, t)!, Color.lerp(a.$3, b.$3, t)!, Color.lerp(a.$4, b.$4, t)!];
    }
  }
  return [_skies.last.$2, _skies.last.$3, _skies.last.$4];
}

class Home extends StatefulWidget {
  const Home({super.key, required this.onTab, this.now});
  final ValueChanged<int> onTab;

  /// A fixed time, for tests.
  final DateTime? now;
  @override
  State<Home> createState() => _HomeState();
}

class _HomeState extends State<Home> with SingleTickerProviderStateMixin {
  late final _rise = AnimationController(vsync: this, duration: const Duration(milliseconds: 1300));
  late Timer _tick;
  DateTime get _now => widget.now ?? zaria();

  @override
  void initState() {
    super.initState();
    _tick = Timer.periodic(const Duration(seconds: 30), (_) => mounted ? setState(() {}) : null);
  }

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    context.still ? _rise.value = 1 : _rise.forward();
  }

  @override
  void dispose() {
    _tick.cancel();
    _rise.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Leaf(
    title: 'NAMETS',
    path: '/home',
    cover: (context, d) => SliverToBoxAdapter(
      child: _Sky(now: _now, rise: _rise, schedule: d is Map ? d.m('prayer') : const {}),
    ),
    build: (context, d) {
      d as Map;
      final events = rows(d['upcoming_events']), news = rows(d['pinned_announcements']), patrons = rows(d['featured_patrons']);
      return [
        const SizedBox(height: 4),
        _Carry(onTab: widget.onTab),
        const Verse(),
        if (events.isNotEmpty) ...[
          Heading('Coming up', onMore: () => context.open(const EventsPage())),
          SizedBox(
            height: 232 + (MediaQuery.textScalerOf(context).scale(1) - 1).clamp(0, 1) * 80,
            child: ListView.separated(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 16),
              itemCount: events.length,
              separatorBuilder: (_, _) => const SizedBox(width: 12),
              itemBuilder: (_, i) => SizedBox(width: math.min(300, MediaQuery.sizeOf(context).width * .76), child: EventCard(events[i])),
            ),
          ),
        ],
        if (news.isNotEmpty) ...[Heading('From the executives', onMore: () => context.open(const AnnouncementsPage())), for (final a in news) NewsRow(a)],
        const Heading('Around NAMETS'),
        _Doors(onTab: widget.onTab),
        if (patrons.isNotEmpty) ...[
          Heading('Patrons', onMore: () => openLink(context, '/patrons')),
          SizedBox(
            height: 132 + (MediaQuery.textScalerOf(context).scale(1) - 1).clamp(0, 1) * 60,
            child: ListView(
              scrollDirection: Axis.horizontal,
              padding: const EdgeInsets.symmetric(horizontal: 16),
              children: [
                for (final p in patrons)
                  Tap(
                    onTap: () => openLink(context, '/patrons'),
                    child: SizedBox(
                      width: 116,
                      child: Column(
                        children: [
                          Face(p.s('image'), p.s('name'), size: 78),
                          const SizedBox(height: 8),
                          Text(p.s('name'), textAlign: TextAlign.center, maxLines: 2, overflow: TextOverflow.ellipsis, style: context.type.titleSmall),
                        ],
                      ),
                    ),
                  ),
              ],
            ),
          ),
        ],
      ];
    },
  );
}

/// The sky as it is now, with the sun or moon where it stands between the prayers.
class _Sky extends StatelessWidget {
  const _Sky({required this.now, required this.rise, required this.schedule});
  final DateTime now;
  final Animation<double> rise;
  final Map schedule;

  @override
  Widget build(BuildContext context) {
    final all = Prayer.read(schedule), up = next(all, now), m = now.hour * 60 + now.minute;
    final c = sky(m), pale = c[1].computeLuminance() > .28;
    final top = MediaQuery.paddingOf(context).top, big = MediaQuery.textScalerOf(context).scale(1).clamp(1.0, 1.6);
    final old = DateTime.tryParse(schedule.s('date'));
    final stale = old != null && now.difference(old).inDays > 14;
    const white = Colors.white;
    return AnnotatedRegion(
      value: SystemUiOverlayStyle.light,
      child: SizedBox(
        height: 470 + top + (big - 1) * 190,
        child: Stack(
          fit: StackFit.expand,
          children: [
            DecoratedBox(
              decoration: BoxDecoration(
                gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, stops: const [0, .5, .88], colors: pale ? [Color.lerp(c[0], Colors.black, .2)!, Color.lerp(c[1], c[0], .4)!, c[2]] : c),
              ),
            ),
            AnimatedBuilder(
              animation: rise,
              builder: (_, _) => CustomPaint(painter: _Arc(m, all, Curves.easeOutCubic.transform(rise.value), up?.$1.name)),
            ),
            Positioned(
              left: 0,
              right: 0,
              bottom: 0,
              height: 100 + (big - 1) * 60,
              child: ColoredBox(color: context.dark ? const Color(0xFF04150F) : Pigment.green),
            ),
            Positioned(
              left: 0,
              right: 0,
              bottom: 98 + (big - 1) * 60,
              child: SizedBox(
                height: 120,
                width: double.infinity,
                child: CustomPaint(painter: Skyline(context.dark ? const Color(0xFF04150F) : Pigment.green, (context.dark ? const Color(0xFF0B2A20) : Pigment.emerald).withValues(alpha: .55))),
              ),
            ),
            Positioned(
              left: 20,
              right: 8,
              top: top + 6,
              child: Row(
                children: [
                  Image.asset('assets/images/mark.png', width: 32, color: white, excludeFromSemantics: true),
                  const SizedBox(width: 10),
                  Expanded(
                    child: Text('NAMETS', style: context.type.titleLarge!.copyWith(color: white)),
                  ),
                  IconButton(
                    tooltip: 'Search',
                    onPressed: () => context.open(const SearchPage()),
                    icon: const Icon(Icons.search_rounded, color: white),
                  ),
                  ListenableBuilder(
                    listenable: session,
                    builder: (context, _) => IconButton(
                      tooltip: session.on ? 'Notifications' : 'Sign in',
                      onPressed: () => context.open(session.on ? const NotificationsPage() : const SignIn()),
                      icon: Badge(
                        isLabelVisible: session.on && session.me.i('unread_notifications') > 0,
                        label: Text('${session.me.i('unread_notifications')}'),
                        child: Icon(session.on ? Icons.notifications_none_rounded : Icons.person_outline_rounded, color: white),
                      ),
                    ),
                  ),
                ],
              ),
            ),
            Positioned(
              left: 20,
              right: 20,
              top: top + 74,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(day(now, week: true), style: context.type.bodyMedium!.copyWith(color: white.withValues(alpha: .9))),
                  if (up != null) ...[
                    const SizedBox(height: 4),
                    Text('${up.$1.name} ${up.$1.time}', style: context.type.displayLarge!.copyWith(color: white, fontSize: 40)),
                    Text('in ${wait(up.$2)}', style: context.type.bodyLarge!.copyWith(color: white)),
                  ] else
                    Text('Assalamu alaikum', style: context.type.displaySmall!.copyWith(color: white)),
                ],
              ),
            ),
            Positioned(
              left: 12,
              right: 12,
              bottom: 24,
              child: Tap(
                onTap: () => openLink(context, '/prayer-times'),
                child: Column(
                  children: [
                    Row(
                      children: [
                        for (final p in all)
                          Expanded(
                            child: Column(
                              children: [
                                FittedBox(
                                  child: Text(
                                    p.name,
                                    style: context.type.labelMedium!.copyWith(color: white.withValues(alpha: p.name == up?.$1.name ? 1 : .78)),
                                  ),
                                ),
                                const SizedBox(height: 3),
                                FittedBox(
                                  child: Text(p.time, style: context.type.titleSmall!.copyWith(color: p.name == up?.$1.name ? Pigment.gold : white)),
                                ),
                              ],
                            ),
                          ),
                      ],
                    ),
                    if (stale)
                      Padding(
                        padding: const EdgeInsets.only(top: 8),
                        child: Text(
                          'The mosque last set these times on ${day(old)}. Check before you go.',
                          textAlign: TextAlign.center,
                          style: context.type.labelSmall!.copyWith(color: white.withValues(alpha: .88)),
                        ),
                      ),
                  ],
                ),
              ),
            ),
            Positioned(left: 0, right: 0, bottom: -1, child: Arcade(color: context.ink.surface, height: 14)),
          ],
        ),
      ),
    );
  }
}

class _Arc extends CustomPainter {
  _Arc(this.minute, this.all, this.t, this.up);
  final int minute;
  final List<Prayer> all;
  final double t;
  final String? up;

  @override
  void paint(Canvas canvas, Size s) {
    final from = all.isEmpty ? 300.0 : all.first.minutes - 40.0, to = all.isEmpty ? 1180.0 : all.last.minutes + 40.0;
    final box = Rect.fromLTRB(-s.width * .04, s.height * .42, s.width * 1.04, s.height * 1.08);
    Offset at(double m) {
      final a = math.pi + math.pi * ((m - from) / (to - from)).clamp(0.0, 1.0);
      return Offset(box.center.dx + box.width / 2 * math.cos(a), box.center.dy + box.height / 2 * math.sin(a));
    }

    final night = minute < 320 || minute > 1160;
    if (night) {
      final r = math.Random(7);
      for (var i = 0; i < 70; i++) {
        canvas.drawCircle(Offset(r.nextDouble() * s.width, r.nextDouble() * s.height * .66), r.nextDouble() * 1.1 + .3, Paint()..color = Colors.white.withValues(alpha: (.25 + r.nextDouble() * .6) * t));
      }
    }
    final path = Path()..moveTo(at(from).dx, at(from).dy);
    for (var i = 1; i <= 80; i++) {
      final p = at(from + (to - from) * i / 80 * t);
      path.lineTo(p.dx, p.dy);
    }
    canvas.drawPath(
      path,
      Paint()
        ..color = Colors.white.withValues(alpha: .42)
        ..style = PaintingStyle.stroke
        ..strokeWidth = 1.6,
    );
    for (final p in all) {
      if ((p.minutes - from) / (to - from) > t) continue;
      final o = at(p.minutes.toDouble()), on = p.name == up;
      canvas.drawCircle(o, on ? 6.5 : 4, Paint()..color = on ? const Color(0xFFE3B04A) : Colors.white);
      if (on) {
        canvas.drawCircle(
          o,
          11,
          Paint()
            ..color = const Color(0xFFE3B04A)
            ..style = PaintingStyle.stroke
            ..strokeWidth = 1.4,
        );
      }
    }
    if (!night) {
      final o = at(from + (minute - from).clamp(0, to - from) * t);
      canvas.drawCircle(
        o,
        46,
        Paint()
          ..color = const Color(0xFFFFE2A0).withValues(alpha: .5)
          ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 24),
      );
      canvas.drawCircle(o, 15, Paint()..color = const Color(0xFFFFF1CC));
    } else {
      final o = Offset(s.width * .82, s.height * .33 + (1 - t) * 30);
      canvas.drawCircle(
        o,
        40,
        Paint()
          ..color = const Color(0xFFDDE8FF).withValues(alpha: .22 * t)
          ..maskFilter = const MaskFilter.blur(BlurStyle.normal, 20),
      );
      canvas.drawPath(
        Path.combine(PathOperation.difference, Path()..addOval(Rect.fromCircle(center: o, radius: 19)), Path()..addOval(Rect.fromCircle(center: o + const Offset(-9, -5), radius: 17))),
        Paint()..color = const Color(0xFFF7EFD6).withValues(alpha: t),
      );
    }
  }

  @override
  bool shouldRepaint(_Arc o) => o.minute != minute || o.t != t || o.all.length != all.length || o.up != up;
}

/// Where this reader stopped in each thing they opened.
class _Carry extends StatelessWidget {
  const _Carry({required this.onTab});
  final ValueChanged<int> onTab;

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: store,
    builder: (context, _) {
      final at = store.place, story = store.map('story'), done = store.tajweed;
      return Column(
        children: [
          if (at != null)
            Bit('/islam/quran/surahs', (context, d) {
              final s = rows(d).where((s) => s['number'] == at.$1).firstOrNull;
              return s == null ? const SizedBox.shrink() : _card(context, art('study-hub/lib-quran'), 'Continue the Qur’an', '${s.s('name_translit')}, ayah ${at.$2}', () => context.open(Reader(at.$1, from: at.$2)));
            })
          else
            _card(context, art('study-hub/lib-quran'), 'Open the Qur’an', 'Read it, hear it and see what it means', () => onTab(1)),
          if (done.isNotEmpty || session.on)
            _card(
              context,
              art('study-hub/level-4-quran-sm'),
              'Tajweed course',
              done.isEmpty ? 'Start with the first letter' : '${count(done.length, 'lesson')} done on this phone',
              () => context.open(const TajweedHome()),
            ),
          if (story.isNotEmpty) _card(context, poster('tree'), 'Continue ${story['name']}', '${story['title']}', () => context.open(StoryPage('${story['slug']}', chapter: (story['chapter'] as num).toInt()))),
        ],
      );
    },
  );

  Widget _card(BuildContext context, String src, String title, String note, VoidCallback go) => Padding(
    padding: const EdgeInsets.fromLTRB(16, 8, 16, 2),
    child: Panel(
      padding: const EdgeInsets.fromLTRB(10, 10, 14, 10),
      onTap: go,
      child: Row(
        children: [
          SizedBox(
            width: 58,
            height: 70,
            child: ClipPath(clipper: const ArchClip(), child: Pic(src, wide: 240)),
          ),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(title, style: context.type.titleMedium),
                const SizedBox(height: 2),
                Text(note, maxLines: 2, overflow: TextOverflow.ellipsis, style: context.type.bodySmall),
              ],
            ),
          ),
          Icon(Icons.arrow_forward_rounded, color: context.ink.secondary),
        ],
      ),
    ),
  );
}

/// The verse of the day, on deep green.
class Verse extends StatelessWidget {
  const Verse({super.key});
  @override
  Widget build(BuildContext context) => Bit('/islam/votd', (context, d) {
    final v = (d as Map).m('verse');
    if (v.s('arabic').isEmpty) return const SizedBox.shrink();
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 22, 16, 0),
      child: Panel(
        color: context.dark ? const Color(0xFF0E3B2C) : Pigment.green,
        radius: 28,
        padding: const EdgeInsets.fromLTRB(22, 24, 22, 20),
        onTap: () => context.open(Reader(v.i('surah'), from: v.i('ayah'))),
        child: Column(
          children: [
            Arabic(v.s('arabic'), size: 27, quran: true, color: Colors.white, align: TextAlign.center, height: 2),
            const SizedBox(height: 12),
            Text(
              v.s('translation'),
              textAlign: TextAlign.center,
              style: context.type.bodyLarge!.copyWith(color: Colors.white.withValues(alpha: .92)),
            ),
            const SizedBox(height: 14),
            Text(v.s('reference'), style: context.type.labelLarge!.copyWith(color: Pigment.gold)),
          ],
        ),
      ),
    );
  });
}

class _Doors extends StatelessWidget {
  const _Doors({required this.onTab});
  final ValueChanged<int> onTab;
  @override
  Widget build(BuildContext context) => Group([
    Line('Practise for a test', note: 'CBT questions, timed like the real one', icon: Icons.timer_outlined, tint: Pigment.lapis, onTap: () => openLink(context, '/cbt')),
    Line('Tutorials and timetable', note: 'Courses, rooms and times this week', icon: Icons.calendar_month_outlined, tint: Pigment.verdigris, onTap: () => openLink(context, '/timetables')),
    Line('The mosque', note: 'Photos, rules and who to ask', icon: Icons.mosque_outlined, tint: Pigment.emerald, onTap: () => openLink(context, '/mosque')),
    Line('Gallery', note: 'Pictures from NAMETS days', icon: Icons.photo_library_outlined, tint: Pigment.plum, onTap: () => openLink(context, '/gallery')),
    Line('Ask a question', note: 'And read answers others were given', icon: Icons.help_outline_rounded, tint: Pigment.umber, onTap: () => openLink(context, '/questions')),
    Line('Everything else', note: 'Shop, donations, lost and found, results', icon: Icons.apps_rounded, tint: Pigment.vermilion, onTap: () => onTab(3)),
  ]);
}
