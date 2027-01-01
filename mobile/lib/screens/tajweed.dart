import 'dart:math' as math;

import 'package:flutter/material.dart';

import '../core/api.dart';
import '../core/data.dart';
import '../core/prayer.dart';
import '../core/session.dart';
import '../core/store.dart';
import '../ui/art.dart';
import '../ui/kit.dart';
import '../ui/theme.dart';
import 'letters.dart';
import 'me.dart';
import 'study.dart' show CertificatesPage;
import 'tajweed_lesson.dart';

const pigments = [Pigment.lapis, Pigment.verdigris, Pigment.vermilion, Pigment.plum];

/// Units finished by their own test or by a later section test.
Set<String> clearedUnits(List sections, Map<String, int> done) {
  var upto = -1;
  for (final (i, s) in sections.indexed) {
    if (done.containsKey('${s['slug']}/jump')) upto = i;
  }
  return {
    for (final (i, s) in sections.indexed)
      for (final u in s['units'] as List)
        if (i <= upto || done.containsKey('${u['slug']}/test')) '${u['slug']}',
  };
}

bool isOpen(List sections, Map<String, int> done, String key) {
  final cleared = clearedUnits(sections, done), slug = key.split('/').first, n = key.split('/').last;
  if (n == 'jump' || cleared.contains(slug)) return true;
  final order = [
    for (final s in sections)
      for (final u in s['units'] as List) '${u['slug']}',
  ];
  final i = order.indexOf(slug);
  if (i > 0 && !cleared.contains(order[i - 1])) return false;
  return n == '1' || n == 'test' || done.containsKey('$slug/${(int.tryParse(n) ?? 1) - 1}');
}

/// The first lesson that is open and not done.
String? nextLesson(List sections, Map<String, int> done) {
  final cleared = clearedUnits(sections, done);
  for (final s in sections) {
    for (final u in s['units'] as List) {
      if (cleared.contains(u['slug'])) continue;
      for (final l in u['lessons'] as List) {
        if (!done.containsKey(l['key'])) return '${l['key']}';
      }
    }
  }
  return null;
}

class TajweedHome extends StatefulWidget {
  const TajweedHome({super.key});
  @override
  State<TajweedHome> createState() => _TajweedHomeState();
}

class _TajweedHomeState extends State<TajweedHome> {
  Map _me = const {};
  final _open = <String, bool>{};

  @override
  void initState() {
    super.initState();
    session.addListener(_ask);
    _ask();
  }

  @override
  void dispose() {
    session.removeListener(_ask);
    super.dispose();
  }

  Future<void> _ask() async {
    if (!session.on) return mounted ? setState(() => _me = const {}) : null;
    final old = await api.saved('/islam/tajweed/me', mine: true);
    if (mounted && old is Map) setState(() => _me = old);
    try {
      final d = await api.fresh('/islam/tajweed/me', mine: true) as Map;
      if (mounted) setState(() => _me = d);
    } catch (_) {
      // The course itself is in the app; only the score waits for a connection.
    }
  }

  /// What the account has and what was done on this phone without one.
  Map<String, int> get _done {
    final d = {...store.tajweed};
    _me.m('done').forEach((k, v) => d['$k'] = math.max(d['$k'] ?? 0, (v as num).toInt()));
    return d;
  }

  Future<void> _go(String key) async {
    final stars = _done[key] ?? 0;
    await context.open(LessonPage(key, seed: stars > 0 ? 1 + math.Random().nextInt(2) : 0));
    _ask();
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: store,
    builder: (context, _) => Leaf(
      title: 'Read the Qur’an the way it was taught',
      note: 'From the first letter to a certificate, with the voice of Shaykh al-Husary',
      src: art('study-hub/level-4-quran'),
      tint: Pigment.lapis,
      path: '/islam/tajweed',
      build: (context, d) {
        final sections = (d as Map).l('sections'), done = _done, next = nextLesson(sections, done), cleared = clearedUnits(sections, done);
        final begun = done.isNotEmpty, unit = next?.split('/').first;
        final now = sections.indexWhere((s) => (s['units'] as List).any((u) => u['slug'] == unit));
        final exam = _me.m('exam'), paper = _me['certificate'], units = sections.fold<int>(0, (n, s) => n + (s['units'] as List).length);
        return [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 0),
            child: Row(
              children: [
                _Number(Icons.local_fire_department_rounded, '${_me.i('streak')}', 'day streak', Pigment.vermilion),
                _Number(Icons.bolt_rounded, '${_me.i('week_xp')}', 'XP this week', Pigment.lapis),
                _Number(Icons.check_circle_rounded, '${done.keys.where((k) => !k.endsWith('/jump')).length}', 'of ${d['lessons']} done', Pigment.verdigris),
              ],
            ),
          ),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 0),
            child: FilledButton(
              style: FilledButton.styleFrom(backgroundColor: Pigment.gold, foregroundColor: Pigment.night, minimumSize: const Size(0, 56)),
              onPressed: () => next == null ? _exam(exam) : _go(next),
              child: Text(
                next == null
                    ? 'Take the exam'
                    : begun
                    ? 'Continue the course'
                    : 'Start with Alif',
              ),
            ),
          ),
          if (!begun)
            Center(
              child: TextButton(onPressed: () => context.open(const LettersPage()), child: const Text('New to Arabic? See the letters first')),
            ),
          const SizedBox(height: 14),
          Group([
            Line('This week’s table', note: 'XP starts again every Monday', icon: Icons.emoji_events_outlined, tint: Pigment.umber, onTap: () => context.open(const BoardPage())),
            if (_me.i('mistakes') > 0)
              Line(
                '${count(_me.i('mistakes'), 'mistake')} to put right',
                note: 'A short practice made from what you got wrong',
                icon: Icons.healing_rounded,
                tint: Pigment.vermilion,
                onTap: () => context.open(const LessonPage('review')).then((_) => _ask()),
              ),
            if (!session.on)
              Line(
                'Sign in to keep your place',
                note: 'You can learn without an account. With one you earn XP and the certificate.',
                icon: Icons.person_outline_rounded,
                tint: Pigment.verdigris,
                onTap: () => context.open(const SignIn()),
              ),
          ]),
          for (final (i, s) in sections.cast<Map>().indexed) ..._section(s, i, i == now, sections, done, cleared, next),
          const SizedBox(height: 30),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: Panel(
              color: context.dark ? const Color(0xFF12305E) : Pigment.lapis,
              radius: 28,
              child: Column(
                children: [
                  Rosette(
                    rings: exam.b('passed') ? 3 : 0,
                    size: 104,
                    color: const Color(0xFF12305E),
                    child: const Icon(Icons.workspace_premium_rounded, color: Colors.white, size: 30),
                  ),
                  const SizedBox(height: 14),
                  Text('Exam and certificate', style: context.type.headlineSmall!.copyWith(color: Colors.white)),
                  const SizedBox(height: 8),
                  Text(
                    '${d.m('exam')['questions']} questions from the whole course. Get ${d.m('exam')['pass']}% and your certificate goes to the Wakeel and the Secretary General to sign.',
                    textAlign: TextAlign.center,
                    style: context.type.bodyMedium!.copyWith(color: Colors.white.withValues(alpha: .9)),
                  ),
                  const SizedBox(height: 16),
                  if (paper is Map)
                    FilledButton(
                      style: FilledButton.styleFrom(backgroundColor: Colors.white, foregroundColor: Pigment.lapis),
                      onPressed: () => context.open(const CertificatesPage()),
                      child: Text('Certificate ${paper['number']}', textAlign: TextAlign.center),
                    )
                  else if (!session.on)
                    FilledButton(
                      style: FilledButton.styleFrom(backgroundColor: Colors.white, foregroundColor: Pigment.lapis),
                      onPressed: () => context.open(const SignIn()),
                      child: const Text('Sign in to take it'),
                    )
                  else if (exam.b('open'))
                    FilledButton(
                      style: FilledButton.styleFrom(backgroundColor: Pigment.gold, foregroundColor: Pigment.night),
                      onPressed: () => _exam(exam),
                      child: const Text('Take the exam'),
                    )
                  else
                    Text(
                      'It opens when every unit test is passed. ${units - cleared.length} to go.',
                      textAlign: TextAlign.center,
                      style: context.type.titleSmall!.copyWith(color: Pigment.gold),
                    ),
                ],
              ),
            ),
          ),
          const Say('This course teaches the rules in the reading of Hafs from ʿAsim. A teacher still needs to hear you recite.', pad: EdgeInsets.fromLTRB(20, 20, 20, 0)),
        ];
      },
    ),
  );

  void _exam(Map exam) {
    if (!session.on) {
      context.open(const SignIn());
    } else if (!exam.b('open')) {
      context.say('The exam opens when every unit test is passed.');
    } else {
      context.open(const LessonPage('exam')).then((_) => _ask());
    }
  }

  List<Widget> _section(Map s, int i, bool now, List sections, Map<String, int> done, Set<String> cleared, String? next) {
    final tint = pigments[i % pigments.length], units = s.l('units').cast<Map>(), slug = s.s('slug');
    final all = units.every((u) => cleared.contains(u['slug'])), open = _open[slug] ?? now;
    return [
      Padding(
        padding: const EdgeInsets.fromLTRB(16, 22, 16, 0),
        child: Material(
          color: context.dark ? Color.lerp(tint, Colors.black, .35) : tint,
          borderRadius: BorderRadius.circular(24),
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: () => setState(() => _open[slug] = !open),
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 16, 12, 12),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    children: [
                      Expanded(
                        child: Text(s.s('title'), style: context.type.headlineSmall!.copyWith(color: Colors.white)),
                      ),
                      Arabic(s.s('arabic'), size: 24, height: 1.4, color: const Color(0xFFF6DFA6)),
                      Icon(open ? Icons.expand_less_rounded : Icons.expand_more_rounded, color: Colors.white),
                    ],
                  ),
                  const SizedBox(height: 4),
                  Text(s.s('about'), style: context.type.bodyMedium!.copyWith(color: Colors.white.withValues(alpha: .92))),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Expanded(
                        child: Text(all ? 'Finished' : '${units.where((u) => cleared.contains(u['slug'])).length} of ${units.length} units finished', style: context.type.labelMedium!.copyWith(color: Colors.white)),
                      ),
                      if (!all)
                        TextButton(
                          style: TextButton.styleFrom(foregroundColor: Colors.white),
                          onPressed: () => _go('$slug/jump'),
                          child: const Text('I know this, test me'),
                        ),
                    ],
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
      if (open)
        for (final u in units) _UnitPath(u, tint, sections, done, next, cleared.contains(u['slug']), _go),
    ];
  }
}

class _Number extends StatelessWidget {
  const _Number(this.icon, this.value, this.label, this.tint);
  final IconData icon;
  final String value, label;
  final Color tint;
  @override
  Widget build(BuildContext context) => Expanded(
    child: Column(
      children: [
        Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(icon, size: 22, color: onGround(context, tint)),
            const SizedBox(width: 4),
            Flexible(
              child: FittedBox(child: Text(value, style: context.type.headlineSmall)),
            ),
          ],
        ),
        Text(label, textAlign: TextAlign.center, style: context.type.labelSmall),
      ],
    ),
  );
}

/// The lessons of a unit as rosettes along a winding thread.
class _UnitPath extends StatelessWidget {
  const _UnitPath(this.u, this.tint, this.sections, this.done, this.next, this.cleared, this.go);
  final Map u;
  final Color tint;
  final List sections;
  final Map<String, int> done;
  final String? next;
  final bool cleared;
  final ValueChanged<String> go;

  static const _step = 126.0;
  static double _sway(int i) => const [0.0, -72.0, -30.0, 46.0, 78.0, 30.0][i % 6];

  @override
  Widget build(BuildContext context) {
    final all = u.l('lessons').cast<Map>();
    final shut = all.indexWhere((l) => !done.containsKey(l['key']));
    final reached = cleared || shut < 0 ? all.length : shut + 1;
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 24, 16, 0),
      child: Column(
        children: [
          Text(u.s('title'), textAlign: TextAlign.center, style: context.type.titleLarge),
          Text(u.s('goal'), textAlign: TextAlign.center, style: context.type.bodySmall),
          const SizedBox(height: 12),
          LayoutBuilder(
            builder: (context, box) {
              final mid = box.maxWidth / 2, at = [for (var i = 0; i < all.length; i++) Offset(mid + _sway(i), 48 + i * _step)];
              return SizedBox(
                height: all.length * _step + 6,
                child: Stack(
                  clipBehavior: Clip.none,
                  children: [
                    Positioned.fill(child: CustomPaint(painter: _Thread(at, reached, context.ink.outlineVariant, Pigment.gold))),
                    for (final (i, l) in all.indexed) _node(context, l, i, at[i]),
                  ],
                ),
              );
            },
          ),
        ],
      ),
    );
  }

  Widget _node(BuildContext context, Map l, int i, Offset at) {
    final key = l.s('key'), stars = done[key] ?? 0, now = key == next, open = isOpen(sections, done, key), test = l.b('test'), size = test ? 88.0 : 76.0;
    return Positioned(
      left: at.dx - 75,
      top: at.dy - size / 2,
      width: 150,
      child: Tap(
        label:
            '${l['title']}${stars > 0
                ? ', done with $stars of 3 rings'
                : now
                ? ', next lesson'
                : open
                ? ''
                : ', locked'}',
        onTap: open ? () => go(key) : () => context.say('Finish the lesson before this one first.'),
        child: Column(
          children: [
            Stack(
              clipBehavior: Clip.none,
              alignment: Alignment.center,
              children: [
                if (now)
                  Container(
                    width: size + 16,
                    height: size + 16,
                    decoration: BoxDecoration(
                      shape: BoxShape.circle,
                      border: Border.all(color: Pigment.gold, width: 3),
                    ),
                  ),
                Rosette(
                  rings: stars,
                  size: size,
                  color: tint,
                  dim: !open,
                  child: Icon(
                    stars > 0
                        ? Icons.check_rounded
                        : test
                        ? Icons.star_rounded
                        : open
                        ? Icons.play_arrow_rounded
                        : Icons.lock_rounded,
                    color: Colors.white,
                    size: size * .3,
                  ),
                ),
              ],
            ),
            const SizedBox(height: 4),
            MediaQuery.withClampedTextScaling(
              maxScaleFactor: 1.2,
              child: Text(
                l.s('title'),
                textAlign: TextAlign.center,
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: context.type.labelMedium!.copyWith(color: now ? context.ink.secondary : null),
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _Thread extends CustomPainter {
  const _Thread(this.at, this.reached, this.off, this.on);
  final List<Offset> at;
  final int reached;
  final Color off, on;
  @override
  void paint(Canvas canvas, Size size) {
    Path line(int n) {
      final p = Path()..moveTo(at[0].dx, at[0].dy);
      for (var i = 1; i < n; i++) {
        final a = at[i - 1], b = at[i], h = (b.dy - a.dy) / 2;
        p.cubicTo(a.dx, a.dy + h, b.dx, b.dy - h, b.dx, b.dy);
      }
      return p;
    }

    Paint pen(Color c) => Paint()
      ..color = c
      ..style = PaintingStyle.stroke
      ..strokeWidth = 6
      ..strokeCap = StrokeCap.round;
    canvas.drawPath(line(at.length), pen(off));
    if (reached > 1) canvas.drawPath(line(math.min(reached, at.length)), pen(on));
  }

  @override
  bool shouldRepaint(_Thread o) => o.reached != reached || o.off != off || o.at.first != at.first;
}

class BoardPage extends StatefulWidget {
  const BoardPage({super.key});
  @override
  State<BoardPage> createState() => _BoardPageState();
}

class _BoardPageState extends State<BoardPage> {
  final _leaf = GlobalKey<LeafState>();
  @override
  Widget build(BuildContext context) => Leaf(
    key: _leaf,
    title: 'This week’s table',
    note: 'Everyone starts from zero on Monday. First names and one initial only.',
    tint: Pigment.umber,
    src: art('study-hub/tree-golden'),
    path: '/islam/tajweed/board',
    mine: session.on,
    build: (context, d) {
      d as Map;
      final all = d.l('rows').cast<Map>(), me = d['me'] as Map?, win = d['winner'] as Map?;
      return [
        if (win != null)
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 16, 16, 0),
            child: Panel(
              child: Line(
                'Last week: ${win['name']}',
                note: '${win['xp']} XP',
                lead: const Rosette(rings: 3, size: 46, color: Pigment.umber),
              ),
            ),
          ),
        const SizedBox(height: 14),
        if (all.isEmpty) const Empty('Nobody has earned XP this week yet. One lesson puts you at the top.', icon: Icons.emoji_events_outlined),
        for (final r in all) _row(context, r),
        if (me != null && !all.any((r) => r['me'] == true)) ...[const SizedBox(height: 10), _row(context, me)],
        if (session.on)
          SwitchListTile(
            contentPadding: const EdgeInsets.fromLTRB(20, 14, 16, 0),
            title: const Text('Show my name in the table'),
            value: d['listed'] != false,
            onChanged: (v) async {
              try {
                await api.post('/islam/tajweed/board/listed', {'listed': v});
                await _leaf.currentState?.refresh();
              } catch (e) {
                if (context.mounted) context.say(why(e));
              }
            },
          ),
        if (d.l('past').isNotEmpty) ...[
          const Heading('Earlier winners'),
          Group([
            for (final p in d.l('past').cast<Map>())
              Line(
                p.s('name'),
                note: 'Week of ${dayOf(p['week'])}',
                tail: Text('${p['xp']} XP', style: context.type.titleSmall),
              ),
          ]),
        ],
      ];
    },
  );

  Widget _row(BuildContext context, Map r) {
    final n = r.i('rank'), me = r.b('me');
    return Container(
      margin: const EdgeInsets.fromLTRB(16, 0, 16, 6),
      padding: const EdgeInsets.fromLTRB(12, 10, 18, 10),
      decoration: BoxDecoration(
        color: me ? Pigment.gold.withValues(alpha: context.dark ? .25 : .32) : context.ink.surfaceContainerLowest,
        borderRadius: BorderRadius.circular(16),
      ),
      child: Row(
        children: [
          if (n <= 3)
            Rosette(
              rings: 4 - n,
              size: 44,
              color: Pigment.umber,
              child: Text('$n', style: context.type.titleSmall!.copyWith(color: Colors.white)),
            )
          else
            SizedBox(
              width: 44,
              child: Text('$n', textAlign: TextAlign.center, style: context.type.titleMedium),
            ),
          const SizedBox(width: 14),
          Expanded(child: Text(me ? '${r['name']} (you)' : r.s('name'), style: context.type.titleMedium)),
          Text('${r['xp']} XP', style: context.type.titleSmall),
        ],
      ),
    );
  }
}
