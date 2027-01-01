import 'dart:async';
import 'dart:io';
import 'dart:math' as math;
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:record/record.dart';

import '../core/api.dart';
import '../core/audio.dart';
import '../core/data.dart';
import '../core/session.dart';
import '../core/store.dart';
import '../ui/art.dart';
import '../ui/kit.dart';
import '../ui/theme.dart';
import 'letters.dart' show voiced;
import 'mouth.dart';
import 'tajweed.dart';

const _graded = {'pick', 'tap', 'sort', 'build', 'mouth'};
const _praise = ['Right', 'Well heard', 'Exactly', 'That is it', 'Beautiful'];
const _ok = Color(0xFF1E8A5C);

/// Whether an answer is complete enough to check.
bool ready(Map ex, dynamic v) => switch (ex['k']) {
  'sort' => v is List && v.every((x) => x != null),
  'build' || 'tap' => v is List && v.isNotEmpty,
  _ => v != null,
};

bool isRight(Map ex, dynamic v) {
  final a = ex['a'];
  switch (ex['k']) {
    case 'tap':
      final groups = (a as List).cast<List>(), ok = {for (final g in groups) ...g};
      return (v as List).every(ok.contains) && groups.every((g) => g.any(v.contains));
    case 'build':
      String word(List ix) => ix.map((i) => ex['tiles'][i]['ar']).join('|');
      return word(v) == word(a);
    case 'sort':
      return (v as List).join(',') == (a as List).join(',');
    default:
      return v == a;
  }
}

class LessonPage extends StatefulWidget {
  const LessonPage(this.lesson, {super.key, this.seed = 0});

  /// A key like `alif-family/1`, or `review`, or `exam`.
  final String lesson;
  final int seed;
  @override
  State<LessonPage> createState() => _LessonPageState();
}

class _LessonPageState extends State<LessonPage> {
  List<({Map ex, int i, bool again})>? _deck;
  Map _zones = const {};
  List _sections = const [];
  String _title = '', _ticket = '';
  int _at = 0, _hearts = 5, _max = 5, _exam = 0;
  dynamic _value;
  String _state = 'ask', _end = '';
  Object? _error;
  Map _result = const {};
  final _wrong = <int>{}, _fixed = <dynamic>[], _answers = <dynamic>[];
  bool _relaxed = false;

  bool get exam => widget.lesson == 'exam';
  bool get review => widget.lesson == 'review';
  bool get test => widget.lesson.endsWith('/test') || widget.lesson.endsWith('/jump');

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final outline = await api.saved('/islam/tajweed') as Map? ?? const {};
      _zones = outline.m('zones');
      _sections = outline.l('sections');
      Map d;
      List xs;
      if (exam) {
        d = await api.post('/islam/tajweed/exam/start') as Map;
        _exam = d.i('id');
        xs = d.l('questions');
        _title = 'Tajweed exam';
        _max = 0;
        _answers.addAll(List.filled(xs.length, null));
      } else if (review) {
        d = await api.fresh('/islam/tajweed/review', mine: true) as Map;
        xs = d.l('exercises');
        _max = 0;
      } else {
        final packed = (await Pack.find('tajweed/${widget.seed}') as Map?)?[widget.lesson] as Map?;
        d = packed ?? await api.fresh('/islam/tajweed/lesson?key=${Uri.encodeQueryComponent(widget.lesson)}&seed=${widget.seed}') as Map;
        xs = d.l('exercises');
        _max = d.i('hearts');
      }
      if (_title.isEmpty) _title = d.s('title');
      _hearts = _max;
      if (session.on && !exam) {
        api
            .post('/islam/tajweed/start', {'key': widget.lesson, 'seed': widget.seed})
            .then(
              (r) => _ticket = (r as Map).s('ticket'),
              onError: (Object e) {
                if (e is ApiError && e.status == 403 && mounted) setState(() => _error = e);
                return '';
              },
            );
      }
      if (mounted) setState(() => _deck = [for (final (i, x) in xs.indexed) (ex: x as Map, i: i, again: false)]);
    } catch (e) {
      if (mounted) setState(() => _error = e);
    }
  }

  @override
  void dispose() {
    voice.hush();
    super.dispose();
  }

  ({Map ex, int i, bool again})? get _card => _deck != null && _at < _deck!.length ? _deck![_at] : null;

  Future<void> _finish() async {
    voice.hush();
    setState(() => _end = 'saving');
    try {
      if (exam) {
        _result = await api.post('/islam/tajweed/exam/submit', {'id': _exam, 'answers': _answers}) as Map;
        return setState(() => _end = 'exam');
      }
      final miss = _wrong.toList(), passed = !test || miss.length < _max;
      final stars = !passed
          ? 0
          : miss.isEmpty
          ? 3
          : miss.length < 3
          ? 2
          : 1;
      if (_ticket.isNotEmpty) {
        try {
          _result = await api.post('/islam/tajweed/finish', {'ticket': _ticket, 'mistakes': miss, 'fixed': _fixed}) as Map;
        } catch (_) {
          // Learning offline still counts, on this phone.
          _result = {'xp': 0, 'stars': stars, 'passed': passed, 'offline': true};
        }
      } else {
        _result = {'xp': 0, 'stars': stars, 'passed': passed};
      }
      if (_result.b('passed') && !review) store.tajweedDone(widget.lesson, _result.i('stars'));
      if (mounted) setState(() => _end = _result.b('passed') ? 'done' : 'failed');
      HapticFeedback.mediumImpact();
    } catch (e) {
      if (mounted) {
        setState(() {
          _error = e;
          _end = '';
        });
      }
    }
  }

  void _next() {
    voice.hush();
    if (test && _hearts <= 0) {
      _finish();
    } else if (!test && !review && !exam && _hearts <= 0 && _state == 'wrong' && !_relaxed) {
      setState(() => _end = 'hearts');
    } else if (_at + 1 >= _deck!.length) {
      _finish();
    } else {
      setState(() {
        _value = null;
        _state = 'ask';
        _at++;
      });
    }
  }

  void _check() {
    final c = _card!, ex = c.ex;
    if (ex['k'] == 'teach') return _next();
    if (exam) {
      _answers[c.i] = _value;
      return _next();
    }
    if (!_graded.contains(ex['k'])) return _next();
    if (!ready(ex, _value)) return;
    final ok = isRight(ex, _value);
    ok ? HapticFeedback.lightImpact() : HapticFeedback.heavyImpact();
    setState(() {
      _state = ok ? 'right' : 'wrong';
      if (ok) {
        if (ex['id'] != null && !_wrong.contains(c.i)) _fixed.add(ex['id']);
      } else {
        if (_wrong.add(c.i)) _hearts = math.max(0, _hearts - 1);
        if (!test) _deck = [..._deck!, (ex: ex, i: c.i, again: true)];
      }
    });
  }

  Future<void> _leave() async {
    if (_end.isNotEmpty || _deck == null || _deck!.isEmpty || _error != null) return Navigator.pop(context);
    final go = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        title: const Text('Leave now?'),
        content: Text(exam ? 'You can come back to this exam within 90 minutes, but your answers so far are not kept.' : 'This lesson will not be saved.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(c, true), child: const Text('Leave')),
          FilledButton(onPressed: () => Navigator.pop(c), child: const Text('Stay')),
        ],
      ),
    );
    if (go == true && mounted) Navigator.pop(context);
  }

  @override
  Widget build(BuildContext context) {
    final c = _card, total = _deck?.length ?? 1;
    final share = _end == 'done' || _end == 'exam' || _end == 'failed' ? 1.0 : (_at + (_state == 'ask' || _state == 'free' ? 0 : 1)) / math.max(1, total);
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (did, _) => did ? null : _leave(),
      child: Scaffold(
        body: SafeArea(
          bottom: false,
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(6, 6, 16, 6),
                child: Row(
                  children: [
                    IconButton(tooltip: 'Leave the lesson', onPressed: _leave, icon: const Icon(Icons.close_rounded)),
                    Expanded(
                      child: TweenAnimationBuilder(
                        tween: Tween(begin: 0.0, end: share),
                        duration: Duration(milliseconds: context.still ? 0 : 420),
                        curve: Curves.easeOutCubic,
                        builder: (_, v, _) => LinearProgressIndicator(value: v, minHeight: 13, borderRadius: BorderRadius.circular(8), color: Pigment.gold, semanticsLabel: 'Progress'),
                      ),
                    ),
                    if (_max > 0 && !exam && !review) ...[
                      const SizedBox(width: 14),
                      Icon(Icons.favorite_rounded, size: 22, color: context.ink.error),
                      const SizedBox(width: 4),
                      Text('$_hearts', semanticsLabel: '$_hearts hearts left', style: context.type.titleMedium),
                    ],
                    if (exam && c != null && _end.isEmpty) ...[const SizedBox(width: 12), Text('${_at + 1} of $total', style: context.type.titleSmall)],
                  ],
                ),
              ),
              Expanded(child: _middle(c)),
              if (_error == null && _end.isEmpty && c != null) _foot(c.ex),
            ],
          ),
        ),
      ),
    );
  }

  Widget _middle(({Map ex, int i, bool again})? c) {
    if (_error != null) {
      return Center(
        child: Empty(why(_error!), icon: Icons.cloud_off_outlined, action: 'Back to the path', onAction: () => Navigator.pop(context)),
      );
    }
    if (_end == 'saving' || _deck == null) return const Center(child: CircularProgressIndicator());
    if (_deck!.isEmpty) {
      return Center(
        child: Empty('Nothing to put right. When you get something wrong in a lesson, it waits for you here.', icon: Icons.done_all_rounded, action: 'Back to the path', onAction: () => Navigator.pop(context)),
      );
    }
    if (_end == 'hearts') {
      return _EndCard(
        title: 'No hearts left',
        text: 'That happens to everyone. Start the lesson again, or keep practising and finish it with one ring.',
        children: [
          FilledButton(
            onPressed: () {
              _relaxed = true;
              setState(() => _end = '');
              _next();
            },
            child: const Text('Keep practising'),
          ),
          OutlinedButton(
            onPressed: () => Navigator.pushReplacement(context, MaterialPageRoute(builder: (_) => LessonPage(widget.lesson, seed: (widget.seed + 1) % 3))),
            child: const Text('Start again'),
          ),
        ],
      );
    }
    if (_end == 'done' || _end == 'failed') return _done();
    if (_end == 'exam') return _examEnd();
    final ex = c!.ex;
    return AnimatedSwitcher(
      duration: Duration(milliseconds: context.still ? 0 : 320),
      switchInCurve: Curves.easeOutCubic,
      transitionBuilder: (w, a) => FadeTransition(
        opacity: a,
        child: SlideTransition(
          position: Tween(begin: const Offset(.12, 0), end: Offset.zero).animate(a),
          child: w,
        ),
      ),
      layoutBuilder: (now, old) => now ?? const SizedBox.shrink(),
      child: SingleChildScrollView(
        key: ValueKey(_at),
        padding: const EdgeInsets.fromLTRB(20, 14, 20, 24),
        child: Center(
          child: ConstrainedBox(
            constraints: const BoxConstraints(maxWidth: 560),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                if (c.again)
                  Padding(
                    padding: const EdgeInsets.only(bottom: 8),
                    child: Text('Once more', style: context.type.labelLarge!.copyWith(color: context.ink.secondary)),
                  ),
                if (ex['k'] != 'teach') ...[Text('${ex['q']}', style: context.type.headlineSmall), const SizedBox(height: 20)],
                Exercise(ex, _value, _state != 'ask', _zones, set: (v) => setState(() => _value = v), done: () => mounted ? setState(() => _state = 'free') : null),
              ],
            ),
          ),
        ),
      ),
    );
  }

  Widget _foot(Map ex) {
    final right = _state == 'right', wrong = _state == 'wrong', graded = _graded.contains(ex['k']);
    final can = _state != 'ask' || ex['k'] == 'teach' || (graded && ready(ex, _value));
    final tone = right
        ? _ok
        : wrong
        ? Pigment.vermilion
        : Pigment.green;
    return AnimatedContainer(
      duration: const Duration(milliseconds: 220),
      width: double.infinity,
      color: right || wrong ? tone.withValues(alpha: context.dark ? .38 : .16) : context.ink.surface,
      padding: EdgeInsets.fromLTRB(20, 14, 20, 14 + MediaQuery.paddingOf(context).bottom),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          if (right || wrong)
            Semantics(
              liveRegion: true,
              child: Padding(
                padding: const EdgeInsets.only(bottom: 12),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(right ? _praise[_at % _praise.length] : 'Not quite', style: context.type.titleLarge!.copyWith(color: onGround(context, tone))),
                    if ('${ex['why'] ?? ''}'.isNotEmpty)
                      ConstrainedBox(
                        constraints: const BoxConstraints(maxHeight: 130),
                        child: SingleChildScrollView(child: Text('${ex['why']}', style: context.type.bodyMedium)),
                      ),
                  ],
                ),
              ),
            ),
          if (!graded && ex['k'] != 'teach' && _state == 'ask') TextButton(onPressed: _next, child: const Text('Skip this one')),
          FilledButton(
            style: FilledButton.styleFrom(backgroundColor: tone, foregroundColor: Colors.white, minimumSize: const Size(0, 54)),
            onPressed: !can ? null : () => right || wrong ? _next() : _check(),
            child: Text(
              _state == 'ask' && graded && !exam
                  ? 'Check'
                  : exam && _at + 1 == _deck!.length
                  ? 'Hand in'
                  : 'Continue',
            ),
          ),
        ],
      ),
    );
  }

  Widget _done() {
    final ok = _result.b('passed'), stars = _result.i('stars'), n = _wrong.length;
    if (!ok) {
      return _EndCard(
        title: 'Not this time',
        text: 'You made $n mistakes, and this test allows two. Go over the lessons and try again.',
        children: [
          if (session.on)
            FilledButton(
              onPressed: () => Navigator.pushReplacement(context, MaterialPageRoute(builder: (_) => const LessonPage('review'))),
              child: const Text('Review my mistakes'),
            ),
          OutlinedButton(onPressed: () => Navigator.pop(context), child: const Text('Back to the path')),
        ],
      );
    }
    final next = review ? null : nextLesson(_sections, {...store.tajweed, widget.lesson: math.max(1, stars)});
    return _EndCard(
      rings: review ? 3 : stars,
      title: review
          ? 'Mistakes put right'
          : test
          ? 'Test passed'
          : stars == 3
          ? 'A perfect lesson'
          : 'Lesson complete',
      text: [
        n == 0 ? 'Not one mistake.' : '${count(n, 'mistake')}, now put right.',
        if (_result.i('xp') > 0) 'You earned ${_result['xp']} XP. ${count(_result.i('streak'), 'day')} in a row.',
        if (_result.b('offline')) 'You are offline, so this is kept on this phone and earned no XP.',
        if (!session.on) 'Your place is kept on this phone. Sign in to earn XP and the certificate.',
      ].join('\n'),
      children: [
        if (next != null && next != widget.lesson)
          FilledButton(
            onPressed: () => Navigator.pushReplacement(context, MaterialPageRoute(builder: (_) => LessonPage(next))),
            child: const Text('Next lesson'),
          ),
        OutlinedButton(onPressed: () => Navigator.pop(context), child: const Text('Back to the path')),
      ],
    );
  }

  Widget _examEnd() {
    final ok = _result.b('passed'), miss = _result.l('review').cast<Map>().where((r) => !r.b('right')).toList(), paper = _result['certificate'];
    String answer(Map e) {
      final a = e['a'];
      return switch (e['k']) {
        'tap' => (a as List).map((g) => (g as List).map((i) => e['words'][i]).join(' ')).join('، '),
        'mouth' => '${_zones[e['zones'][a]]?['title'] ?? ''}',
        'pick' => '${e['options'][a]['t'] ?? e['options'][a]['ar'] ?? e['options'][a]['ex']?['t'] ?? ''}',
        _ => '',
      };
    }

    return _EndCard(
      rings: ok ? 3 : null,
      title: ok ? 'You passed the tajweed exam' : 'Not yet',
      text:
          '${_result['score']} of ${_result['total']} right, ${_result['percent']}%. ${ok ? 'Alhamdulillah.' : 'You need 80%. Look over the answers below and try again.'}${paper is Map ? '\nCertificate ${paper['number']} now waits for two signatures.' : ''}',
      children: [
        FilledButton(onPressed: () => Navigator.pop(context), child: const Text('Back to the path')),
        for (final m in miss)
          Panel(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text('${m['q']}', style: context.type.titleMedium),
                const SizedBox(height: 4),
                Text(
                  answer(m),
                  style: context.type.titleLarge!.copyWith(color: onGround(context, _ok), fontFamily: RegExp('[ء-ي]').hasMatch(answer(m)) ? 'Hafs' : null),
                ),
                if ('${m['why'] ?? ''}'.isNotEmpty) Text('${m['why']}', style: context.type.bodyMedium),
              ],
            ),
          ),
      ],
    );
  }
}

class _EndCard extends StatelessWidget {
  const _EndCard({required this.title, required this.text, required this.children, this.rings});
  final String title, text;
  final List<Widget> children;
  final int? rings;
  @override
  Widget build(BuildContext context) => Center(
    child: SingleChildScrollView(
      padding: EdgeInsets.fromLTRB(24, 20, 24, 30 + MediaQuery.paddingOf(context).bottom),
      child: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 480),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            if (rings != null)
              Center(
                child: TweenAnimationBuilder(
                  tween: Tween(begin: context.still ? 1.0 : 0.0, end: 1.0),
                  duration: const Duration(milliseconds: 1100),
                  curve: Curves.easeOutBack,
                  builder: (_, v, _) => Transform.scale(
                    scale: .5 + v / 2,
                    child: Transform.rotate(
                      angle: (1 - v) * 1.6,
                      child: Rosette(rings: v > .8 ? rings! : 0, size: 190),
                    ),
                  ),
                ),
              ),
            const SizedBox(height: 24),
            Text(title, textAlign: TextAlign.center, style: context.type.displaySmall),
            const SizedBox(height: 10),
            Text(text, textAlign: TextAlign.center, style: context.type.bodyLarge),
            const SizedBox(height: 26),
            for (final c in children) Padding(padding: const EdgeInsets.only(bottom: 10), child: c),
          ],
        ),
      ),
    ),
  );
}

/// Plays the word of an example once, if it has a sound.
void _play(Map? ex, {double speed = 1}) => ex?['c'] is List ? voice.word(ex!['c'], speed: speed).ignore() : null;
String _clip(Map ex) => 'w${(ex['c'] as List).join('-')}';

/// Letter, example or plain words: whatever a box holds.
class _Face extends StatelessWidget {
  const _Face(this.box, {this.size = 30});
  final Map box;
  final double size;
  @override
  Widget build(BuildContext context) => switch (box) {
    {'ex': final Map e} => Arabic('${e['t']}', quran: true, size: size, mark: e['h'], align: TextAlign.center),
    {'ar': final String a} => Arabic(a, quran: !a.contains('ي'), size: size, align: TextAlign.center, height: 1.7),
    _ => Text('${box['t'] ?? ''}', textAlign: TextAlign.center, style: context.type.titleMedium),
  };
}

class _Choice extends StatelessWidget {
  const _Choice({required this.child, required this.onTap, this.on = false, this.mark, this.dim = false});
  final Widget child;
  final VoidCallback? onTap;
  final bool on, dim;

  /// True for the right answer, false for a wrong one.
  final bool? mark;
  @override
  Widget build(BuildContext context) {
    final c = mark == null ? (on ? Pigment.lapis : null) : (mark! ? _ok : Pigment.vermilion);
    return Semantics(
      selected: on,
      button: true,
      child: Opacity(
        opacity: dim ? .5 : 1,
        child: Material(
          color: c == null ? context.ink.surfaceContainerLowest : Color.alphaBlend(c.withValues(alpha: context.dark ? .45 : .17), context.ink.surfaceContainerLowest),
          shape: RoundedRectangleBorder(
            borderRadius: BorderRadius.circular(18),
            side: BorderSide(color: c ?? context.ink.outlineVariant, width: 2),
          ),
          clipBehavior: Clip.antiAlias,
          child: InkWell(
            onTap: onTap,
            child: Container(constraints: const BoxConstraints(minHeight: 58), padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 8), alignment: Alignment.center, child: child),
          ),
        ),
      ),
    );
  }
}

class _Listen extends StatefulWidget {
  const _Listen(this.ex, {super.key, this.auto = false, this.big = false});
  final Map ex;
  final bool auto, big;
  @override
  State<_Listen> createState() => _ListenState();
}

class _ListenState extends State<_Listen> {
  Timer? _soon;
  @override
  void initState() {
    super.initState();
    if (widget.auto) _soon = Timer(const Duration(milliseconds: 450), () => _play(widget.ex));
  }

  @override
  void dispose() {
    _soon?.cancel();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => widget.ex['c'] is! List
      ? const SizedBox.shrink()
      : Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            Hear(name: _clip(widget.ex), label: 'Hear it', size: widget.big ? 76 : 46, tint: Pigment.lapis, play: () => _play(widget.ex)),
            if (widget.big)
              Padding(
                padding: const EdgeInsets.only(left: 12),
                child: TextButton(onPressed: () => _play(widget.ex, speed: .7), child: const Text('Slower')),
              ),
          ],
        );
}

class Exercise extends StatelessWidget {
  const Exercise(this.ex, this.value, this.locked, this.zones, {super.key, required this.set, required this.done});
  final Map ex, zones;
  final dynamic value;
  final bool locked;
  final ValueChanged<dynamic> set;
  final VoidCallback done;

  void _tap(VoidCallback go) {
    HapticFeedback.selectionClick();
    go();
  }

  @override
  Widget build(BuildContext context) => switch (ex['k']) {
    'teach' => _teach(context),
    'pick' => _pick(context),
    'match' => _Match(ex, done),
    'sort' => _sort(context),
    'build' => _build(context),
    'tap' => _words(context),
    'mouth' => _place(context),
    'trace' => TraceBox('${ex['ar']}', done),
    'hold' => _Hold(ex, done),
    _ => _Record(ex, done),
  };

  Widget _teach(BuildContext context) {
    final l = ex['letter'] as Map?, e = ex['ex'] as Map?;
    return Column(
      children: [
        if (l != null) ...[
          MediaQuery.withNoTextScaling(child: Arabic(l.s('t'), size: 130, height: 1.5, color: onGround(context, Pigment.lapis))),
          Wrap(
            spacing: 12,
            runSpacing: 10,
            crossAxisAlignment: WrapCrossAlignment.center,
            alignment: WrapAlignment.center,
            children: [
              if (l.s('code').isNotEmpty || _code(l.s('t')) != null) Hear(name: '${_code(l.s('t'))}-n', label: 'Hear ${l['name']}', size: 72, tint: Pigment.lapis, play: () => voice.letter(_code(l.s('t'))!, 'n')),
              if (l['t'] != 'ا')
                for (final v in const ['a', 'i', 'u'])
                  Hear(name: '${_code(l.s('t'))}-$v', label: 'Hear ${l['name']} with a short $v', text: voiced(l.s('t'), v), size: 60, tint: Pigment.lapis, play: () => voice.letter(_code(l.s('t'))!, v)),
            ],
          ),
        ] else if (e != null) ...[
          Arabic('${e['t']}', quran: true, size: 46, mark: e['h'], align: TextAlign.center),
          _Listen(e, auto: true, big: true),
        ] else if (ex['ar'] != null)
          Arabic('${ex['ar']}', quran: false, size: 44, align: TextAlign.center, color: onGround(context, Pigment.lapis)),
        const SizedBox(height: 18),
        Text('${ex['title']}', textAlign: TextAlign.center, style: context.type.headlineMedium),
        if (l != null) Arabic(l.s('ar'), size: 24, height: 1.5),
        const SizedBox(height: 8),
        Text('${ex['text']}', textAlign: TextAlign.center, style: context.type.bodyLarge),
        if (l != null) ...[
          const SizedBox(height: 18),
          Mouth(zone: l.s('zone'), label: 'Where ${l['name']} is made'),
          const SizedBox(height: 14),
          Row(
            textDirection: TextDirection.rtl,
            children: [
              for (final (i, f) in l.l('forms').indexed)
                Expanded(
                  child: Column(
                    children: [
                      Arabic('$f', size: 34, height: 1.7),
                      Text(const ['Alone', 'Start', 'Middle', 'End'][i], style: context.type.labelSmall),
                    ],
                  ),
                ),
            ],
          ),
          for (final w in l.l('words').cast<Map>())
            Padding(
              padding: const EdgeInsets.only(top: 12),
              child: Row(
                children: [
                  _Listen(w),
                  Expanded(child: Arabic('${w['t']}', quran: true, size: 30, mark: w['h'])),
                ],
              ),
            ),
        ],
      ],
    );
  }

  static const _codes = 'ابتثجحخدذرزسشصضطظعغفقكلمنهوي';

  /// Sound files are named by the letter's own number.
  static String? _code(String c) => c == 'ء' || _codes.contains(c) ? c.codeUnitAt(0).toRadixString(16) : null;

  Widget _pick(BuildContext context) {
    final os = (ex['options'] as List).cast<Map>(), hear = ex['hear'] as Map?, show = ex['show'] as Map?, a = ex['a'];
    final letters = os.every((o) => o['ar'] is String && (o['ar'] as String).length <= 4), long = os.any((o) => '${o['t'] ?? ''}'.length > 22);
    Widget one(int i) => _Choice(
      on: value == i,
      mark: locked && a != null && (i == a || value == i) ? i == a : null,
      dim: locked && a != null && i != a && value != i,
      onTap: locked
          ? null
          : () => _tap(() {
              set(i);
              if (hear == null && os[i]['ex'] is Map) _play(os[i]['ex']);
            }),
      child: _Face(os[i], size: letters ? 46 : 30),
    );
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        if (hear != null) ...[
          if (ex['see'] == true || (locked && hear['t'] != null)) Arabic('${hear['t']}', quran: true, size: 42, mark: hear['h'], align: TextAlign.center),
          Center(child: _Listen(hear, auto: true, big: true)),
          const SizedBox(height: 18),
        ],
        if (show != null) ...[_Face(show, size: show['ar'] is String && (show['ar'] as String).length <= 5 ? 84 : 44), if (show['ex'] is Map) Center(child: _Listen(show['ex'], auto: true)), const SizedBox(height: 16)],
        if (ex['zone'] != null) ...[Mouth(zone: '${ex['zone']}'), const SizedBox(height: 12)],
        if (long)
          for (var i = 0; i < os.length; i++) Padding(padding: const EdgeInsets.only(bottom: 10), child: one(i))
        else
          for (var i = 0; i < os.length; i += 2)
            Padding(
              padding: const EdgeInsets.only(bottom: 12),
              child: IntrinsicHeight(
                child: Row(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Expanded(child: one(i)),
                    const SizedBox(width: 12),
                    Expanded(child: i + 1 < os.length ? one(i + 1) : const SizedBox.shrink()),
                  ],
                ),
              ),
            ),
        if (locked && ex['reveal'] is Map) ...[Arabic('${ex['reveal']['t']}', quran: true, size: 38, mark: ex['reveal']['h'], align: TextAlign.center), Center(child: _Listen(ex['reveal'], auto: true))],
      ],
    );
  }

  Widget _sort(BuildContext context) {
    final items = (ex['items'] as List).cast<Map>(), bins = ex['bins'] as List, v = value as List? ?? List.filled(items.length, null), at = v.indexOf(null), a = ex['a'] as List?;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        SizedBox(
          height: 150,
          child: Center(
            child: at < 0
                ? Text(locked ? '' : 'All sorted. Tap a card to take it back.', textAlign: TextAlign.center, style: context.type.bodyLarge)
                : TweenAnimationBuilder(
                    key: ValueKey(at),
                    tween: Tween(begin: context.still ? 1.0 : .6, end: 1.0),
                    duration: const Duration(milliseconds: 240),
                    curve: Curves.easeOutBack,
                    builder: (_, s, c) => Transform.scale(scale: s, child: c),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        _Face(items[at], size: 52),
                        if (items[at]['ex'] is Map) _Listen(items[at]['ex'], key: ValueKey(at), auto: true),
                      ],
                    ),
                  ),
          ),
        ),
        const SizedBox(height: 10),
        IntrinsicHeight(
          child: Row(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              for (final (b, name) in bins.indexed)
                Expanded(
                  child: Padding(
                    padding: const EdgeInsets.symmetric(horizontal: 5),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        _Choice(
                          onTap: locked || at < 0 ? null : () => _tap(() => set([for (final (i, x) in v.indexed) i == at ? b : x])),
                          child: Text('$name', textAlign: TextAlign.center, style: context.type.titleSmall),
                        ),
                        const SizedBox(height: 8),
                        for (final (i, x) in v.indexed)
                          if (x == b)
                            Padding(
                              padding: const EdgeInsets.only(bottom: 6),
                              child: _Choice(
                                mark: locked && a != null ? a[i] == b : null,
                                onTap: locked ? null : () => _tap(() => set([for (final (j, y) in v.indexed) j == i ? null : y])),
                                child: _Face(items[i], size: 24),
                              ),
                            ),
                      ],
                    ),
                  ),
                ),
            ],
          ),
        ),
      ],
    );
  }

  Widget _build(BuildContext context) {
    final tiles = (ex['tiles'] as List).cast<Map>(), v = value as List? ?? const [], join = '${ex['join'] ?? ''}', a = ex['a'] as List?;
    void flip(int i) => _tap(() => set(v.contains(i) ? [...v.where((x) => x != i)] : [...v, i]));
    final wrong = locked && a != null && !isRight(ex, value);
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Center(child: _Listen(ex['hear'], auto: true, big: true)),
        const SizedBox(height: 18),
        GestureDetector(
          onTap: locked || v.isEmpty ? null : () => flip(v.last as int),
          child: Container(
            constraints: const BoxConstraints(minHeight: 92),
            padding: const EdgeInsets.symmetric(horizontal: 12),
            alignment: Alignment.center,
            decoration: BoxDecoration(
              border: Border(bottom: BorderSide(color: context.ink.outline, width: 2)),
            ),
            child: Arabic(v.map((i) => tiles[i as int]['ar']).join(join), quran: true, size: 42, align: TextAlign.center),
          ),
        ),
        const SizedBox(height: 18),
        Wrap(
          textDirection: TextDirection.rtl,
          alignment: WrapAlignment.center,
          spacing: 10,
          runSpacing: 10,
          children: [
            for (final (i, t) in tiles.indexed)
              Opacity(
                opacity: v.contains(i) ? .3 : 1,
                child: IntrinsicWidth(
                  child: ConstrainedBox(
                    constraints: const BoxConstraints(minWidth: 66),
                    child: _Choice(onTap: locked || v.contains(i) ? null : () => flip(i), child: _Face(t, size: 32)),
                  ),
                ),
              ),
          ],
        ),
        if (!locked && v.isNotEmpty) TextButton(onPressed: () => flip(v.last as int), child: const Text('Take the last one back')),
        if (wrong)
          Padding(
            padding: const EdgeInsets.only(top: 14),
            child: Arabic(a.map((i) => tiles[i as int]['ar']).join(join), quran: true, size: 40, align: TextAlign.center, color: onGround(context, _ok)),
          ),
      ],
    );
  }

  Widget _words(BuildContext context) {
    final v = value as List? ?? const [], groups = ex['a'] as List?, ok = {for (final g in groups ?? const []) ...(g as List)};
    final n = groups?.length ?? (ex['count'] as num? ?? 1);
    return Column(
      children: [
        _Listen(ex['hear'], big: true),
        const SizedBox(height: 10),
        Text('${n == 1 ? 'One place' : '$n places'}${locked ? '' : ', ${v.length} tapped'}', style: context.type.bodyMedium),
        const SizedBox(height: 10),
        Wrap(
          textDirection: TextDirection.rtl,
          alignment: WrapAlignment.center,
          spacing: 4,
          runSpacing: 6,
          children: [
            for (final (i, w) in (ex['words'] as List).indexed)
              Semantics(
                button: true,
                selected: v.contains(i),
                child: InkWell(
                  borderRadius: BorderRadius.circular(12),
                  onTap: locked ? null : () => _tap(() => set(v.contains(i) ? [...v.where((x) => x != i)] : [...v, i])),
                  child: AnimatedContainer(
                    duration: const Duration(milliseconds: 160),
                    padding: const EdgeInsets.symmetric(horizontal: 9),
                    decoration: BoxDecoration(
                      borderRadius: BorderRadius.circular(12),
                      color: locked && groups != null
                          ? (ok.contains(i)
                                ? _ok.withValues(alpha: .28)
                                : v.contains(i)
                                ? Pigment.vermilion.withValues(alpha: .28)
                                : null)
                          : v.contains(i)
                          ? Pigment.gold.withValues(alpha: .45)
                          : null,
                    ),
                    child: Arabic('$w', quran: true, size: 33),
                  ),
                ),
              ),
          ],
        ),
      ],
    );
  }

  Widget _place(BuildContext context) {
    final zs = (ex['zones'] as List).cast<String>(), a = ex['a'] as int?;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        MediaQuery.withNoTextScaling(child: _Face(ex['show'] as Map, size: 62)),
        Mouth(pins: zs, chosen: value as int?, answer: locked ? a : null, onPick: locked ? null : (i) => _tap(() => set(i))),
        const SizedBox(height: 12),
        for (final (i, z) in zs.indexed)
          Padding(
            padding: const EdgeInsets.only(bottom: 8),
            child: _Choice(
              on: value == i,
              mark: locked && a != null && (i == a || value == i) ? i == a : null,
              onTap: locked ? null : () => _tap(() => set(i)),
              child: Text('${i + 1}.  ${_zones(z)}', textAlign: TextAlign.center, style: context.type.titleSmall),
            ),
          ),
      ],
    );
  }

  String _zones(String z) => '${(zones[z] as Map?)?['title'] ?? z}';
}

class _Match extends StatefulWidget {
  const _Match(this.ex, this.done);
  final Map ex;
  final VoidCallback done;
  @override
  State<_Match> createState() => _MatchState();
}

class _MatchState extends State<_Match> {
  late final List _pairs = widget.ex['pairs'];
  late final List<int> _right = List.generate(_pairs.length, (i) => i)..sort((a, b) => ((a * 7 + 3) % 5) != ((b * 7 + 3) % 5) ? ((a * 7 + 3) % 5) - ((b * 7 + 3) % 5) : b - a);
  (int, int)? _on;
  final _got = <int>{};
  (int, int)? _bad;

  void _tap(int side, int i) {
    HapticFeedback.selectionClick();
    final on = _on;
    if (on == null || on.$1 == side) return setState(() => _on = (side, i));
    if (on.$2 == i) {
      setState(() {
        _got.add(i);
        _on = null;
      });
      if (_got.length == _pairs.length) Future.delayed(const Duration(milliseconds: 400), widget.done);
    } else {
      HapticFeedback.heavyImpact();
      setState(() {
        _bad = (side, i);
        _on = null;
      });
      Future.delayed(const Duration(milliseconds: 480), () => mounted ? setState(() => _bad = null) : null);
    }
  }

  @override
  Widget build(BuildContext context) {
    Widget cell(int side, int i) =>
        _Choice(on: _on == (side, i), mark: _got.contains(i) ? true : (_bad == (side, i) ? false : null), onTap: _got.contains(i) ? null : () => _tap(side, i), child: _Face((_pairs[i] as List)[side] as Map));
    return Column(
      children: [
        for (var r = 0; r < _pairs.length; r++)
          Padding(
            padding: const EdgeInsets.only(bottom: 12),
            child: IntrinsicHeight(
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Expanded(child: cell(0, r)),
                  const SizedBox(width: 14),
                  Expanded(child: cell(1, _right[r])),
                ],
              ),
            ),
          ),
      ],
    );
  }
}

/// Write a letter over its grey shape. It is judged by how much of it is covered.
class TraceBox extends StatefulWidget {
  const TraceBox(this.letter, this.done, {super.key});
  final String letter;
  final VoidCallback done;
  @override
  State<TraceBox> createState() => _TraceBoxState();
}

class _TraceBoxState extends State<TraceBox> {
  static const _s = 300.0;
  final _lines = <List<Offset>>[], _goal = <Offset>[], _hit = <int>{};
  int _all = 0, _stray = 0;
  bool _over = false;
  String _msg = 'Trace over the grey letter';

  @override
  void initState() {
    super.initState();
    _shape();
  }

  static TextPainter glyph(String t, Color c) {
    TextPainter make(double size) => TextPainter(
      text: TextSpan(
        text: t,
        style: TextStyle(fontFamily: t.contains('ي') ? 'Amiri' : 'Hafs', fontSize: size, color: c, height: 1.6),
      ),
      textDirection: TextDirection.rtl,
    )..layout();
    final p = make(170), k = math.min(1.0, 250 / math.max(p.width, 1));
    return k < 1 ? make(170 * k) : p;
  }

  Future<void> _shape() async {
    final rec = ui.PictureRecorder(), p = glyph(widget.letter, const Color(0xFF000000));
    p.paint(Canvas(rec), Offset((_s - p.width) / 2, (_s - p.height) / 2));
    final img = await rec.endRecording().toImage(_s.toInt(), _s.toInt()), px = await img.toByteData();
    img.dispose();
    if (px == null || !mounted) return;
    for (var y = 3; y < _s; y += 6) {
      for (var x = 3; x < _s; x += 6) {
        if (px.getUint8(((y * _s + x) * 4 + 3).toInt()) > 100) _goal.add(Offset(x.toDouble(), y.toDouble()));
      }
    }
  }

  void _mark(Offset a, Offset b) {
    final n = math.max(1, ((b - a).distance / 6).ceil());
    for (var i = 1; i <= n; i++) {
      final p = Offset.lerp(a, b, i / n)!;
      var near = false;
      for (final (k, g) in _goal.indexed) {
        if ((g.dx - p.dx).abs() < 17 && (g.dy - p.dy).abs() < 17) {
          near = true;
          _hit.add(k);
        }
      }
      _all++;
      if (!near) _stray++;
    }
  }

  void _up() {
    if (_over || _all == 0) return;
    final full = _goal.isEmpty ? 0.0 : _hit.length / _goal.length;
    setState(() {
      if (_all > 20 && _stray / _all > .45) {
        _msg = 'Stay on the letter. Clear it and try again.';
      } else if (full > .86) {
        _over = true;
        _msg = 'Well written';
      } else {
        _msg = '${(full * 100).round()}% covered. Keep going.';
      }
    });
    if (_over) {
      HapticFeedback.mediumImpact();
      widget.done();
    }
  }

  void _clear() => setState(() {
    _lines.clear();
    _hit.clear();
    _all = _stray = 0;
    _msg = 'Trace over the grey letter';
  });

  @override
  Widget build(BuildContext context) => Column(
    children: [
      LayoutBuilder(
        builder: (context, box) {
          final side = math.min(box.maxWidth, 380.0), k = _s / side;
          return Semantics(
            label: 'Trace ${widget.letter} with your finger',
            child: Listener(
              onPointerDown: _over
                  ? null
                  : (e) => setState(() {
                      final p = e.localPosition * k;
                      _lines.add([p]);
                      _mark(p, p);
                    }),
              onPointerMove: _over
                  ? null
                  : (e) => setState(() {
                      if (_lines.isEmpty) return;
                      final p = e.localPosition * k;
                      _mark(_lines.last.last, p);
                      _lines.last.add(p);
                    }),
              onPointerUp: (_) => _up(),
              child: GestureDetector(
                // Keeps the page from scrolling under the finger.
                onVerticalDragUpdate: (_) {},
                onHorizontalDragUpdate: (_) {},
                child: Container(
                  width: side,
                  height: side,
                  decoration: BoxDecoration(
                    color: context.ink.surfaceContainerLowest,
                    borderRadius: BorderRadius.circular(24),
                    border: Border.all(color: _over ? _ok : context.ink.outlineVariant, width: 2),
                  ),
                  child: CustomPaint(painter: _TracePaint(widget.letter, _lines, context.ink.onSurface.withValues(alpha: .18), _all)),
                ),
              ),
            ),
          );
        },
      ),
      const SizedBox(height: 10),
      Semantics(liveRegion: true, child: Text(_msg, style: context.type.titleMedium)),
      if (!_over) TextButton(onPressed: _clear, child: const Text('Clear')),
    ],
  );
}

class _TracePaint extends CustomPainter {
  _TracePaint(this.letter, this.lines, this.grey, this.n);
  final String letter;
  final List<List<Offset>> lines;
  final Color grey;
  final int n;
  @override
  void paint(Canvas canvas, Size size) {
    canvas.clipRRect(RRect.fromRectAndRadius(Offset.zero & size, const Radius.circular(22)));
    canvas.scale(size.width / 300);
    final p = _TraceBoxState.glyph(letter, grey);
    p.paint(canvas, Offset((300 - p.width) / 2, (300 - p.height) / 2));
    final pen = Paint()
      ..color = const Color(0xFFC9962F)
      ..strokeWidth = 21
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round
      ..style = PaintingStyle.stroke;
    for (final l in lines) {
      l.length == 1 ? canvas.drawCircle(l.first, 10.5, Paint()..color = pen.color) : canvas.drawPath(Path()..addPolygon(l, false), pen);
    }
  }

  @override
  bool shouldRepaint(_TracePaint o) => o.n != n || o.letter != letter;
}

class _Hold extends StatefulWidget {
  const _Hold(this.ex, this.done);
  final Map ex;
  final VoidCallback done;
  @override
  State<_Hold> createState() => _HoldState();
}

class _HoldState extends State<_Hold> with SingleTickerProviderStateMixin {
  static const _beat = 620;
  late final int _want = (widget.ex['counts'] as num).toInt();
  late final _ring = AnimationController(
    vsync: this,
    duration: Duration(milliseconds: _beat * _want),
  );
  final _watch = Stopwatch();
  Timer? _tick;
  int _n = 0;
  bool _ok = false;
  String _msg = 'Press and hold. Let go on the last count.';

  @override
  void dispose() {
    _tick?.cancel();
    _ring.dispose();
    super.dispose();
  }

  void _down() {
    if (_ok) return;
    voice.hush();
    HapticFeedback.selectionClick();
    _watch
      ..reset()
      ..start();
    _ring.forward(from: 0);
    setState(() {
      _n = 1;
      _msg = 'Say it and hold';
    });
    _tick = Timer.periodic(const Duration(milliseconds: _beat), (_) {
      HapticFeedback.selectionClick();
      setState(() => _n++);
    });
  }

  void _up() {
    if (!_watch.isRunning) return;
    _watch.stop();
    _tick?.cancel();
    _ring.stop();
    final held = _watch.elapsedMilliseconds / _beat;
    setState(() {
      if ((held - _want).abs() <= .75) {
        _ok = true;
        _msg = '$_want counts. Just right.';
      } else {
        _msg = held < _want ? 'That was about ${math.max(1, held.round())}. Hold it longer.' : 'That was about ${held.round()}. Let go sooner.';
        _n = 0;
        _ring.value = 0;
      }
    });
    if (_ok) widget.done();
  }

  @override
  Widget build(BuildContext context) => Column(
    children: [
      Arabic('${widget.ex['ex']['t']}', quran: true, size: 44, mark: widget.ex['ex']['h'], align: TextAlign.center),
      _Listen(widget.ex['ex'], auto: true),
      const SizedBox(height: 20),
      Row(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          for (var i = 0; i < _want; i++)
            Container(
              width: 16,
              height: 16,
              margin: const EdgeInsets.symmetric(horizontal: 5),
              decoration: BoxDecoration(shape: BoxShape.circle, color: i < _n ? Pigment.gold : context.ink.surfaceContainerHigh),
            ),
        ],
      ),
      const SizedBox(height: 18),
      Listener(
        onPointerDown: (_) => _down(),
        onPointerUp: (_) => _up(),
        onPointerCancel: (_) => _up(),
        child: GestureDetector(
          onVerticalDragUpdate: (_) {},
          child: AnimatedBuilder(
            animation: _ring,
            builder: (context, _) => SizedBox.square(
              dimension: 156,
              child: Stack(
                fit: StackFit.expand,
                children: [
                  CircularProgressIndicator(value: _ring.value, strokeWidth: 9, color: Pigment.gold, backgroundColor: context.ink.surfaceContainerHigh),
                  Center(
                    child: Container(
                      width: 124,
                      height: 124,
                      alignment: Alignment.center,
                      decoration: const BoxDecoration(color: Pigment.lapis, shape: BoxShape.circle),
                      child: Text(_n == 0 ? 'Hold' : '$_n', style: context.type.headlineMedium!.copyWith(color: Colors.white)),
                    ),
                  ),
                ],
              ),
            ),
          ),
        ),
      ),
      const SizedBox(height: 14),
      Semantics(
        liveRegion: true,
        child: Text(_msg, textAlign: TextAlign.center, style: context.type.titleMedium),
      ),
    ],
  );
}

/// Say it yourself and compare. The recording never leaves the phone.
class _Record extends StatefulWidget {
  const _Record(this.ex, this.done);
  final Map ex;
  final VoidCallback done;
  @override
  State<_Record> createState() => _RecordState();
}

class _RecordState extends State<_Record> {
  AudioRecorder? _mic;
  StreamSubscription? _loud;
  Timer? _limit;
  String _path = '', _state = 'idle';
  double _level = 0;

  @override
  void dispose() {
    _limit?.cancel();
    _loud?.cancel();
    _mic?.dispose();
    if (_path.isNotEmpty) File(_path).delete().ignore();
    super.dispose();
  }

  Future<void> _start() async {
    voice.hush();
    try {
      final mic = _mic ??= AudioRecorder();
      if (!await mic.hasPermission()) throw const FileSystemException();
      final d = await api.dir('private');
      _path = '${d!.path}/say.m4a';
      await mic.start(const RecordConfig(numChannels: 1), path: _path);
      _loud = mic.onAmplitudeChanged(const Duration(milliseconds: 90)).listen((a) => mounted ? setState(() => _level = ((a.current + 50) / 50).clamp(0, 1)) : null);
      _limit = Timer(const Duration(seconds: 15), _stop);
      setState(() => _state = 'on');
    } catch (_) {
      if (!mounted) return;
      setState(() => _state = 'no');
      widget.done();
    }
  }

  Future<void> _stop() async {
    _limit?.cancel();
    await _loud?.cancel();
    await _mic?.stop();
    if (!mounted) return;
    setState(() {
      _state = 'have';
      _level = 0;
    });
    widget.done();
  }

  @override
  Widget build(BuildContext context) => Column(
    children: [
      Arabic('${widget.ex['ex']['t']}', quran: true, size: 46, mark: widget.ex['ex']['h'], align: TextAlign.center),
      _Listen(widget.ex['ex'], auto: true, big: true),
      const SizedBox(height: 20),
      SizedBox(
        height: 46,
        child: Row(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            for (var i = 0; i < 15; i++)
              AnimatedContainer(
                duration: const Duration(milliseconds: 90),
                width: 6,
                height: 6 + 40 * _level * (.4 + .6 * math.sin(i * 1.7 + _level * 9).abs()),
                margin: const EdgeInsets.symmetric(horizontal: 3),
                decoration: BoxDecoration(color: _state == 'on' ? Pigment.vermilion : context.ink.surfaceContainerHigh, borderRadius: BorderRadius.circular(3)),
              ),
          ],
        ),
      ),
      const SizedBox(height: 14),
      Wrap(
        spacing: 10,
        runSpacing: 10,
        alignment: WrapAlignment.center,
        children: [
          _state == 'on'
              ? FilledButton.icon(
                  onPressed: _stop,
                  style: FilledButton.styleFrom(backgroundColor: Pigment.vermilion, foregroundColor: Colors.white),
                  icon: const Icon(Icons.stop_rounded),
                  label: const Text('Stop'),
                )
              : OutlinedButton.icon(onPressed: _start, icon: const Icon(Icons.mic_none_rounded), label: Text(_state == 'have' ? 'Record again' : 'Record yourself')),
          if (_state == 'have') OutlinedButton.icon(onPressed: () => voice.own(_path), icon: const Icon(Icons.play_arrow_rounded), label: const Text('Hear yourself')),
        ],
      ),
      const SizedBox(height: 12),
      Text(
        switch (_state) {
          'no' => 'The microphone is not available. Say it out loud, then continue.',
          'have' => 'Compare the two. Is the length the same? Is the letter as clear?',
          _ => 'Your recording stays on this phone. Nothing is sent.',
        },
        textAlign: TextAlign.center,
        style: context.type.bodyMedium,
      ),
    ],
  );
}
