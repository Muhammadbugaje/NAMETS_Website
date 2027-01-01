import 'dart:async';

import 'package:flutter/material.dart';

import '../core/api.dart';
import '../core/data.dart';
import '../core/session.dart';
import '../ui/form.dart';
import '../ui/kit.dart';
import '../ui/theme.dart';
import 'study.dart' show Answered, Option2;

class CbtPage extends StatefulWidget {
  const CbtPage({super.key});
  @override
  State<CbtPage> createState() => _CbtPageState();
}

class _CbtPageState extends State<CbtPage> {
  @override
  Widget build(BuildContext context) => Leaf(
    title: 'Practise for a test',
    note: 'Questions are picked fresh each time, with a clock like the real exam',
    tint: Pigment.lapis,
    path: '/cbt',
    build: (context, d) {
      d as Map;
      if (d['enabled'] == false) return const [Empty('CBT practice is closed for now.', icon: Icons.timer_off_outlined)];
      return [
        const SizedBox(height: 16),
        Group([
          for (final c in d.l('courses').cast<Map>())
            Line(
              c.s('name'),
              note: '${c['description']}, ${count(c.i('questions'), 'question')}',
              icon: Icons.functions_rounded,
              tint: Pigment.lapis,
              onTap: c.i('questions') == 0 ? () => context.say('This course has no questions yet.') : () => context.open(CbtSetup(c, d.m('options'))),
            ),
        ]),
        const Heading('A test from your tutor', note: 'Type the code you were given'),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 20),
          child: Questions(
            asks: [
              const Ask('code', 'Test code'),
              Ask('reg', 'Registration number', start: session.me.s('matric_number')),
            ],
            button: 'Find the test',
            send: (v) async {
              final t = await api.fresh('/cbt/hosted/lookup?code=${Uri.encodeQueryComponent('${v['code']}')}&reg=${Uri.encodeQueryComponent('${v['reg']}')}') as Map;
              if (context.mounted) context.open(CbtSetup(t.m('course'), d.m('options'), hosted: t, reg: '${v['reg']}'));
            },
          ),
        ),
        const Say('Tests need a connection: the site keeps the answers and marks your work.', pad: EdgeInsets.fromLTRB(20, 24, 20, 0)),
      ];
    },
  );
}

class CbtSetup extends StatelessWidget {
  const CbtSetup(this.c, this.o, {super.key, this.hosted, this.reg = ''});
  final Map c, o;
  final Map? hosted;
  final String reg;
  @override
  Widget build(BuildContext context) {
    final least = o.i('min_count'), most = o.i('max_count'), own = hosted == null, have = c.i('questions');
    final counts = {least, 10, 20, 30, 40, o.i('default_count'), most}.where((n) => n >= least && n <= most && (n <= have || n == least)).toList()..sort();
    final start = counts.contains(o.i('default_count')) ? o.i('default_count') : counts.last;
    return FormPage(
      title: own ? c.s('name') : hosted!.s('title'),
      note: own ? null : '${c['name']}, ${hosted!['num_questions']} questions. Your tutor has chosen the settings.',
      asks: [
        if (own) Ask('num_questions', 'How many questions', sort: Sort.choice, options: [for (final n in counts) ('$n', '$n questions')], start: '$start'),
        if (own && o.b('allow_difficulty')) const Ask('difficulty', 'How hard', sort: Sort.choice, options: [('mixed', 'A mix'), ('easy', 'Easy'), ('medium', 'Medium'), ('hard', 'Hard')], start: 'mixed'),
        if (own && o.b('allow_topic') && c.l('topics').isNotEmpty) Ask('topic', 'Topic', sort: Sort.choice, options: [('', 'Every topic'), ...choices(c.l('topics'))], start: ''),
        Ask('student_name', 'Your name', start: session.me.s('full_name')),
        Ask('student_email', 'Your email', sort: Sort.email, start: session.me.s('email')),
      ],
      button: 'Go to the test',
      done: '',
      send: (v) async {
        final t =
            await api.post('/cbt/start', {
                  'course': c['slug'],
                  'difficulty': '${v['difficulty'] ?? 'mixed'}' == 'mixed' ? '' : v['difficulty']!,
                  'topic': v['topic'] ?? '',
                  'num_questions': own ? int.parse('${v['num_questions']}') : hosted!.i('num_questions'),
                  'student_name': v['student_name']!,
                  'student_email': v['student_email']!,
                  if (!own) 'hosted_code': hosted!['access_code'],
                  if (!own) 'reg_number': reg,
                })
                as Map;
        if (context.mounted) Navigator.pushReplacement(context, MaterialPageRoute(builder: (_) => CbtTest(t)));
      },
    );
  }
}

class CbtTest extends StatefulWidget {
  const CbtTest(this.test, {super.key});
  final Map test;
  @override
  State<CbtTest> createState() => _CbtTestState();
}

class _CbtTestState extends State<CbtTest> with WidgetsBindingObserver {
  late Map _t = widget.test;
  Map? _result;
  bool _begun = false, _busy = false;
  int _at = 0;
  final _answers = <String, String>{}, _flags = <int>{};
  DateTime? _ends;
  Timer? _clock, _save;

  String get _key => _t.s('session_key');
  List get _qs => _t.l('questions');

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _clock?.cancel();
    _save?.cancel();
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState s) {
    if (!_begun || _result != null) return;
    if (s == AppLifecycleState.paused) {
      api.post('/cbt/$_key/tab-switch', {'delta': 1}).then((r) => mounted && (r as Map).b('should_warn') ? context.say('You have left the test ${r['switches']} times. This is recorded.') : null).ignore();
    }
    if (s == AppLifecycleState.resumed) _beat();
  }

  Future<void> _begin() async {
    final t = await api.post('/cbt/$_key/begin') as Map;
    if (!mounted) return;
    final limit = t.i('time_limit_seconds'), from = DateTime.now();
    setState(() {
      _t = t;
      _begun = true;
      _ends = limit > 0 ? from.add(Duration(seconds: limit)) : null;
      for (final q in _qs.cast<Map>()) {
        if (q['saved_answer'] != null) _answers['${q['id']}'] = q.s('saved_answer');
      }
    });
    _clock = Timer.periodic(const Duration(seconds: 1), (_) => _beat());
  }

  void _beat() {
    if (!mounted || _result != null) return;
    if (_ends != null && DateTime.now().isAfter(_ends!) && !_busy) {
      _submit().catchError((Object e) => mounted ? context.say(why(e)) : null);
    }
    setState(() {});
  }

  void _pick(String id, String o) {
    setState(() => _answers[id] = o);
    _save?.cancel();
    _save = Timer(const Duration(milliseconds: 800), () => api.post('/cbt/$_key/answers', {'answers': _answers, 'flagged': _flags.toList(), 'current_question': _at + 1}).ignore());
  }

  Future<void> _submit() async {
    if (_busy) return;
    _busy = true;
    _save?.cancel();
    try {
      final r = await api.post('/cbt/$_key/submit', {'answers': _answers, 'flagged': _flags.toList()}) as Map;
      _clock?.cancel();
      if (mounted) setState(() => _result = r);
    } finally {
      _busy = false;
    }
  }

  Future<void> _ask() async {
    final left = _qs.length - _answers.length;
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        title: const Text('Hand in now?'),
        content: Text(left == 0 ? 'You have answered every question.' : 'You have not answered ${count(left, 'question')}.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(c, false), child: const Text('Keep working')),
          FilledButton(onPressed: () => Navigator.pop(c, true), child: const Text('Hand in')),
        ],
      ),
    );
    if (ok == true) await _submit();
  }

  Future<void> _leave() async {
    if (!_begun || _result != null) return Navigator.pop(context);
    final ok = await showDialog<bool>(
      context: context,
      builder: (c) => AlertDialog(
        title: const Text('Leave the test?'),
        content: const Text('The clock keeps running and this attempt will not be marked.'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(c, true), child: const Text('Leave')),
          FilledButton(onPressed: () => Navigator.pop(c, false), child: const Text('Stay')),
        ],
      ),
    );
    if (ok == true && mounted) Navigator.pop(context);
  }

  @override
  Widget build(BuildContext context) {
    final left = _ends?.difference(DateTime.now()).inSeconds.clamp(0, 1 << 30);
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (did, _) => did ? null : _leave(),
      child: Scaffold(
        appBar: AppBar(
          title: Text(_t.m('course').s('name')),
          actions: [
            if (_begun && _result == null && left != null)
              Padding(
                padding: const EdgeInsets.only(right: 20),
                child: Center(
                  child: Text(
                    '${left ~/ 60}:${'${left % 60}'.padLeft(2, '0')}',
                    semanticsLabel: '${left ~/ 60} minutes left',
                    style: context.type.titleLarge!.copyWith(color: left < 60 ? context.ink.error : null, fontFeatures: const [FontFeature.tabularFigures()]),
                  ),
                ),
              ),
          ],
        ),
        body: _result != null
            ? _marks(_result!)
            : _begun
            ? _question()
            : _before(),
      ),
    );
  }

  Widget _before() {
    final p = _t.m('pretest');
    return ListView(
      padding: const EdgeInsets.fromLTRB(20, 20, 20, 40),
      children: [
        for (final part in p.s('verse').split(RegExp(r'[\r\n]+')).where((s) => s.trim().isNotEmpty))
          RegExp('[ء-ي]').hasMatch(part)
              ? Arabic(part, quran: true, size: 28, align: TextAlign.center)
              : Padding(
                  padding: const EdgeInsets.only(top: 8),
                  child: Text(part, textAlign: TextAlign.center, style: context.type.bodyLarge),
                ),
        const SizedBox(height: 22),
        Text(p.s('message'), textAlign: TextAlign.center, style: context.type.titleMedium),
        if (_t.m('course').s('instructions').isNotEmpty)
          Padding(
            padding: const EdgeInsets.only(top: 16),
            child: Text(_t.m('course').s('instructions'), style: context.type.bodyLarge),
          ),
        const SizedBox(height: 26),
        Text('${count(_qs.length, 'question')}. The clock starts when you tap begin. Leaving the app during the test is recorded.', textAlign: TextAlign.center, style: context.type.bodyMedium),
        const SizedBox(height: 18),
        Doing('Begin', _begin),
      ],
    );
  }

  Widget _question() {
    final q = _qs[_at] as Map, id = '${q['id']}', n = q.i('id'), last = _at + 1 == _qs.length;
    return Column(
      children: [
        Expanded(
          child: ListView(
            padding: const EdgeInsets.fromLTRB(20, 4, 20, 20),
            children: [
              Row(
                children: [
                  Expanded(child: Text('Question ${_at + 1} of ${_qs.length}', style: context.type.titleSmall)),
                  TextButton.icon(
                    onPressed: () => setState(() => _flags.contains(n) ? _flags.remove(n) : _flags.add(n)),
                    icon: Icon(_flags.contains(n) ? Icons.flag_rounded : Icons.outlined_flag_rounded),
                    label: Text(_flags.contains(n) ? 'Marked' : 'Mark for later'),
                  ),
                ],
              ),
              const SizedBox(height: 10),
              SelectableText(q.s('text'), style: context.type.titleLarge),
              const SizedBox(height: 18),
              for (final e in q.m('options').entries)
                if ('${e.value}'.isNotEmpty) Option2('${e.value}', letter: '${e.key}'.toUpperCase(), on: _answers[id] == e.key, onTap: () => _pick(id, '${e.key}')),
              const SizedBox(height: 14),
              Wrap(
                spacing: 6,
                runSpacing: 6,
                children: [
                  for (final (i, x) in _qs.cast<Map>().indexed)
                    Semantics(
                      label: 'Question ${i + 1}${_answers.containsKey('${x['id']}') ? ', answered' : ''}',
                      button: true,
                      excludeSemantics: true,
                      child: InkWell(
                        borderRadius: BorderRadius.circular(12),
                        onTap: () => setState(() => _at = i),
                        child: Container(
                          width: 44,
                          height: 44,
                          alignment: Alignment.center,
                          decoration: BoxDecoration(
                            borderRadius: BorderRadius.circular(12),
                            color: _flags.contains(x['id']) ? Pigment.gold : (_answers.containsKey('${x['id']}') ? Pigment.green : context.ink.surfaceContainerHigh),
                            border: i == _at ? Border.all(color: context.ink.onSurface, width: 2) : null,
                          ),
                          child: Text(
                            '${i + 1}',
                            textScaler: TextScaler.noScaling,
                            style: context.type.labelLarge!.copyWith(color: _flags.contains(x['id']) ? Pigment.night : (_answers.containsKey('${x['id']}') ? Colors.white : null)),
                          ),
                        ),
                      ),
                    ),
                ],
              ),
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
                  child: last ? Doing('Hand in', _ask) : FilledButton(onPressed: () => setState(() => _at++), child: const Text('Next')),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }

  Widget _marks(Map r) => ListView(
    padding: const EdgeInsets.only(top: 20, bottom: 40),
    children: [
      Text('${(r['percentage'] as num? ?? 0).round()}%', textAlign: TextAlign.center, style: context.type.displayLarge),
      Text('${r['score']} of ${r['total']} right in ${length((r.i('time_taken_seconds') / 60).ceil())}', textAlign: TextAlign.center, style: context.type.titleMedium),
      for (final (k, t) in const [('per_topic', 'By topic'), ('per_difficulty', 'By how hard')])
        if (r.m(k).isNotEmpty) ...[
          Heading(t),
          Group([
            for (final e in r.m(k).entries)
              Line('${e.key}'.isEmpty ? 'Other' : '${e.key}'.replaceRange(0, 1, '${e.key}'[0].toUpperCase()), tail: Text('${(e.value as Map)['correct']} of ${(e.value as Map)['total']}', style: context.type.titleSmall)),
          ]),
        ],
      if (r.b('show_answers') && r.l('review').isNotEmpty) ...[
        const Heading('Your answers'),
        for (final (i, q) in r.l('review').cast<Map>().indexed)
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
            child: Panel(
              child: Builder(
                builder: (context) {
                  final ks = q.m('options').keys.toList();
                  return Answered(i + 1, q.s('text'), [for (final k in ks) '${q.m('options')[k]}'], ks.indexOf(q['your_answer']), ks.indexOf(q['correct_option']), q.s('explanation'));
                },
              ),
            ),
          ),
      ],
      Padding(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 0),
        child: FilledButton(onPressed: () => Navigator.pop(context), child: const Text('Done')),
      ),
    ],
  );
}
