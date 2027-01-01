import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../core/api.dart';
import '../core/audio.dart';
import '../core/data.dart';
import '../core/session.dart';
import '../core/store.dart';
import '../ui/art.dart';
import '../ui/kit.dart';
import '../ui/theme.dart';
import 'links.dart';
import 'me.dart';
import 'pdf.dart';
import 'quran.dart';

const _pictures = ['', 'level-1-foundations', 'level-2-beliefs', 'level-3-worship', 'level-4-quran', 'level-5-prophets', 'level-6-history'];
const _tints = [Pigment.emerald, Pigment.emerald, Pigment.lapis, Pigment.verdigris, Pigment.umber, Pigment.plum, Pigment.vermilion];

/// Lessons finished, here or on the account.
Set<String> finished(Map progress) => {...store.list('units'), for (final u in progress.l('completed_units')) u is Map ? '${u['module'] ?? u['module_slug']}/${u['unit'] ?? u['slug']}' : '$u'};

class StudyHome extends StatelessWidget {
  const StudyHome({super.key});
  @override
  Widget build(BuildContext context) => Leaf(
    title: 'Study Hub',
    note: 'Six levels, from what Islam is to how it reached West Africa. Every lesson is in the app.',
    src: art('study-hub/tree-mosque'),
    tint: Pigment.green,
    path: '/islam/learn/hub',
    build: (context, d) => [
      const SizedBox(height: 14),
      Group([
        Line('Find my level', note: 'Thirty questions that get harder or easier as you answer', lead: _Small(art('study-hub/placement-compass')), onTap: () => needSignIn(context, () => const PlacementPage())),
        Line('Certificates', note: 'Ask for one when you pass a level exam', lead: _Small(art('study-hub/certificate')), onTap: () => needSignIn(context, () => const CertificatesPage())),
      ]),
      const Heading('The six levels'),
      Bit('', pack: 'content/level_meta', (context, meta) {
        Widget all(Map progress) => ListenableBuilder(
          listenable: store,
          builder: (context, _) {
            final done = finished(progress);
            return Column(children: [for (final l in (d as Map).l('levels').cast<Map>()) _Level(l.i('level'), (meta as Map).m('${l['level']}'), l, done, progress.i('placement_level') == l.i('level'))]);
          },
        );
        return session.on ? _Progress(all) : all(const {});
      }),
    ],
  );
}

class _Small extends StatelessWidget {
  const _Small(this.src);
  final String src;
  @override
  Widget build(BuildContext context) => SizedBox(
    width: 46,
    height: 54,
    child: ClipPath(clipper: const ArchClip(), child: Pic(src, wide: 200)),
  );
}

/// The member's own progress, or an empty one while there is none.
class _Progress extends StatefulWidget {
  const _Progress(this.build);
  final Widget Function(Map) build;
  @override
  State<_Progress> createState() => _ProgressState();
}

class _ProgressState extends State<_Progress> {
  Map _p = const {};
  @override
  void initState() {
    super.initState();
    api.saved('/islam/progress', mine: true).then((d) => mounted && d is Map && _p.isEmpty ? setState(() => _p = d) : null);
    api.fresh('/islam/progress', mine: true).then((d) => mounted ? setState(() => _p = d as Map) : null, onError: (_) {});
  }

  @override
  Widget build(BuildContext context) => widget.build(_p);
}

class _Level extends StatelessWidget {
  const _Level(this.n, this.m, this.l, this.done, this.here);
  final int n;
  final Map m, l;
  final Set<String> done;
  final bool here;
  @override
  Widget build(BuildContext context) {
    final lessons = l.l('lessons'), k = lessons.where((u) => done.contains('study-level-$n/${u['slug']}')).length;
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
      child: Tap(
        onTap: () => context.open(LevelPage(n)),
        child: Panel(
          padding: EdgeInsets.zero,
          radius: 24,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              AspectRatio(
                aspectRatio: 16 / 8,
                child: Stack(
                  fit: StackFit.expand,
                  children: [
                    Pic(art('study-hub/${_pictures[n]}-sm')),
                    if (here) const Positioned(left: 12, top: 12, child: _Flag('Start here')),
                  ],
                ),
              ),
              Padding(
                padding: const EdgeInsets.fromLTRB(18, 14, 18, 16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      children: [
                        Expanded(child: Text('$n. ${m['name']}', style: context.type.headlineSmall)),
                        Arabic(m.s('ar'), size: 21, height: 1.4, color: context.ink.secondary),
                      ],
                    ),
                    const SizedBox(height: 4),
                    Text(m.s('blurb'), style: context.type.bodyMedium),
                    const SizedBox(height: 12),
                    LinearProgressIndicator(value: lessons.isEmpty ? 0 : k / lessons.length, borderRadius: BorderRadius.circular(4), color: onGround(context, _tints[n])),
                    const SizedBox(height: 7),
                    Text('$k of ${lessons.length} lessons, about ${length(l.i('minutes'))}', style: context.type.bodySmall),
                  ],
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _Flag extends StatelessWidget {
  const _Flag(this.text);
  final String text;
  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
    decoration: BoxDecoration(color: Pigment.gold, borderRadius: BorderRadius.circular(20)),
    child: Text(text, style: context.type.labelMedium!.copyWith(color: Pigment.night)),
  );
}

class LevelPage extends StatelessWidget {
  const LevelPage(this.n, {super.key});
  final int n;
  @override
  Widget build(BuildContext context) => Bit('', pack: 'content/level_meta', (context, meta) {
    final m = (meta as Map).m('$n'), v = m.m('verse'), slug = 'study-level-$n', tint = _tints[n.clamp(1, 6)];
    return Leaf(
      title: 'Level $n: ${m['name']}',
      note: m.s('blurb'),
      src: art('study-hub/${_pictures[n.clamp(1, 6)]}'),
      tint: tint,
      path: '/islam/modules/$slug',
      build: (context, d) {
        final units = (d as Map).l('units').cast<Map>(), exam = units.where((u) => u.s('slug').contains('exam')).firstOrNull, lessons = units.where((u) => u != exam).toList();
        return [
          Say(m.s('detail'), pad: const EdgeInsets.fromLTRB(20, 16, 20, 14)),
          if (v.s('ar').isNotEmpty)
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 16),
              child: Panel(
                color: context.dark ? Color.lerp(tint, Colors.black, .45) : tint,
                child: Column(
                  children: [
                    Arabic(v.s('ar'), quran: true, size: 27, color: Colors.white, align: TextAlign.center),
                    const SizedBox(height: 8),
                    Text(
                      v.s('en'),
                      textAlign: TextAlign.center,
                      style: context.type.bodyMedium!.copyWith(color: Colors.white),
                    ),
                    const SizedBox(height: 6),
                    Text(v.s('ref'), style: context.type.labelMedium!.copyWith(color: const Color(0xFFF6DFA6))),
                  ],
                ),
              ),
            ),
          const Heading('By the end you can'),
          Bit('', pack: 'content/level_outcomes', (context, o) => Prose((o as Map).l('$n').map((x) => '- $x').join('\n'), tint: tint)),
          Bit(
            '',
            pack: 'content/level_chapters',
            (context, c) => ListenableBuilder(
              listenable: store,
              builder: (context, _) {
                final done = store.list('units').toSet(), parts = (c as Map).l('$n').cast<Map>();
                Widget rows(List<Map> us) => Group([
                  for (final u in us)
                    Line(
                      u.s('title'),
                      note: '${u.i('est_minutes')} min',
                      lead: done.contains('$slug/${u['slug']}')
                          ? Container(
                              width: 36,
                              height: 36,
                              decoration: BoxDecoration(color: tint, shape: BoxShape.circle),
                              child: const Icon(Icons.check_rounded, color: Colors.white, size: 20),
                            )
                          : StarMark('${lessons.indexOf(u) + 1}', size: 40),
                      onTap: () => context.open(UnitPage(slug, u.s('slug'))),
                    ),
                ]);
                if (parts.isEmpty) return Padding(padding: const EdgeInsets.only(top: 20), child: rows(lessons));
                final last = (parts.last['range'] as List)[1] as int;
                return Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    for (final p in parts) ...[Heading(p.s('title'), note: p.s('note')), rows(lessons.sublist(((p['range'] as List)[0] as int) - 1, ((p['range'] as List)[1] as int).clamp(0, lessons.length)))],
                    if (last < lessons.length) ...[const Heading('More lessons'), rows(lessons.sublist(last))],
                  ],
                );
              },
            ),
          ),
          if (exam != null)
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 28, 16, 0),
              child: Panel(
                color: context.dark ? const Color(0xFF3A2C0E) : const Color(0xFFF7E6BE),
                child: Column(
                  children: [
                    Rosette(size: 74, color: tint, rings: 3),
                    const SizedBox(height: 10),
                    Text('Level $n exam', style: context.type.headlineSmall),
                    const SizedBox(height: 6),
                    Text('Pass it and ask for your certificate.', textAlign: TextAlign.center, style: context.type.bodyMedium),
                    const SizedBox(height: 14),
                    FilledButton(onPressed: () => needSignIn(context, () => QuizRun(slug, exam.s('slug'), 'Level $n exam', tint)), child: const Text('Sit the exam')),
                  ],
                ),
              ),
            ),
        ];
      },
    );
  });
}

class ModulesPage extends StatelessWidget {
  const ModulesPage({super.key});
  static String pic(String slug) => switch (slug) {
    _ when slug.startsWith('study-level-') => art('study-hub/${_pictures[int.tryParse(slug.substring(12)) ?? 1]}-sm'),
    _ when slug.contains('quran') || slug.contains('tajweed') => art('study-hub/lib-quran'),
    _ when slug.contains('hadith') => art('study-hub/lib-hadith'),
    _ when slug.contains('prophet') => art('study-hub/lib-prophets'),
    _ when slug.contains('sirah') => art('study-hub/lib-sirah'),
    _ when slug.contains('dua') => art('photos/sunrise'),
    _ when slug.contains('tauh') => art('study-hub/tree-dawn'),
    _ => art('study-hub/path-hero'),
  };

  @override
  Widget build(BuildContext context) => Leaf(
    title: 'Lessons by subject',
    tint: Pigment.verdigris,
    src: art('study-hub/lib-prophets'),
    path: '/islam/modules',
    build: (context, d) => [
      Find('Search every lesson', (v) => context.open(LessonSearch(v)), auto: false),
      Group([for (final m in rows(d)) Line(m.s('title'), note: m.s('subtitle'), lead: _Small(pic(m.s('slug'))), onTap: () => context.open(ModulePage(m.s('slug'), m.s('title'))))]),
    ],
  );
}

class LessonSearch extends StatefulWidget {
  const LessonSearch(this.start, {super.key});
  final String start;
  @override
  State<LessonSearch> createState() => _LessonSearchState();
}

class _LessonSearchState extends State<LessonSearch> {
  late String _q = widget.start;
  @override
  Widget build(BuildContext context) => Leaf(
    title: 'Find a lesson',
    tint: Pigment.verdigris,
    tall: 200,
    pack: 'lessons',
    build: (context, d) {
      final q = _q.toLowerCase(), found = q.isEmpty ? const <Map>[] : rows(d).where((u) => '${u['t']} ${u['s']}'.toLowerCase().contains(q)).toList();
      return [
        Find('A word from the lesson', (v) => setState(() => _q = v), auto: true, start: _q),
        if (q.isNotEmpty && found.isEmpty) const Empty('No lesson has that word.', icon: Icons.search_off_rounded),
        Many(found.length, (context, i) => Line(found[i].s('t'), note: found[i].s('s'), onTap: () => context.open(UnitPage(found[i].s('m'), found[i].s('u'))))),
      ];
    },
  );
}

class ModulePage extends StatelessWidget {
  const ModulePage(this.slug, this.title, {super.key});
  final String slug, title;
  @override
  Widget build(BuildContext context) {
    final n = slug.startsWith('study-level-') ? int.tryParse(slug.substring(12)) : null;
    if (n != null) return LevelPage(n);
    return Leaf(
      title: title,
      tint: Pigment.verdigris,
      src: ModulesPage.pic(slug),
      path: '/islam/modules/$slug',
      build: (context, d) => [
        Say((d as Map).s('subtitle'), pad: const EdgeInsets.fromLTRB(20, 16, 20, 14)),
        if (d.l('units').isEmpty)
          const Empty('No lessons here yet.')
        else
          Group([for (final u in d.l('units').cast<Map>()) Line(u.s('title'), note: '${u['summary']} ${u.i('est_minutes')} min', onTap: () => context.open(UnitPage(slug, u.s('slug'))))]),
      ],
    );
  }
}

class PathsPage extends StatelessWidget {
  const PathsPage({super.key});
  @override
  Widget build(BuildContext context) => Leaf(
    title: 'Learning paths',
    note: 'Subjects put together in a good order',
    tint: Pigment.emerald,
    src: art('study-hub/tree-of-25'),
    path: '/islam/learn/paths',
    build: (context, d) => [
      const SizedBox(height: 14),
      for (final p in rows(d))
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
          child: Panel(
            onTap: () => context.open(PathPage(p.s('slug'), p.s('title'))),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(p.s('title'), style: context.type.titleLarge),
                const SizedBox(height: 4),
                Text(p.s('description_md'), maxLines: 3, overflow: TextOverflow.ellipsis, style: context.type.bodyMedium),
                if (p.i('est_weeks') > 0) ...[const SizedBox(height: 8), Chip2(count(p.i('est_weeks'), 'week'))],
              ],
            ),
          ),
        ),
    ],
  );
}

class PathPage extends StatelessWidget {
  const PathPage(this.slug, this.title, {super.key});
  final String slug, title;
  @override
  Widget build(BuildContext context) => Leaf(
    title: title,
    tint: Pigment.emerald,
    src: art('study-hub/path-hero'),
    path: '/islam/learn/paths/$slug',
    build: (context, d) => [
      Say((d as Map).s('description_md'), pad: const EdgeInsets.fromLTRB(20, 16, 20, 14)),
      if (session.on)
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: Doing('Join this path', () async {
            final r = await api.post('/islam/enroll', {'path': slug}) as Map;
            if (context.mounted) context.say(r.b('enrolled') ? 'You are on this path' : 'That did not work. Try again.');
          }),
        ),
      for (final m in d.l('modules').cast<Map>()) ...[
        Heading(m.s('title'), note: m.s('subtitle')),
        Group([for (final u in m.l('units').cast<Map>()) Line(u.s('title'), note: '${u.i('est_minutes')} min', onTap: () => context.open(UnitPage(m.s('slug'), u.s('slug'))))]),
      ],
    ],
  );
}

/// A lesson to read or hear, with its verses, its words and its quiz.
class UnitPage extends StatelessWidget {
  const UnitPage(this.module, this.unit, {super.key});
  final String module, unit;

  static String _plain(String md) => md.replaceAll(RegExp(r'[#>*`|_]'), '').replaceAllMapped(RegExp(r'\[([^\]]+)\]\([^)]+\)'), (m) => m[1]!);

  Future<void> _finish(BuildContext context, Map d) async {
    store.add('units', '$module/$unit');
    HapticFeedback.mediumImpact();
    if (session.on) {
      try {
        await api.post('/islam/progress/unit', {'module': module, 'unit': unit, 'status': 'completed'});
      } catch (_) {
        // It is marked on this phone either way.
      }
    }
    if (context.mounted) context.say('Lesson finished');
  }

  @override
  Widget build(BuildContext context) {
    final tint = _tints[(int.tryParse(module.replaceFirst('study-level-', '')) ?? 1).clamp(0, 6)];
    return Leaf(
      title: '',
      tint: tint,
      path: '/islam/units/$module/$unit',
      cover: (context, d) => Cover(title: d is Map ? d.s('title') : 'Lesson', note: d is Map ? d.s('summary') : null, tint: tint, src: ModulesPage.pic(module).replaceAll('-sm', ''), tall: 300),
      build: (context, d) {
        d as Map;
        final quiz = d['quiz'] as Map?, name = 'unit$unit', blocks = d.l('blocks').cast<Map>();
        final paras = _plain(d.s('body_md')).split('\n').map((p) => p.trim()).where((p) => p.length > 1 && !RegExp(r'^[-:\s]+$').hasMatch(p)).toList();
        return [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 14, 16, 6),
            child: Row(
              children: [
                ListenableBuilder(
                  listenable: voice,
                  builder: (context, _) => OutlinedButton.icon(
                    onPressed: () => voice.on == name ? voice.hush() : voice.read(name, [for (final p in paras) (RegExp('[ء-ي]').allMatches(p).length > p.length * .4 ? 'ar' : 'en', p)]),
                    icon: Icon(voice.on == name ? Icons.stop_rounded : Icons.volume_up_rounded),
                    label: Text(voice.on == name ? 'Stop' : 'Listen'),
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(child: Text('${d.i('est_minutes')} min to read', style: context.type.bodySmall)),
              ],
            ),
          ),
          if (d.l('objectives').isNotEmpty) ...[const Heading('What you will learn', top: 16), Prose(d.l('objectives').map((x) => '- $x').join('\n'), tint: tint)],
          const SizedBox(height: 10),
          Prose(d.s('body_md'), tint: tint, onLink: (l) => openLink(context, l)),
          for (final b in blocks) ..._block(context, b, tint),
          if (d.l('glossary').isNotEmpty) ...[
            const Heading('Words to keep'),
            Group([for (final g in d.l('glossary').cast<Map>()) Line(g.s('term'), note: g.s('definition'))]),
          ],
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 28, 16, 0),
            child: ListenableBuilder(
              listenable: store,
              builder: (context, _) {
                final done = store.has('units', '$module/$unit');
                return Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    done
                        ? OutlinedButton.icon(onPressed: null, icon: const Icon(Icons.check_rounded), label: const Text('You finished this lesson'))
                        : FilledButton(onPressed: () => _finish(context, d), child: const Text('Mark as finished')),
                    if (quiz != null) ...[
                      const SizedBox(height: 10),
                      FilledButton.tonal(onPressed: () => needSignIn(context, () => QuizRun(module, unit, d.s('title'), tint)), child: Text('Take the quiz, ${count(quiz.i('question_count'), 'question')}')),
                    ],
                  ],
                );
              },
            ),
          ),
          Bit('/islam/modules/$module', (context, m) {
            final us = (m as Map).l('units').cast<Map>(), i = us.indexWhere((u) => u['slug'] == unit);
            if (i < 0 || i + 1 >= us.length || us[i + 1].s('slug').contains('exam')) return const SizedBox.shrink();
            return Padding(
              padding: const EdgeInsets.fromLTRB(16, 10, 16, 0),
              child: OutlinedButton(
                onPressed: () => Navigator.pushReplacement(context, MaterialPageRoute(builder: (_) => UnitPage(module, us[i + 1].s('slug')))),
                child: Text('Next: ${us[i + 1]['title']}', textAlign: TextAlign.center),
              ),
            );
          }),
        ];
      },
    );
  }

  List<Widget> _block(BuildContext context, Map b, Color tint) {
    final source = b.m('source');
    Widget card(String ar, String en, String ref, VoidCallback? go, {bool quran = false}) => Padding(
      padding: const EdgeInsets.fromLTRB(16, 6, 16, 10),
      child: Panel(
        onTap: go,
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            if (ar.isNotEmpty) Arabic(ar, quran: quran, size: 26),
            if (en.isNotEmpty) ...[const SizedBox(height: 8), Text(en, style: context.type.bodyLarge)],
            if (ref.isNotEmpty) ...[const SizedBox(height: 8), Text(ref, style: context.type.labelMedium!.copyWith(color: onGround(context, tint)))],
          ],
        ),
      ),
    );
    return [
      for (final a in b.l('ayahs').cast<Map>())
        card(a.s('text_uthmani'), rows(a['translations']).firstOrNull?.s('text') ?? '', 'Qur’an ${a['surah']}:${a['number']}', () => context.open(Reader(a.i('surah'), from: a.i('number'))), quran: true),
      for (final k in const ['hadith', 'dua'])
        if (b[k] is Map) card(b.m(k).s('arabic'), b.m(k).s('translation'), source.s('citation'), null),
      if (b.s('text_md').isNotEmpty || b.s('body_md').isNotEmpty) Prose(b.s('text_md').isNotEmpty ? b.s('text_md') : b.s('body_md'), tint: tint),
    ];
  }
}

/// A quiz or a level exam. The site keeps the answers and marks it.
class QuizRun extends StatefulWidget {
  const QuizRun(this.module, this.unit, this.title, this.tint, {super.key});
  final String module, unit, title;
  final Color tint;
  @override
  State<QuizRun> createState() => _QuizRunState();
}

class _QuizRunState extends State<QuizRun> {
  Map? _quiz, _result;
  Object? _error;
  int _at = 0;
  final _answers = <int, int>{};

  @override
  void initState() {
    super.initState();
    _start();
  }

  Future<void> _start() async {
    setState(() {
      _quiz = _result = null;
      _error = null;
      _at = 0;
      _answers.clear();
    });
    try {
      final d = await api.fresh('/islam/quiz/start/${widget.module}/${widget.unit}', mine: true) as Map;
      if (d.l('questions').isEmpty) throw ApiError('This quiz has no questions yet.');
      if (mounted) setState(() => _quiz = d);
    } catch (e) {
      if (mounted) setState(() => _error = e);
    }
  }

  Future<void> _send() async {
    final qs = _quiz!.l('questions');
    final r =
        await api.post('/islam/quiz/${_quiz!['quiz_id']}/submit', {
              'answers': [for (var i = 0; i < qs.length; i++) _answers[i] ?? -1],
              'question_ids': _quiz!.l('question_ids'),
            })
            as Map;
    if (r['error'] != null) throw ApiError('The site could not mark this. Try again.');
    if (r.b('passed')) store.add('units', '${widget.module}/${widget.unit}');
    HapticFeedback.mediumImpact();
    if (mounted) setState(() => _result = r);
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: Text(widget.title)),
    body: _error != null
        ? Empty(why(_error!), icon: Icons.cloud_off_outlined, action: 'Try again', onAction: _start)
        : _quiz == null
        ? const Center(child: CircularProgressIndicator())
        : _result != null
        ? _marks()
        : _question(),
  );

  Widget _question() {
    final qs = _quiz!.l('questions'), q = qs[_at] as Map, last = _at + 1 == qs.length;
    return Column(
      children: [
        Expanded(
          child: ListView(
            padding: const EdgeInsets.fromLTRB(20, 4, 20, 20),
            children: [
              LinearProgressIndicator(value: (_at + 1) / qs.length, borderRadius: BorderRadius.circular(4)),
              const SizedBox(height: 8),
              Text('Question ${_at + 1} of ${qs.length}', style: context.type.bodySmall),
              const SizedBox(height: 18),
              Text(q.s('text'), style: context.type.headlineSmall),
              const SizedBox(height: 20),
              for (final (i, o) in q.l('options').indexed) Option2('$o', on: _answers[_at] == i, onTap: () => setState(() => _answers[_at] = i)),
            ],
          ),
        ),
        SafeArea(
          top: false,
          child: Padding(
            padding: const EdgeInsets.fromLTRB(20, 8, 20, 12),
            child: Row(
              children: [
                if (_at > 0) ...[OutlinedButton(onPressed: () => setState(() => _at--), child: const Text('Back')), const SizedBox(width: 10)],
                Expanded(
                  child: last
                      ? Doing('Hand in', _answers.length < qs.length ? () async => context.say('${count(qs.length - _answers.length, 'question')} still to answer') : _send)
                      : FilledButton(onPressed: _answers[_at] == null ? null : () => setState(() => _at++), child: const Text('Next')),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }

  Widget _marks() {
    final r = _result!, ok = r.b('passed'), qs = {for (final q in _quiz!.l('questions').cast<Map>()) q['id']: q};
    return ListView(
      padding: const EdgeInsets.only(bottom: 40, top: 12),
      children: [
        Center(
          child: Rosette(
            rings: ok ? 3 : 1,
            size: 130,
            color: widget.tint,
            child: Text('${(r['percentage'] as num? ?? 0).round()}%', style: context.type.titleLarge!.copyWith(color: Colors.white)),
          ),
        ),
        const SizedBox(height: 16),
        Text(ok ? 'You passed' : 'Not yet', textAlign: TextAlign.center, style: context.type.displaySmall),
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 6, 20, 14),
          child: Text('${r['score']} of ${r['total']} right. The pass mark is ${r['pass_mark']}%.', textAlign: TextAlign.center, style: context.type.bodyLarge),
        ),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 20),
          child: ok
              ? FilledButton(
                  onPressed: () => widget.unit.contains('exam') ? context.open(const CertificatesPage()) : Navigator.pop(context),
                  child: Text(widget.unit.contains('exam') ? 'Ask for the certificate' : 'Back to the lesson'),
                )
              : FilledButton(onPressed: _start, child: const Text('Try again')),
        ),
        const Heading('Your answers'),
        for (final (i, x) in r.l('review').cast<Map>().indexed)
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
            child: Panel(child: Answered(i + 1, (qs[x['question']] ?? const {}).s('text'), (qs[x['question']] ?? const {}).l('options').map((o) => '$o').toList(), x.i('given'), x.i('correct_index'), x.s('explanation'))),
          ),
      ],
    );
  }
}

/// One answer to choose.
class Option2 extends StatelessWidget {
  const Option2(this.text, {super.key, required this.on, required this.onTap, this.letter});
  final String text;
  final String? letter;
  final bool on;
  final VoidCallback? onTap;
  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(bottom: 10),
    child: Semantics(
      selected: on,
      child: Material(
        color: on ? Pigment.lapis.withValues(alpha: context.dark ? .5 : .13) : context.ink.surfaceContainerLowest,
        shape: RoundedRectangleBorder(
          borderRadius: BorderRadius.circular(16),
          side: BorderSide(color: on ? onGround(context, Pigment.lapis) : context.ink.outlineVariant, width: on ? 2.2 : 1.4),
        ),
        clipBehavior: Clip.antiAlias,
        child: InkWell(
          onTap: onTap == null
              ? null
              : () {
                  HapticFeedback.selectionClick();
                  onTap!();
                },
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Row(
              children: [
                if (letter != null)
                  Padding(
                    padding: const EdgeInsets.only(right: 12),
                    child: Text(letter!, style: context.type.titleMedium!.copyWith(color: context.ink.secondary)),
                  ),
                Expanded(child: Text(text, style: context.type.bodyLarge)),
                if (on) Icon(Icons.check_circle_rounded, color: onGround(context, Pigment.lapis)),
              ],
            ),
          ),
        ),
      ),
    ),
  );
}

/// A marked question: what was chosen, what was right, and why.
class Answered extends StatelessWidget {
  const Answered(this.n, this.q, this.options, this.given, this.right, this.reason, {super.key});
  final int n, given, right;
  final String q, reason;
  final List<String> options;
  @override
  Widget build(BuildContext context) {
    const good = Color(0xFF1E8A5C);
    final ok = given == right;
    String o(int i) => i >= 0 && i < options.length ? options[i] : 'No answer';
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        Text('$n. $q', style: context.type.titleMedium),
        const SizedBox(height: 8),
        if (!ok)
          Row(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Icon(Icons.close_rounded, size: 20, color: context.ink.error),
              const SizedBox(width: 8),
              Expanded(child: Text(o(given), style: context.type.bodyMedium)),
            ],
          ),
        Row(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Icon(Icons.check_rounded, size: 20, color: onGround(context, good)),
            const SizedBox(width: 8),
            Expanded(child: Text(o(right), style: context.type.titleSmall)),
          ],
        ),
        if (reason.isNotEmpty) ...[const SizedBox(height: 8), Text(reason, style: context.type.bodyMedium)],
      ],
    );
  }
}

/// Thirty questions that follow how well they are answered.
class PlacementPage extends StatefulWidget {
  const PlacementPage({super.key});
  @override
  State<PlacementPage> createState() => _PlacementPageState();
}

class _PlacementPageState extends State<PlacementPage> {
  static const _all = 30;
  int _level = 3, _asked = 0, _placed = 0, _next = 3;
  int? _pick;
  Map? _q, _told;
  Object? _error;
  final _seen = <int>[], _score = <int, (int, int)>{};

  @override
  void initState() {
    super.initState();
    _ask(3);
  }

  Future<void> _ask(int level) async {
    setState(() {
      _q = _told = null;
      _pick = null;
      _error = null;
      _next = level;
    });
    try {
      final d = await api.fresh('/islam/placement/questions?level=$level&seen=${_seen.join(',')}') as Map;
      if (d['question'] == null) throw ApiError('There are no placement questions right now.');
      _level = level;
      _seen.add(d.m('question').i('id'));
      if (mounted) setState(() => _q = d.m('question'));
    } catch (e) {
      if (mounted) setState(() => _error = e);
    }
  }

  Future<void> _answer(int i) async {
    if (_pick != null) return;
    setState(() => _pick = i);
    try {
      final r = await api.post('/islam/placement/answer', {'question_id': _q!['id'], 'answer': i, 'level': _level}) as Map;
      final (c, t) = _score[_level] ?? (0, 0);
      _score[_level] = (c + (r.b('correct') ? 1 : 0), t + 1);
      _asked++;
      _next = r.i('next_level');
      if (_asked >= _all) {
        _placed = 1;
        for (var l = 1; l <= 6; l++) {
          final (c, t) = _score[l] ?? (0, 0);
          if (t >= 4 && c >= 3) _placed = l;
        }
        api.post('/islam/placement/result', {'level': _placed}).ignore();
      }
      if (mounted) setState(() => _told = r);
    } catch (e) {
      if (!mounted) return;
      setState(() => _pick = null);
      context.say(why(e));
    }
  }

  @override
  Widget build(BuildContext context) {
    final done = _placed > 0 && _told != null;
    return Scaffold(
      appBar: AppBar(title: const Text('Find my level')),
      body: _error != null
          ? Empty(why(_error!), icon: Icons.cloud_off_outlined, action: 'Try again', onAction: () => _ask(_next))
          : ListView(
              padding: const EdgeInsets.fromLTRB(20, 4, 20, 40),
              children: [
                LinearProgressIndicator(value: _asked / _all, borderRadius: BorderRadius.circular(4)),
                const SizedBox(height: 18),
                if (_q == null)
                  const Center(
                    child: Padding(padding: EdgeInsets.all(40), child: CircularProgressIndicator()),
                  )
                else ...[
                  Text(_q!.s('text'), style: context.type.headlineSmall),
                  const SizedBox(height: 18),
                  for (final (i, o) in _q!.l('options').indexed) Option2('$o', on: _pick == i, onTap: _pick == null ? () => _answer(i) : null),
                  if (_told != null) ...[
                    const SizedBox(height: 10),
                    Answered(_asked, _q!.s('text'), _q!.l('options').map((o) => '$o').toList(), _pick!, _told!.i('correct_index'), _told!.s('explanation')),
                    const SizedBox(height: 18),
                    if (done) ...[
                      Text('Start at level $_placed', textAlign: TextAlign.center, style: context.type.displaySmall),
                      const SizedBox(height: 14),
                      FilledButton(
                        onPressed: () => Navigator.pushReplacement(context, MaterialPageRoute(builder: (_) => LevelPage(_placed))),
                        child: Text('Open level $_placed'),
                      ),
                    ] else
                      FilledButton(onPressed: () => _ask(_next), child: const Text('Next question')),
                  ],
                ],
              ],
            ),
    );
  }
}

/// Every certificate of this member, and the levels they can ask for.
class CertificatesPage extends StatefulWidget {
  const CertificatesPage({super.key});
  @override
  State<CertificatesPage> createState() => _CertificatesPageState();
}

class _CertificatesPageState extends State<CertificatesPage> {
  final _leaf = GlobalKey<LeafState>();
  static String state(String s) => switch (s) {
    'approved' || 'published' => 'Ready to download',
    'pending' => 'Waiting for two signatures',
    'rejected' => 'Declined',
    _ => s,
  };
  @override
  Widget build(BuildContext context) => Leaf(
    key: _leaf,
    title: 'My certificates',
    note: 'The Wakeel and the Secretary General sign each one',
    tint: Pigment.umber,
    src: art('study-hub/certificate'),
    path: '/islam/certificates',
    mine: true,
    build: (context, d) {
      final mine = (d as Map).l('certificates').cast<Map>(), levels = d.l('levels').cast<Map>();
      return [
        const SizedBox(height: 14),
        if (mine.isEmpty) const Empty('You have no certificate yet. Pass a level exam or the tajweed exam to earn one.', icon: Icons.workspace_premium_outlined),
        for (final c in mine)
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
            child: Panel(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(c.s('title'), style: context.type.titleLarge),
                  Text('${c.s('level_title').isEmpty ? c.s('path') : c.s('level_title')}\n${c['number']}', style: context.type.bodyMedium),
                  const SizedBox(height: 10),
                  Chip2(state(c.s('status')), tint: c.b('ready_to_download') ? Pigment.emerald : Pigment.umber),
                  const SizedBox(height: 10),
                  OutlinedButton(
                    onPressed: () => context.open(PdfPage(c.s('title'), '/api/v1/islam/certificates/${c['id']}/${c.b('ready_to_download') ? 'download' : 'preview'}', private: true)),
                    child: Text(c.b('ready_to_download') ? 'Open the certificate' : 'See a preview'),
                  ),
                ],
              ),
            ),
          ),
        const Heading('Study Hub levels'),
        Group([
          for (final l in levels)
            Line(
              l.s('title'),
              note: l.b('requested')
                  ? 'Asked for'
                  : l.b('exam_passed')
                  ? 'Exam passed'
                  : 'Exam not passed yet',
              lead: StarMark('${l['level']}'),
              onTap: l.b('can_request') ? null : () => context.open(LevelPage(l.i('level'))),
              tail: l.b('can_request')
                  ? Doing('Ask', () async {
                      await api.post('/islam/certificates/request', {'level': l['level']});
                      await _leaf.currentState?.refresh();
                    })
                  : null,
            ),
        ]),
      ];
    },
  );
}
