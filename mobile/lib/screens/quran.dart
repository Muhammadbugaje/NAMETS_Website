import 'package:flutter/gestures.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:share_plus/share_plus.dart';

import '../core/api.dart';
import '../core/audio.dart';
import '../core/data.dart';
import '../core/session.dart';
import '../core/store.dart';
import '../ui/art.dart';
import '../ui/kit.dart';
import '../ui/theme.dart';
import 'links.dart';
import 'reading.dart';

/// Al-Fatihah opens with the bismillah, which is shown above the surah and is
/// not counted as an ayah here, as on the website.
int shown(int surah, int ayah) => surah == 1 ? ayah - 1 : ayah;

const _juz = [
  (1, 1),
  (2, 142),
  (2, 253),
  (3, 93),
  (4, 24),
  (4, 148),
  (5, 82),
  (6, 111),
  (7, 88),
  (8, 41),
  (9, 93),
  (11, 6),
  (12, 53),
  (15, 1),
  (17, 1),
  (18, 75),
  (21, 1),
  (23, 1),
  (25, 21),
  (27, 56),
  (29, 46),
  (33, 31),
  (36, 28),
  (39, 32),
  (41, 47),
  (46, 1),
  (51, 31),
  (58, 1),
  (67, 1),
  (78, 1),
];

class QuranHome extends StatefulWidget {
  const QuranHome({super.key});
  @override
  State<QuranHome> createState() => _QuranHomeState();
}

class _QuranHomeState extends State<QuranHome> {
  String _at = 'surahs', _words = '';
  List<List>? _found;

  Future<void> _find(String q) async {
    setState(() => _words = q);
    if (q.length < 3) return setState(() => _found = null);
    final all = await Pack.find('quran/search') as List? ?? const [], k = q.toLowerCase(), ar = bare(q);
    final out = <List>[];
    for (final a in all) {
      if ('${a[3]}'.toLowerCase().contains(k) || (ar.length > 2 && RegExp(r'[\u0621-\u064A]').hasMatch(ar) && bare('${a[2]}').contains(ar))) out.add(a as List);
      if (out.length == 80) break;
    }
    if (mounted && _words == q) setState(() => _found = out);
  }

  @override
  Widget build(BuildContext context) => Leaf(
    title: 'The Noble Qur’an',
    note: 'All 114 surahs, in the app, with or without internet',
    src: art('study-hub/lib-quran'),
    tint: Pigment.green,
    path: '/islam/quran/surahs',
    build: (context, d) {
      final all = rows(d), q = _words.toLowerCase().replaceAll(RegExp('[^a-z0-9ء-ي]'), '');
      bool fits(Map s) => q.isEmpty || '${s.s('name_translit')}${s.s('name_en')}'.toLowerCase().replaceAll(RegExp('[^a-z0-9]'), '').contains(q) || s.s('name_ar').contains(_words) || '${s['number']}' == q;
      final list = all.where(fits).toList();
      Map of(int n) => all.firstWhere((s) => s['number'] == n, orElse: () => const {});
      return [
        ListenableBuilder(
          listenable: store,
          builder: (context, _) {
            final at = store.place;
            return at == null
                ? const SizedBox(height: 10)
                : Padding(
                    padding: const EdgeInsets.fromLTRB(16, 12, 16, 6),
                    child: Panel(
                      color: context.dark ? const Color(0xFF0E3B2C) : Pigment.green,
                      onTap: () => context.open(Reader(at.$1, from: at.$2)),
                      child: Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text('Continue', style: context.type.bodySmall!.copyWith(color: Colors.white70)),
                                Text('${of(at.$1).s('name_translit')}, ayah ${shown(at.$1, at.$2).clamp(1, 999)}', style: context.type.titleLarge!.copyWith(color: Colors.white)),
                              ],
                            ),
                          ),
                          Arabic(of(at.$1).s('name_ar'), size: 30, color: Pigment.gold, height: 1.4),
                        ],
                      ),
                    ),
                  );
          },
        ),
        Find('Surah name, or words in the meaning', _find),
        if (_found == null) Picks(const [('surahs', 'Surahs'), ('juz', 'Juz'), ('saved', 'Saved'), ('more', 'About the Qur’an')], _at, (v) => setState(() => _at = v)),
        const SizedBox(height: 10),
        if (_at == 'surahs' || _words.isNotEmpty) ...[
          Many(list.length, (context, i) => SurahRow(list[i])),
          if (_found != null) ...[
            Heading(_found!.isEmpty ? 'No ayah has those words' : '${_found!.length == 80 ? 'First 80' : count(_found!.length, 'ayah')} with “$_words”'),
            Many(_found!.length, (context, i) {
              final a = _found![i];
              return Padding(
                padding: const EdgeInsets.fromLTRB(16, 0, 16, 10),
                child: Panel(
                  onTap: () => context.open(Reader(a[0], from: a[1])),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      Arabic('${a[2]}', quran: true, size: 22, lines: 2),
                      Text('${a[3]}', maxLines: 4, overflow: TextOverflow.ellipsis, style: context.type.bodyMedium),
                      const SizedBox(height: 6),
                      Text('${of(a[0]).s('name_translit')} ${a[0]}:${a[1]}', style: context.type.labelMedium!.copyWith(color: context.ink.secondary)),
                    ],
                  ),
                ),
              );
            }),
          ] else if (list.isEmpty)
            const Empty('No surah has that name. Type three letters or more to search the meanings too.', icon: Icons.search_off_rounded),
        ] else if (_at == 'juz')
          Many(30, (context, i) {
            final (s, a) = _juz[i];
            return Line(
              'Juz ${i + 1}',
              note: 'From ${of(s).s('name_translit')} ${shown(s, a).clamp(1, 999)}',
              lead: StarMark('${i + 1}'),
              onTap: () => context.open(Reader(s, from: a)),
            );
          })
        else if (_at == 'saved')
          ListenableBuilder(
            listenable: store,
            builder: (context, _) {
              final kept = store.list('ayahs');
              if (kept.isEmpty) return const Empty('Ayahs you save are kept here. Tap an ayah while reading, then Save.', icon: Icons.bookmark_border_rounded);
              return Column(
                children: [
                  for (final k in kept.reversed)
                    if (k.split(':').map(int.parse).toList() case [final s, final a])
                      Line(
                        '${of(s).s('name_translit')} ${shown(s, a).clamp(1, 999)}',
                        note: of(s).s('name_en'),
                        lead: const StarMark('۝'),
                        onTap: () => context.open(Reader(s, from: a)),
                        tail: IconButton(tooltip: 'Remove', onPressed: () => store.flip('ayahs', k), icon: const Icon(Icons.bookmark_rounded)),
                      ),
                ],
              );
            },
          )
        else ...[
          Group([
            Line('How the Qur’an came to us', note: 'Revealed, memorised, written and kept', icon: Icons.history_edu_rounded, tint: Pigment.umber, onTap: () => context.open(const QuranStory())),
            Line('Signs in creation', note: 'Verses about the heavens, the sea and ourselves', icon: Icons.auto_awesome_outlined, tint: Pigment.lapis, onTap: () => context.open(const SciencePage())),
            Line('Learn to recite', note: 'The tajweed course', icon: Icons.record_voice_over_outlined, tint: Pigment.vermilion, onTap: () => openLink(context, '/islam/tajweed')),
            Line('Memorise', note: 'A plan with a few ayahs each day', icon: Icons.psychology_outlined, tint: Pigment.plum, onTap: () => openLink(context, '/islam/memorize')),
            Line('Recitations on this phone', note: 'Download a surah to hear it offline', icon: Icons.download_outlined, tint: Pigment.verdigris, onTap: () => context.open(const Downloads())),
          ]),
        ],
      ];
    },
  );
}

/// Arabic without its vowel marks, so a search can match it.
String bare(String s) => s.replaceAll(RegExp(r'[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u0640]'), '').replaceAll(RegExp('[ٱأإآ]'), 'ا').replaceAll('ى', 'ي').replaceAll('ة', 'ه');

class SurahRow extends StatelessWidget {
  const SurahRow(this.s, {super.key});
  final Map s;
  @override
  Widget build(BuildContext context) => InkWell(
    onTap: () => context.open(Reader(s['number'], from: 1)),
    child: Padding(
      padding: const EdgeInsets.fromLTRB(16, 9, 20, 9),
      child: Row(
        children: [
          StarMark('${s['number']}'),
          const SizedBox(width: 14),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(s.s('name_translit'), style: context.type.titleMedium),
                Text('${s.s('name_en')}, ${count(s['number'] == 1 ? 6 : s.i('verses_count'), 'ayah')}', style: context.type.bodySmall),
              ],
            ),
          ),
          const SizedBox(width: 10),
          Arabic(s.s('name_ar'), size: 24, height: 1.5, color: context.ink.primary),
        ],
      ),
    ),
  );
}

class Reader extends StatefulWidget {
  const Reader(this.number, {super.key, this.from = 1});
  final int number, from;
  @override
  State<Reader> createState() => _ReaderState();
}

class _ReaderState extends State<Reader> {
  final _scroll = ScrollController(), _centre = GlobalKey(), _rows = <int, GlobalKey>{}, _hands = <TapGestureRecognizer>[];
  late int _from = widget.from, _seen = widget.from, _heard = 0;
  Map? _d;
  bool _missing = false;

  List get _ayahs => _d?.l('ayahs') ?? const [];

  @override
  void initState() {
    super.initState();
    voice.addListener(_follow);
    Pack.find('quran/${widget.number}').then((d) {
      if (!mounted) return;
      setState(() => d == null ? _missing = true : _d = d as Map);
      if (_ayahs.isNotEmpty) _seen = _from = widget.from.clamp(1, _ayahs.length);
      WidgetsBinding.instance.addPostFrameCallback((_) => store.place = (widget.number, _seen));
    });
  }

  @override
  void dispose() {
    voice.removeListener(_follow);
    if (voice.surah == widget.number) voice.hush();
    for (final h in _hands) {
      h.dispose();
    }
    _scroll.dispose();
    if (session.on) api.post('/islam/quran/position', {'surah': widget.number, 'ayah': _seen, 'reciter': store.word('reciter', 'ar.alafasy'), 'playback': {}}).ignore();
    super.dispose();
  }

  /// Keeps the ayah being recited on the screen.
  void _follow() {
    if (voice.surah != widget.number || voice.ayah == _heard || voice.ayah == 0) return;
    final first = _heard == 0;
    _heard = voice.ayah;
    store.place = (widget.number, _heard);
    final key = _rows[_heard] ?? _rows[_rows.keys.where((k) => k <= _heard).fold<int>(0, (a, b) => a > b ? a : b)];
    final row = key?.currentContext;
    if (row != null) {
      if (!first && !store.flag('mushaf')) Scrollable.ensureVisible(row, alignment: .12, duration: const Duration(milliseconds: 500), curve: Curves.easeInOutCubic);
    } else {
      setState(() => _from = _heard);
      if (_scroll.hasClients) _scroll.jumpTo(0);
    }
  }

  /// The first ayah whose end is still below the top of the page.
  void _mark() {
    final list = _rows.entries.where((e) => e.value.currentContext != null).toList()..sort((a, b) => a.key.compareTo(b.key));
    for (final e in list) {
      final box = e.value.currentContext!.findRenderObject() as RenderBox;
      if (box.localToGlobal(Offset(0, box.size.height)).dy > 190) {
        if (e.key != _seen) {
          setState(() => _seen = e.key);
          store.place = (widget.number, _seen);
        }
        return;
      }
    }
  }

  void _play(int from, {bool only = false, int repeat = 1}) {
    if (_ayahs.isEmpty) return;
    _heard = 0;
    voice.recite(widget.number, _ayahs, from, store.word('reciter', 'ar.alafasy'), only: only, repeat: repeat);
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      title: Text(_d?.s('name_translit') ?? ''),
      actions: [
        ListenableBuilder(
          listenable: store,
          builder: (context, _) => IconButton(
            tooltip: store.flag('mushaf') ? 'Show ayah by ayah' : 'Show as a page',
            onPressed: () => setState(() {
              _from = _seen;
              _rows.clear();
              store.setFlag('mushaf', !store.flag('mushaf'));
              if (_scroll.hasClients) _scroll.jumpTo(0);
            }),
            icon: Icon(store.flag('mushaf') ? Icons.view_agenda_outlined : Icons.auto_stories_outlined),
          ),
        ),
        IconButton(onPressed: () => showReading(context), icon: const Icon(Icons.tune_rounded), tooltip: 'Reading settings'),
      ],
    ),
    body: _missing
        ? const Empty('This surah is missing from the app.')
        : _d == null
        ? const SizedBox.shrink()
        : NotificationListener<ScrollEndNotification>(
            onNotification: (_) {
              // The rows settle into place in the frame after the scroll ends.
              WidgetsBinding.instance.addPostFrameCallback((_) => mounted ? _mark() : null);
              return false;
            },
            child: ListenableBuilder(listenable: Listenable.merge([store, voice]), builder: (context, _) => _body()),
          ),
    bottomNavigationBar: ListenableBuilder(listenable: voice, builder: (context, _) => _player()),
  );

  Widget _body() {
    final page = store.flag('mushaf');
    // A piece is one ayah, or all the ayahs of one page of the mushaf.
    final pieces = <List>[];
    for (final a in _ayahs) {
      if (widget.number == 1 && a['number'] == 1) continue;
      if (page && pieces.isNotEmpty && pieces.last.last['page'] == a['page']) {
        pieces.last.add(a);
      } else {
        pieces.add([a]);
      }
    }
    final cut = pieces.indexWhere((p) => p.last['number'] >= _from), split = cut < 0 ? 0 : cut;
    final before = pieces.sublist(0, split).reversed.toList(), after = pieces.sublist(split);
    Widget one(List p) => page ? _page(p) : _ayah(p.first);
    return CustomScrollView(
      controller: _scroll,
      center: split == 0 ? null : _centre,
      slivers: [
        if (split > 0) ...[SliverToBoxAdapter(child: _Opening(_d!)), SliverList.builder(itemCount: before.length, itemBuilder: (_, i) => one(before[i]))] else SliverToBoxAdapter(child: _Opening(_d!)),
        SliverList.builder(key: _centre, itemCount: after.length, itemBuilder: (_, i) => one(after[i])),
        SliverToBoxAdapter(child: _next()),
      ],
    );
  }

  Widget _next() => Padding(
    padding: const EdgeInsets.fromLTRB(20, 26, 20, 44),
    child: Row(
      children: [
        if (widget.number > 1)
          Expanded(
            child: OutlinedButton(onPressed: () => _swap(widget.number - 1), child: const Text('Surah before')),
          ),
        if (widget.number > 1 && widget.number < 114) const SizedBox(width: 12),
        if (widget.number < 114)
          Expanded(
            child: FilledButton(onPressed: () => _swap(widget.number + 1), child: const Text('Next surah')),
          ),
      ],
    ),
  );
  void _swap(int n) => Navigator.of(context).pushReplacement(MaterialPageRoute(builder: (_) => Reader(n)));

  Widget _ayah(Map a) {
    final n = a['number'] as int, on = voice.surah == widget.number && voice.ayah == n, size = store.number('arabic', 1);
    final edition = store.word('edition', 'en.saheeh');
    return Material(
      key: _rows.putIfAbsent(n, GlobalKey.new),
      color: on ? context.ink.surfaceContainer : Colors.transparent,
      child: InkWell(
        onTap: () => _open(a),
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 16, 20, 18),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Row(
                children: [
                  StarMark('${shown(widget.number, n)}', size: 36),
                  const Spacer(),
                  if (store.has('ayahs', '${widget.number}:$n')) Icon(Icons.bookmark_rounded, size: 19, color: context.ink.secondary),
                  if (a.b('sajda')) const Chip2('Sajdah', tint: Pigment.umber),
                ],
              ),
              const SizedBox(height: 6),
              Arabic(a.s('text_uthmani'), quran: true, size: 30 * size, height: 2.1),
              if (store.flag('roman'))
                Padding(
                  padding: const EdgeInsets.only(top: 8),
                  child: Text(
                    plain(a.s('ro')),
                    style: context.type.bodyMedium!.copyWith(fontStyle: FontStyle.italic, color: context.ink.onSurfaceVariant),
                  ),
                ),
              if (edition.isNotEmpty)
                Padding(
                  padding: const EdgeInsets.only(top: 9),
                  child: Text(a.m('tr').s(edition), style: context.type.bodyLarge),
                ),
            ],
          ),
        ),
      ),
    );
  }

  /// The ayahs of one page of the mushaf, run together.
  Widget _page(List p) {
    final size = store.number('arabic', 1);
    return Padding(
      key: _rows.putIfAbsent(p.first['number'], GlobalKey.new),
      padding: const EdgeInsets.fromLTRB(14, 6, 14, 10),
      child: Container(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 10),
        decoration: BoxDecoration(
          color: context.ink.surfaceContainerLowest,
          borderRadius: BorderRadius.circular(8),
          border: Border.all(color: context.ink.secondary.withValues(alpha: .55), width: 1.5),
        ),
        child: Column(
          children: [
            Text.rich(
              TextSpan(
                children: [
                  for (final a in p) ...[
                    TextSpan(
                      text: '${a['text_uthmani']} ',
                      recognizer: _hand(a),
                      style: voice.surah == widget.number && voice.ayah == a['number'] ? TextStyle(backgroundColor: Pigment.gold.withValues(alpha: .35)) : null,
                    ),
                    TextSpan(
                      text: '${_digits(shown(widget.number, a['number']))} ',
                      style: TextStyle(color: context.ink.secondary),
                    ),
                  ],
                ],
              ),
              style: TextStyle(fontFamily: 'Hafs', fontSize: 27 * size, height: 2.15, color: context.ink.onSurface),
              textAlign: TextAlign.justify,
              textDirection: TextDirection.rtl,
              locale: const Locale('ar'),
            ),
            const SizedBox(height: 6),
            Text('Page ${p.first['page']}, juz ${p.first['juz']}', style: context.type.labelSmall),
          ],
        ),
      ),
    );
  }

  TapGestureRecognizer _hand(Map a) {
    final h = TapGestureRecognizer()..onTap = () => _open(a);
    _hands.add(h);
    return h;
  }

  static String _digits(int n) => '$n'.split('').map((c) => '٠١٢٣٤٥٦٧٨٩'[int.parse(c)]).join();

  void _open(Map a) {
    final n = a['number'] as int, ref = '${_d!.s('name_translit')} ${widget.number}:$n', meaning = a.m('tr').s('en.saheeh');
    final words = '${a['text_uthmani']}\n\n$meaning\n\nQur’an $ref (Saheeh International)';
    sheet(
      context,
      (c) => Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 20),
            child: Text('${_d!.s('name_translit')}, ayah ${shown(widget.number, n).clamp(1, 999)}', style: c.type.titleLarge),
          ),
          Padding(padding: const EdgeInsets.fromLTRB(20, 6, 20, 12), child: Arabic(a.s('text_uthmani'), quran: true, size: 27)),
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: Row(
              children: [
                for (final (icon, label, go) in <(IconData, String, VoidCallback)>[
                  (Icons.play_arrow_rounded, 'Play from here', () => _play(n)),
                  (Icons.repeat_one_rounded, 'Only this, 5 times', () => _play(n, only: true, repeat: 5)),
                  (
                    store.has('ayahs', '${widget.number}:$n') ? Icons.bookmark_remove_outlined : Icons.bookmark_add_outlined,
                    store.has('ayahs', '${widget.number}:$n') ? 'Remove' : 'Save',
                    () => store.flip('ayahs', '${widget.number}:$n'),
                  ),
                  (Icons.copy_rounded, 'Copy', () => Clipboard.setData(ClipboardData(text: words)).then((_) => mounted ? context.say('Copied') : null)),
                  (Icons.ios_share_rounded, 'Share', () => Share.share(words)),
                ])
                  Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: FilledButton.tonalIcon(
                      onPressed: () {
                        Navigator.pop(c);
                        go();
                      },
                      icon: Icon(icon, size: 20),
                      label: Text(label),
                    ),
                  ),
              ],
            ),
          ),
          for (final (k, name) in [('en.saheeh', 'Saheeh International'), ('en.rwwad', 'Rwwad Translation Center')])
            if (a.m('tr').s(k).isNotEmpty) ...[Heading(name, top: 22), Say(a.m('tr').s(k), pad: const EdgeInsets.symmetric(horizontal: 20))],
          if (a.s('tf').isNotEmpty) ...[
            const Heading('Tafsir al-Muyassar', note: 'Short explanation in Arabic', top: 22),
            Padding(padding: const EdgeInsets.symmetric(horizontal: 20), child: Arabic(a.s('tf'), size: 21, height: 1.9)),
          ],
        ],
      ),
    );
  }

  Widget _player() {
    final on = voice.surah == widget.number && voice.ayah > 0;
    return Material(
      color: context.dark ? const Color(0xFF0E3B2C) : Pigment.green,
      child: SafeArea(
        top: false,
        child: Padding(
          padding: const EdgeInsets.fromLTRB(20, 9, 12, 9),
          child: Row(
            children: [
              Expanded(
                child: Text(
                  voice.failed && !on
                      ? 'It did not play. Check your connection.'
                      : on
                      ? 'Ayah ${shown(widget.number, voice.ayah).clamp(0, 999)} of ${shown(widget.number, _ayahs.length)}'
                      : 'Listen from ayah ${shown(widget.number, _seen).clamp(1, 999)}',
                  style: context.type.titleMedium!.copyWith(color: Colors.white),
                ),
              ),
              if (on)
                IconButton(
                  onPressed: voice.hush,
                  icon: const Icon(Icons.stop_rounded, color: Colors.white),
                  tooltip: 'Stop',
                ),
              IconButton.filled(
                iconSize: 30,
                style: IconButton.styleFrom(backgroundColor: Pigment.gold, foregroundColor: Pigment.night),
                onPressed: () => !on ? _play(_seen) : (voice.paused ? voice.resume() : voice.pause()),
                icon: Icon(on && !voice.paused ? Icons.pause_rounded : Icons.play_arrow_rounded),
                tooltip: on && !voice.paused ? 'Pause' : 'Play',
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _Opening extends StatelessWidget {
  const _Opening(this.d);
  final Map d;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.fromLTRB(20, 6, 20, 14),
    child: Column(
      children: [
        Arabic(d.s('name_ar'), size: 46, height: 1.5, color: context.ink.primary),
        Text('${d.s('name_en')}. Revealed in ${d['revelation_place'] == 'meccan' ? 'Makkah' : 'Madinah'}.', style: context.type.bodyMedium),
        // At-Tawbah has no bismillah.
        if (d['number'] != 9)
          const Padding(
            padding: EdgeInsets.only(top: 14),
            child: Arabic('بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ', quran: true, size: 30, align: TextAlign.center),
          ),
      ],
    ),
  );
}

/// Text size, meaning and reciter.
void showReading(BuildContext context) => sheet(
  context,
  (context) => ListenableBuilder(
    listenable: store,
    builder: (context, _) => Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 20),
          child: Arabic('ٱلۡحَمۡدُ لِلَّهِ رَبِّ ٱلۡعَٰلَمِينَ', quran: true, size: 29 * store.number('arabic', 1), align: TextAlign.center),
        ),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 12),
          child: Slider(
            value: store.number('arabic', 1),
            min: .8,
            max: 1.7,
            divisions: 9,
            semanticFormatterCallback: (v) => 'Arabic text size ${(v * 100).round()} percent',
            onChanged: (v) => store.setNumber('arabic', v),
          ),
        ),
        const Heading('Meaning', top: 10),
        Picks(const [('en.saheeh', 'Saheeh International'), ('en.rwwad', 'Rwwad'), ('', 'Arabic only')], store.word('edition', 'en.saheeh'), (v) => store.setWord('edition', v)),
        SwitchListTile(title: const Text('Show how it sounds in English letters'), value: store.flag('roman'), onChanged: (v) => store.setFlag('roman', v)),
        const Heading('Reciter', top: 10),
        Bit(
          '/islam/quran/reciters',
          (context, d) => RadioGroup<String>(
            groupValue: store.word('reciter', 'ar.alafasy'),
            onChanged: (v) {
              if (v == null) return;
              if (voice.surah > 0) voice.hush();
              store.setWord('reciter', v);
            },
            child: Column(
              children: [for (final r in rows(d)) RadioListTile<String>(value: r.s('id'), title: Text(r.s('name')))],
            ),
          ),
        ),
      ],
    ),
  ),
);

/// Surahs to keep on the phone for listening without internet.
class Downloads extends StatefulWidget {
  const Downloads({super.key});
  @override
  State<Downloads> createState() => _DownloadsState();
}

class _DownloadsState extends State<Downloads> {
  int _busy = 0;
  double _share = 0;
  String get _who => store.word('reciter', 'ar.alafasy');

  Future<void> _take(int n) async {
    setState(() {
      _busy = n;
      _share = 0;
    });
    try {
      final all = (await Pack.json('quran/$n') as Map).l('ayahs'), d = await api.dir('quran/$_who');
      for (final (i, a) in all.indexed) {
        final f = await api.file(recitation(_who, a as Map), folder: 'quran/$_who/part');
        if (f != null && d != null) await f.rename('${d.path}/${a['global']}.mp3');
        if (!mounted) return;
        setState(() => _share = (i + 1) / all.length);
      }
      store.add('kept', '$_who/$n');
    } catch (e) {
      if (mounted) context.say(why(e));
    }
    if (mounted) setState(() => _busy = 0);
  }

  @override
  Widget build(BuildContext context) => Leaf(
    title: 'Recitations on this phone',
    note: 'Yaseen, al-Kahf, ar-Rahman, al-Mulk and the last juz come with the app in the voice of Mishary al-Afasy. Download any other surah here.',
    tint: Pigment.verdigris,
    src: art('study-hub/level-4-quran'),
    path: '/islam/quran/surahs',
    actions: [IconButton(tooltip: 'Choose a reciter', onPressed: () => showReading(context), icon: const Icon(Icons.tune_rounded))],
    build: (context, d) {
      final all = rows(d);
      return [
        Many(
          all.length,
          (context, i) => ListenableBuilder(
            listenable: store,
            builder: (context, _) {
              final n = all[i]['number'] as int, packed = _who == 'ar.alafasy' && Pack.recited.contains(n), have = packed || store.has('kept', '$_who/$n');
              return Line(
                all[i].s('name_translit'),
                note: packed
                    ? 'Comes with the app'
                    : have
                    ? 'On this phone'
                    : count(all[i].i('verses_count'), 'ayah'),
                lead: StarMark('$n'),
                onTap: () => context.open(Reader(n)),
                tail: _busy == n
                    ? SizedBox.square(dimension: 30, child: CircularProgressIndicator(value: _share, strokeWidth: 3))
                    : have
                    ? Icon(Icons.check_circle_rounded, color: context.ink.primary)
                    : IconButton(tooltip: 'Download ${all[i].s('name_translit')}', onPressed: _busy > 0 ? null : () => _take(n), icon: const Icon(Icons.download_rounded)),
              );
            },
          ),
        ),
      ];
    },
  );
}
