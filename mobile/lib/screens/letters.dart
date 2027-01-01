import 'dart:math' as math;

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../core/audio.dart';
import '../core/data.dart';
import '../core/store.dart';
import '../ui/kit.dart';
import '../ui/theme.dart';
import 'mouth.dart';

const _wood = [Color(0xFFB98750), Color(0xFFD2A671), Color(0xFFCDA06A), Color(0xFFAB7A45)];
const _marks = {'a': ('َ', 'Fatḥah'), 'i': ('ِ', 'Kasrah'), 'u': ('ُ', 'Ḍammah')};

/// A letter wearing a vowel. Hamzah needs a seat to carry one.
String voiced(String c, String v) => c == 'ء' ? {'a': 'أَ', 'i': 'إِ', 'u': 'أُ'}[v]! : '$c${_marks[v]!.$1}';

class LettersPage extends StatefulWidget {
  const LettersPage({super.key});

  @override
  State<LettersPage> createState() => _LettersPageState();
}

class _LettersPageState extends State<LettersPage> {
  int _run = 0;
  bool _all = false;

  Future<void> _sayAll(List letters) async {
    final mine = ++_run;
    if (_all) {
      setState(() => _all = false);
      voice.hush();
      return;
    }
    setState(() => _all = true);
    for (final l in letters) {
      if (!mounted || mine != _run) return;
      await voice.letter(l['code'], 'n');
      if (voice.failed) break;
      await Future<void>.delayed(const Duration(milliseconds: 220));
    }
    if (mounted && mine == _run) setState(() => _all = false);
  }

  void _open(List letters, int i) {
    _run++;
    setState(() => _all = false);
    Navigator.push(
      context,
      MaterialPageRoute(
        builder: (_) => LetterPages(letters: letters, at: i),
      ),
    );
  }

  @override
  Widget build(BuildContext context) => Leaf(
    title: 'The Arabic letters',
    note: 'Twenty-eight letters and hamzah. Hear each one, see its shapes, and trace it with your finger.',
    src: art('study-hub/ornament-arch'),
    tint: Pigment.vermilion,
    tall: 250,
    path: '/islam/tajweed/letters',
    build: (context, d) {
      final letters = (d as Map).l('letters');
      return [
        ListenableBuilder(
          listenable: Listenable.merge([store, voice]),
          builder: (context, _) {
            final known = store.list('letters'), next = letters.indexWhere((l) => !known.contains(l['t']));
            return Padding(
              padding: const EdgeInsets.fromLTRB(16, 16, 16, 0),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.stretch,
                children: [
                  Text(known.isEmpty ? 'Tap a letter to hear it and learn it fully.' : '${known.length} of ${letters.length} marked as known.', style: context.type.bodyLarge),
                  const SizedBox(height: 14),
                  _Slate(letters: letters, known: known, onTap: (i) => _open(letters, i)),
                  const SizedBox(height: 20),
                  FilledButton(
                    onPressed: () => _open(letters, next < 0 ? 0 : next),
                    child: Text(
                      next < 0
                          ? 'Go over them again'
                          : known.isEmpty
                          ? 'Start with Alif'
                          : 'Continue with ${letters[next]['name']}',
                    ),
                  ),
                  const SizedBox(height: 10),
                  OutlinedButton.icon(onPressed: () => _sayAll(letters), icon: Icon(_all ? Icons.stop_rounded : Icons.play_arrow_rounded), label: Text(_all ? 'Stop' : 'Hear them all')),
                  const SizedBox(height: 10),
                  OutlinedButton(
                    onPressed: () => context.open(QuizPage(letters: letters)),
                    child: const Text('Test yourself'),
                  ),
                ],
              ),
            );
          },
        ),
        for (final g in d.l('groups').cast<Map>()) ...[
          Heading(g.s('title'), note: g.s('about')),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: Wrap(
              textDirection: TextDirection.rtl,
              spacing: 10,
              runSpacing: 10,
              children: [
                for (final c in g.l('letters'))
                  if (letters.where((l) => l['t'] == c).firstOrNull case final Map l)
                    Hear(name: '${l['code']}-n', label: 'Hear ${l['name']}', text: '$c', size: 66, tint: Pigment.vermilion, play: () => voice.letter(l.s('code'), 'n')),
              ],
            ),
          ),
        ],
        const Heading('Letters that share a habit'),
        Group([for (final t in d.m('traits').values.cast<Map>()) Line(t.s('title'), tail: Flexible(child: Arabic(t.l('letters').join(' '), size: 20, height: 1.5)))]),
        const Say('The letter names and short sounds are a computer voice. The words are Shaykh al-Husary’s teaching recitation. Everything here works offline.', pad: EdgeInsets.fromLTRB(20, 22, 20, 0)),
      ];
    },
  );
}

/// The wooden slate on which children write their first letters.
class _Slate extends StatelessWidget {
  const _Slate({required this.letters, required this.known, required this.onTap});
  final List letters;
  final List<String> known;
  final void Function(int) onTap;

  @override
  Widget build(BuildContext context) => Container(
    decoration: BoxDecoration(
      gradient: const LinearGradient(colors: _wood),
      border: Border.all(color: const Color(0xFF8D5F31), width: 3),
      borderRadius: const BorderRadius.vertical(top: Radius.elliptical(180, 46), bottom: Radius.circular(20)),
    ),
    padding: const EdgeInsets.fromLTRB(10, 22, 10, 10),
    child: Directionality(
      textDirection: TextDirection.rtl,
      child: GridView.builder(
        shrinkWrap: true,
        padding: EdgeInsets.zero,
        physics: const NeverScrollableScrollPhysics(),
        gridDelegate: const SliverGridDelegateWithMaxCrossAxisExtent(maxCrossAxisExtent: 82, mainAxisExtent: 84),
        itemCount: letters.length,
        itemBuilder: (context, i) {
          final l = letters[i], on = voice.on == '${l['code']}-n';
          return Semantics(
            button: true,
            label: '${l['name']}${known.contains(l['t']) ? ', known' : ''}',
            excludeSemantics: true,
            child: Material(
              color: on ? const Color(0xFFFFF4DC) : Colors.transparent,
              borderRadius: BorderRadius.circular(14),
              clipBehavior: Clip.antiAlias,
              child: InkWell(
                onTap: () => onTap(i),
                child: Stack(
                  children: [
                    Positioned.fill(
                      child: FittedBox(
                        fit: BoxFit.scaleDown,
                        child: Column(
                          mainAxisSize: MainAxisSize.min,
                          children: [
                            Arabic(l['t'], size: 33, height: 1.5, color: const Color(0xFF20140A)),
                            Text(
                              l['name'],
                              textDirection: TextDirection.ltr,
                              style: const TextStyle(fontSize: 13, height: 1.2, fontWeight: FontWeight.w600, color: Color(0xFF3D2710)),
                            ),
                            const SizedBox(height: 5),
                          ],
                        ),
                      ),
                    ),
                    if (known.contains(l['t'])) const PositionedDirectional(top: 6, start: 6, child: Icon(Icons.check_circle, size: 16, color: Color(0xFF0F5A42))),
                  ],
                ),
              ),
            ),
          );
        },
      ),
    ),
  );
}

class LetterPages extends StatefulWidget {
  const LetterPages({super.key, required this.letters, this.at = 0});
  final List letters;
  final int at;

  @override
  State<LetterPages> createState() => _LetterPagesState();
}

class _LetterPagesState extends State<LetterPages> {
  late final _pages = PageController(initialPage: widget.at);
  late int _at = widget.at;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _say());
  }

  void _say() => voice.letter(widget.letters[_at]['code'], 'n');

  @override
  void dispose() {
    voice.hush();
    _pages.dispose();
    super.dispose();
  }

  void _go(int i) => _pages.animateToPage(i, duration: const Duration(milliseconds: 380), curve: Curves.easeInOutCubic);

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: Text('${widget.letters[_at]['name']}')),
    // Right to left, like the alphabet: swipe the page to the right for the next letter.
    body: PageView.builder(
      controller: _pages,
      reverse: true,
      itemCount: widget.letters.length,
      onPageChanged: (i) {
        setState(() => _at = i);
        _say();
      },
      itemBuilder: (_, i) => LetterView(widget.letters[i], widget.letters),
    ),
    bottomNavigationBar: Material(
      color: context.ink.surfaceContainerHigh,
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
          child: Row(
            children: [
              IconButton(onPressed: _at + 1 < widget.letters.length ? () => _go(_at + 1) : null, icon: const Icon(Icons.arrow_back), tooltip: 'Next letter'),
              const SizedBox(width: 8),
              Expanded(
                child: ListenableBuilder(
                  listenable: store,
                  builder: (context, _) {
                    final c = widget.letters[_at]['t'] as String, yes = store.has('letters', c);
                    void flip() => store.flip('letters', c);
                    return yes ? OutlinedButton.icon(onPressed: flip, icon: const Icon(Icons.check), label: const Text('I know this one')) : FilledButton(onPressed: flip, child: const Text('Mark as known'));
                  },
                ),
              ),
              const SizedBox(width: 8),
              IconButton(onPressed: _at > 0 ? () => _go(_at - 1) : null, icon: const Icon(Icons.arrow_forward), tooltip: 'Previous letter'),
            ],
          ),
        ),
      ),
    ),
  );
}

class LetterView extends StatelessWidget {
  const LetterView(this.l, this.all, {super.key});
  final dynamic l;
  final List all;

  @override
  Widget build(BuildContext context) {
    final t = l['t'] as String, code = l['code'] as String, alif = t == 'ا', places = l['places'] as Map, marks = l['marks'] as Map;
    final words = [
      if (alif)
        for (final w in l['words'] as List) (w, ''),
      for (final (k, n) in const [('s', 'At the start'), ('m', 'In the middle'), ('e', 'At the end')])
        if (places[k] != null) (places[k], n),
      for (final (k, n) in const [('o', 'Resting, with sukoon'), ('d', 'Doubled, with shaddah')])
        if (marks[k] != null) (marks[k], n),
    ];
    final mixed = [for (final c in l['mixed'] as List) ...all.where((x) => x['t'] == c)];
    return ListView(
      padding: const EdgeInsets.only(bottom: 32),
      children: [
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 4, 20, 0),
          child: Column(
            children: [
              MediaQuery.withNoTextScaling(child: Arabic(t, size: 132, height: 1.55, color: context.ink.primary)),
              Hear(name: '$code-n', label: 'Hear ${l['name']}', size: 78, play: () => voice.letter(code, 'n')),
              const SizedBox(height: 12),
              Text('${l['name']}', style: context.type.displaySmall),
              Arabic('${l['ar']}', size: 24, height: 1.5, color: context.ink.onSurfaceVariant),
            ],
          ),
        ),
        const Heading('How to say it'),
        _pad(Text('${l['how']}', style: context.type.bodyLarge)),
        if (!alif)
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 16, 20, 0),
            child: Row(
              children: [
                for (final v in _marks.keys)
                  Expanded(
                    child: Column(
                      children: [
                        Hear(name: '$code-$v', label: 'Hear ${l['name']} with ${_marks[v]!.$2}', text: voiced(t, v), size: 68, play: () => voice.letter(code, v)),
                        const SizedBox(height: 6),
                        Text(_marks[v]!.$2, maxLines: 1, softWrap: false, overflow: TextOverflow.fade, style: context.type.bodySmall),
                      ],
                    ),
                  ),
              ],
            ),
          ),
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 18, 20, 0),
          child: Mouth(zone: '${l['zone']}', label: 'Where ${l['name']} is made'),
        ),
        const Heading('What it looks like'),
        _pad(Text('${l['shape']}', style: context.type.bodyLarge)),
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 14, 20, 0),
          child: Row(
            textDirection: TextDirection.rtl,
            children: [
              for (final (i, f) in (l['forms'] as List).indexed)
                Expanded(
                  child: Column(
                    children: [
                      MediaQuery.withNoTextScaling(child: Arabic('$f', size: 38, height: 1.7)),
                      Text(const ['Alone', 'Start', 'Middle', 'End'][i], maxLines: 1, softWrap: false, overflow: TextOverflow.fade, style: context.type.bodySmall),
                    ],
                  ),
                ),
            ],
          ),
        ),
        if (words.isNotEmpty) const Heading('Find it in the Qur’an'),
        for (final (w, note) in words)
          ListTile(
            leading: w['c'] == null ? null : Hear(name: 'w${(w['c'] as List).join('-')}', label: 'Hear the word', play: () => voice.word(w['c'])),
            title: Arabic('${w['t']}', quran: true, size: 28, height: 1.7, mark: w['h'], align: TextAlign.left),
            subtitle: note.isEmpty ? null : Text(note),
          ),
        ListenableBuilder(
          listenable: voice,
          builder: (_, _) => voice.failed ? _pad(Text('The sound did not play. Tap it again.', style: context.type.bodyMedium?.copyWith(color: context.ink.error))) : const SizedBox.shrink(),
        ),
        if (mixed.isNotEmpty) ...[
          const Heading('Do not mix it up with'),
          _pad(
            Wrap(
              spacing: 10,
              runSpacing: 10,
              children: [
                for (final x in [l, ...mixed])
                  Hear(
                    name: '${x['code']}-${x['t'] == 'ا' ? 'n' : 'a'}',
                    label: 'Hear ${x['name']}',
                    text: x['t'] == 'ا' ? 'ا' : voiced(x['t'], 'a'),
                    size: 64,
                    play: () => voice.letter(x['code'], x['t'] == 'ا' ? 'n' : 'a'),
                  ),
              ],
            ),
          ),
        ],
        const Heading('Write it'),
        _pad(Tracing(t)),
      ],
    );
  }

  Widget _pad(Widget c) => Padding(padding: const EdgeInsets.symmetric(horizontal: 20), child: c);
}

/// A grey letter to write over with a finger.
class Tracing extends StatefulWidget {
  const Tracing(this.letter, {super.key});
  final String letter;

  @override
  State<Tracing> createState() => _TracingState();
}

class _TracingState extends State<Tracing> {
  final _lines = <List<Offset>>[];
  bool _pen = false;

  @override
  Widget build(BuildContext context) => Column(
    children: [
      // While the pen is open the page must not scroll or turn.
      Semantics(
        label: 'Writing area for ${widget.letter}',
        child: GestureDetector(
          behavior: HitTestBehavior.opaque,
          onPanStart: _pen ? (d) => setState(() => _lines.add([d.localPosition])) : null,
          onPanUpdate: _pen ? (d) => setState(() => _lines.last.add(d.localPosition)) : null,
          child: Container(
            height: 260,
            width: double.infinity,
            decoration: BoxDecoration(
              color: context.ink.surfaceContainer,
              borderRadius: BorderRadius.circular(20),
              border: _pen ? Border.all(color: context.ink.primary, width: 2) : null,
            ),
            child: CustomPaint(
              foregroundPainter: _Ink(_lines, context.ink.primary, _lines.fold(0, (n, l) => n + l.length)),
              child: Center(
                child: ExcludeSemantics(
                  child: MediaQuery.withNoTextScaling(child: Arabic(widget.letter, size: 150, height: 1.5, color: context.ink.onSurface.withValues(alpha: .18))),
                ),
              ),
            ),
          ),
        ),
      ),
      const SizedBox(height: 12),
      Wrap(
        spacing: 10,
        runSpacing: 4,
        crossAxisAlignment: WrapCrossAlignment.center,
        children: [
          OutlinedButton(onPressed: () => setState(() => _pen = !_pen), child: Text(_pen ? 'Put the pen down' : 'Pick up the pen')),
          TextButton(onPressed: _lines.isEmpty ? null : () => setState(_lines.clear), child: const Text('Clear')),
        ],
      ),
    ],
  );
}

class _Ink extends CustomPainter {
  _Ink(this.lines, this.colour, this.points);
  final List<List<Offset>> lines;
  final Color colour;
  final int points;

  @override
  void paint(Canvas canvas, Size size) {
    canvas.clipRect(Offset.zero & size);
    final pen = Paint()
      ..color = colour
      ..strokeWidth = 13
      ..strokeCap = StrokeCap.round
      ..strokeJoin = StrokeJoin.round
      ..style = PaintingStyle.stroke;
    for (final l in lines) {
      if (l.length == 1) {
        canvas.drawCircle(l.first, 8, Paint()..color = colour);
      } else {
        canvas.drawPath(Path()..addPolygon(l, false), pen);
      }
    }
  }

  @override
  bool shouldRepaint(_Ink o) => o.points != points || o.colour != colour;
}

/// Ten questions: hear a letter and find it, or see one and name it.
class QuizPage extends StatefulWidget {
  const QuizPage({super.key, required this.letters, this.seed});
  final List letters;
  final int? seed;

  @override
  State<QuizPage> createState() => _QuizPageState();
}

class _QuizPageState extends State<QuizPage> {
  late final _dice = math.Random(widget.seed);
  List<({dynamic answer, List options, bool hear})> _round = const [];
  int _at = 0, _score = 0;
  String? _pick;

  @override
  void initState() {
    super.initState();
    _start();
  }

  void _start() {
    final pool = widget.letters.where((l) => l['t'] != 'ا').toList()..shuffle(_dice);
    _round = [
      for (final (i, l) in pool.take(10).indexed)
        (
          answer: l,
          hear: i.isEven,
          options: ([
            l,
            ...([for (final c in l['mixed'] as List) ...pool.where((x) => x['t'] == c)]..shuffle(_dice)).followedBy(pool.where((x) => x != l && !(l['mixed'] as List).contains(x['t']))).take(3),
          ]..shuffle(_dice)),
        ),
    ];
    _at = _score = 0;
    _pick = null;
    WidgetsBinding.instance.addPostFrameCallback((_) => _hear());
  }

  void _hear() {
    if (mounted && _at < _round.length && _round[_at].hear) voice.letter(_round[_at].answer['code'], 'a');
  }

  @override
  void dispose() {
    voice.hush();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    if (_at >= _round.length) {
      return Scaffold(
        appBar: AppBar(),
        body: Center(
          child: Padding(
            padding: const EdgeInsets.all(24),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Text('$_score out of 10', style: context.type.displaySmall),
                const SizedBox(height: 10),
                Text(_score == 10 ? 'Every one of them right.' : 'Go over the ones you missed, then try again.', style: context.type.bodyLarge, textAlign: TextAlign.center),
                const SizedBox(height: 24),
                FilledButton(onPressed: () => setState(_start), child: const Text('Play again')),
              ],
            ),
          ),
        ),
      );
    }
    final q = _round[_at], code = q.answer['code'], dark = Theme.of(context).brightness == Brightness.dark;
    Color tone(dynamic o) => _pick == null
        ? context.ink.surfaceContainerHigh
        : o == q.answer
        ? (dark ? const Color(0xFF1C5B45) : const Color(0xFFBFE5D3))
        : o['t'] == _pick
        ? (dark ? const Color(0xFF6B2A20) : const Color(0xFFF6CFC6))
        : context.ink.surfaceContainerHigh;
    return Scaffold(
      appBar: AppBar(title: Text('Question ${_at + 1} of 10')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(20, 8, 20, 32),
        children: [
          LinearProgressIndicator(value: _at / 10, minHeight: 7, borderRadius: BorderRadius.circular(7), color: Pigment.gold, backgroundColor: context.ink.outlineVariant),
          const SizedBox(height: 26),
          Text(q.hear ? 'Which letter do you hear?' : 'What is this letter called?', style: context.type.titleLarge, textAlign: TextAlign.center),
          const SizedBox(height: 18),
          SizedBox(
            height: 130,
            child: Center(
              child: q.hear
                  ? Hear(name: '$code-a', label: 'Hear it again', size: 88, play: () => voice.letter(code, 'a'))
                  : MediaQuery.withNoTextScaling(child: Arabic(q.answer['t'], size: 84, height: 1.5, color: context.ink.primary)),
            ),
          ),
          const SizedBox(height: 18),
          GridView.count(
            crossAxisCount: 2,
            shrinkWrap: true,
            physics: const NeverScrollableScrollPhysics(),
            mainAxisSpacing: 12,
            crossAxisSpacing: 12,
            childAspectRatio: 1.5,
            children: [
              for (final o in q.options)
                Material(
                  color: tone(o),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(18),
                    side: BorderSide(color: context.ink.outlineVariant, width: 2),
                  ),
                  clipBehavior: Clip.antiAlias,
                  child: InkWell(
                    onTap: _pick != null
                        ? null
                        : () {
                            final right = o == q.answer;
                            right ? HapticFeedback.lightImpact() : HapticFeedback.heavyImpact();
                            setState(() {
                              _pick = o['t'];
                              if (right) _score++;
                            });
                          },
                    child: Center(
                      child: FittedBox(
                        fit: BoxFit.scaleDown,
                        child: q.hear ? Semantics(label: '${o['name']}', excludeSemantics: true, child: Arabic(o['t'], size: 46, height: 1.5)) : Text('${o['name']}', style: context.type.titleLarge),
                      ),
                    ),
                  ),
                ),
            ],
          ),
          if (_pick != null) ...[
            const SizedBox(height: 20),
            Semantics(liveRegion: true, child: Text(_pick == q.answer['t'] ? 'Right. ${q.answer['how']}' : 'It is ${q.answer['name']}. ${q.answer['how']}', style: context.type.bodyLarge)),
            const SizedBox(height: 16),
            FilledButton(
              onPressed: () {
                setState(() {
                  _at++;
                  _pick = null;
                });
                _hear();
              },
              child: Text(_at == 9 ? 'See the result' : 'Next'),
            ),
          ],
        ],
      ),
    );
  }
}
