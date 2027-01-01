import 'package:flutter/material.dart';

import '../core/api.dart';
import '../core/audio.dart';
import '../core/data.dart';
import '../core/session.dart';
import '../core/store.dart';
import '../ui/kit.dart';
import '../ui/theme.dart';
import 'quran.dart';

const _tint = Pigment.plum;

/// A plan: one surah, so many ayahs a day. Kept on the phone, and on the account too.
class MemorizePage extends StatefulWidget {
  const MemorizePage({super.key});
  @override
  State<MemorizePage> createState() => _MemorizePageState();
}

class _MemorizePageState extends State<MemorizePage> {
  List<Map> _plans = const [];

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    if (!session.on) return;
    try {
      final d = await api.get('/islam/memorize/plans', mine: true);
      if (mounted) setState(() => _plans = rows(d));
    } catch (_) {
      // Plans on this phone still show.
    }
  }

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: store,
    builder: (context, _) => Leaf(
      title: 'Memorise the Qur’an',
      note: 'Hear it, say it, cover it, and say it again. A few ayahs each day.',
      src: art('study-hub/lib-quran'),
      tint: _tint,
      path: '/islam/quran/surahs',
      build: (context, d) {
        final all = rows(d), here = store.map('memorize');
        final begun = <(int, int, int)>[
          for (final p in _plans) (p.i('surah'), p.i('completed_ayahs'), p.i('total_verses')),
          for (final e in here.entries)
            if (!_plans.any((p) => '${p['surah']}' == e.key)) (int.parse(e.key), (e.value as List).length, all[int.parse(e.key) - 1].i('verses_count')),
        ];
        return [
          if (begun.isNotEmpty) ...[
            const Heading('You are memorising', top: 18),
            for (final (s, got, of) in begun)
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 0, 16, 10),
                child: Panel(
                  onTap: () => context.open(Practise(s, plan: _plans.where((p) => p.i('surah') == s).firstOrNull)).then((_) => _load()),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(all[s - 1].s('name_translit'), style: context.type.titleLarge),
                      const SizedBox(height: 10),
                      LinearProgressIndicator(value: of == 0 ? 0 : (got / of).clamp(0, 1), borderRadius: BorderRadius.circular(4), color: onGround(context, _tint)),
                      const SizedBox(height: 6),
                      Text('$got of $of ayahs', style: context.type.bodySmall),
                    ],
                  ),
                ),
              ),
          ],
          const Heading('Choose a surah', note: 'The short ones at the end are the best place to start'),
          Many(114, (context, i) {
            final s = all[113 - i];
            return Line(
              s.s('name_translit'),
              note: '${count(s.i('verses_count'), 'ayah')}, ${s['name_en']}',
              lead: SizedBox(width: 44, child: Arabic(s.s('name_ar'), size: 17, height: 1.3, align: TextAlign.center, lines: 2)),
              onTap: () => context.open(Practise(s['number'] as int, plan: _plans.where((p) => p['surah'] == s['number']).firstOrNull)).then((_) => _load()),
            );
          }),
        ];
      },
    ),
  );
}

class Practise extends StatefulWidget {
  const Practise(this.surah, {super.key, this.plan});
  final int surah;
  final Map? plan;
  @override
  State<Practise> createState() => _PractiseState();
}

class _PractiseState extends State<Practise> {
  Map? _d;
  int _at = 1, _repeat = 5;
  bool _hidden = false;
  late Map? _plan = widget.plan;

  List get _done => store.map('memorize')['${widget.surah}'] as List? ?? const [];

  @override
  void initState() {
    super.initState();
    Pack.find('quran/${widget.surah}').then((d) {
      if (!mounted || d == null) return;
      final n = (d as Map).l('ayahs').length, first = widget.surah == 1 ? 2 : 1;
      var at = _plan?.i('next_ayah') ?? 0;
      if (at < first) {
        at = first;
        while (at < n && _done.contains(at)) {
          at++;
        }
      }
      setState(() {
        _d = d;
        _at = at.clamp(first, n);
      });
    });
  }

  @override
  void dispose() {
    voice.hush();
    super.dispose();
  }

  void _go(int n) {
    voice.hush();
    setState(() {
      _at = n;
      _hidden = false;
    });
  }

  Future<void> _knew() async {
    final at = _at, all = _d!.l('ayahs').length;
    store.put('memorize', '${widget.surah}', {..._done, at}.toList());
    if (at < all) _go(at + 1);
    if (at == all) context.say('You have reached the end of the surah. Alhamdulillah.');
    if (!session.on) return;
    try {
      _plan ??= await api.post('/islam/memorize/plans', {'surah': widget.surah, 'pace': 'intermediate'}) as Map;
      await api.post('/islam/memorize/plans/${_plan!['id']}/progress', {'from': at, 'to': at});
    } catch (_) {
      // It is kept on this phone.
    }
  }

  @override
  Widget build(BuildContext context) {
    final d = _d;
    if (d == null) return Scaffold(appBar: AppBar());
    final all = d.l('ayahs'), a = all[_at - 1] as Map, first = widget.surah == 1 ? 2 : 1;
    return Scaffold(
      appBar: AppBar(
        title: Text(d.s('name_translit')),
        actions: [IconButton(tooltip: 'Reciter and meaning', onPressed: () => showReading(context), icon: const Icon(Icons.tune_rounded))],
      ),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(20, 4, 20, 30),
        children: [
          LinearProgressIndicator(value: shown(widget.surah, _at) / shown(widget.surah, all.length), borderRadius: BorderRadius.circular(4), color: onGround(context, _tint)),
          const SizedBox(height: 8),
          Text('Ayah ${shown(widget.surah, _at)} of ${shown(widget.surah, all.length)}${_done.contains(_at) ? ', memorised' : ''}', style: context.type.bodySmall),
          const SizedBox(height: 18),
          GestureDetector(
            onTap: () => setState(() => _hidden = !_hidden),
            child: Panel(
              padding: const EdgeInsets.fromLTRB(20, 24, 20, 24),
              child: AnimatedSwitcher(
                duration: const Duration(milliseconds: 260),
                child: _hidden
                    ? SizedBox(
                        key: const ValueKey(1),
                        height: 160,
                        child: Center(
                          child: Text('Say it from memory, then tap to check', textAlign: TextAlign.center, style: context.type.titleLarge),
                        ),
                      )
                    : Arabic(a.s('text_uthmani'), key: const ValueKey(2), quran: true, size: 34, align: TextAlign.center),
              ),
            ),
          ),
          const SizedBox(height: 12),
          Text(a.m('tr').s('en.saheeh'), textAlign: TextAlign.center, style: context.type.bodyLarge),
          const SizedBox(height: 22),
          Picks(const [(3, '3 times'), (5, '5 times'), (10, '10 times')], _repeat, (v) => setState(() => _repeat = v), tint: _tint, pad: EdgeInsets.zero),
          const SizedBox(height: 14),
          ListenableBuilder(
            listenable: voice,
            builder: (context, _) => OutlinedButton.icon(
              onPressed: () => voice.surah == widget.surah ? voice.hush() : voice.recite(widget.surah, all, _at, store.word('reciter', 'ar.alafasy'), only: true, repeat: _repeat),
              icon: Icon(voice.surah == widget.surah ? Icons.stop_rounded : Icons.repeat_rounded),
              label: Text(voice.surah == widget.surah ? 'Stop' : 'Hear it $_repeat times'),
            ),
          ),
          const SizedBox(height: 10),
          OutlinedButton.icon(onPressed: () => setState(() => _hidden = !_hidden), icon: Icon(_hidden ? Icons.visibility_outlined : Icons.visibility_off_outlined), label: Text(_hidden ? 'Show it' : 'Cover it')),
          const SizedBox(height: 10),
          FilledButton(onPressed: _knew, child: const Text('I know this one')),
          const SizedBox(height: 10),
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              TextButton(onPressed: _at > first ? () => _go(_at - 1) : null, child: const Text('Ayah before')),
              TextButton(onPressed: _at < all.length ? () => _go(_at + 1) : null, child: const Text('Next ayah')),
            ],
          ),
        ],
      ),
    );
  }
}
