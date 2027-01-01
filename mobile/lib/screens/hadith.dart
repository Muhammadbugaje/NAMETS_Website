import 'dart:convert';
import 'dart:isolate';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:share_plus/share_plus.dart';

import '../core/audio.dart';
import '../core/data.dart';
import '../core/store.dart';
import '../ui/art.dart';
import '../ui/kit.dart';
import '../ui/theme.dart';
import 'quran.dart' show bare;

const _tint = Pigment.umber;

/// Looks through one packed file away from the screen's own thread.
List<Map> searchHadith(Uint8List bytes, String words, String arabic) => [
  for (final h in jsonDecode(utf8.decode(bytes)) as List)
    if (arabic.isNotEmpty ? bare('${h['a']}').contains(arabic) : words.split(' ').every('${h['e']} ${h['b']}'.toLowerCase().contains)) h as Map,
];

class HadithHome extends StatefulWidget {
  const HadithHome({super.key});
  @override
  State<HadithHome> createState() => _HadithHomeState();
}

class _HadithHomeState extends State<HadithHome> {
  String _words = '';
  final _found = <(Map, Map)>[];
  double _share = 1;

  Future<void> _find(String q) async {
    setState(() {
      _words = q;
      _found.clear();
      _share = q.length < 3 ? 1 : 0;
    });
    if (q.length < 3) return;
    final all = rows(await Pack.find('hadith/index'));
    final files = [
      for (final c in all)
        for (var i = 0; i * 200 < c.i('count'); i++) (c, 'assets/pack/hadith/${c['key']}_$i.json'),
    ];
    final ar = RegExp(r'[\u0621-\u064A]').hasMatch(q) ? bare(q) : '', low = q.toLowerCase();
    for (final (i, (c, name)) in files.indexed) {
      if (!mounted || _words != q || _found.length >= 100) break;
      final d = await rootBundle.load(name), bytes = d.buffer.asUint8List(d.offsetInBytes, d.lengthInBytes);
      final hits = await Isolate.run(() => searchHadith(bytes, low, ar));
      if (!mounted || _words != q) return;
      if (hits.isNotEmpty || i % 8 == 0) {
        setState(() {
          _found.addAll([for (final h in hits) (c, h)]);
          _share = i / files.length;
        });
      }
    }
    if (mounted && _words == q) setState(() => _share = 1);
  }

  @override
  Widget build(BuildContext context) => Leaf(
    title: 'Hadith',
    note: 'The sayings and actions of the Prophet ﷺ as they were passed down, with the grade of each',
    src: art('study-hub/lib-hadith'),
    tint: _tint,
    pack: 'hadith/index',
    build: (context, d) => [
      Find('Search every collection', _find),
      if (_share < 1)
        Padding(
          padding: const EdgeInsets.fromLTRB(20, 0, 20, 12),
          child: LinearProgressIndicator(value: _share, borderRadius: BorderRadius.circular(4)),
        ),
      if (_words.length >= 3) ...[
        if (_found.isEmpty && _share == 1) const Empty('No hadith here has those words. Try one word, in English or Arabic.', icon: Icons.search_off_rounded),
        if (_found.length >= 100) const Say('These are the first 100. Add another word to narrow them down.'),
        Many(_found.length, (context, i) => HadithCard(_found[i].$2, _found[i].$1)),
      ] else ...[
        for (final c in rows(d))
          InkWell(
            onTap: () => context.open(HadithBook(c)),
            child: Padding(
              padding: const EdgeInsets.fromLTRB(16, 10, 20, 10),
              child: Row(
                children: [
                  SizedBox(
                    width: 46,
                    height: 58,
                    child: CustomPaint(
                      painter: ArchLine(onGround(context, _tint), 1.6, 1),
                      child: Padding(
                        padding: const EdgeInsets.only(top: 12),
                        child: Icon(Icons.menu_book_rounded, size: 21, color: onGround(context, _tint)),
                      ),
                    ),
                  ),
                  const SizedBox(width: 14),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(c.s('name_en'), style: context.type.titleMedium),
                        Text([count(c.i('count'), 'hadith', 'hadith'), if (c.s('author').isNotEmpty) c.s('author')].join('. '), maxLines: 2, overflow: TextOverflow.ellipsis, style: context.type.bodySmall),
                      ],
                    ),
                  ),
                  if (c.s('name_ar').isNotEmpty)
                    Padding(
                      padding: const EdgeInsets.only(left: 10),
                      child: Arabic(c.s('name_ar'), size: 17, height: 1.4, color: context.ink.primary),
                    ),
                ],
              ),
            ),
          ),
        const Say('Most of these texts come from open collections and have not each been checked by a scholar. Ask one before you act on a ruling.', pad: EdgeInsets.fromLTRB(20, 22, 20, 0)),
      ],
    ],
  );
}

/// One collection. Opened at a chapter when it has them.
class HadithBook extends StatelessWidget {
  const HadithBook(this.c, {super.key});
  final Map c;
  @override
  Widget build(BuildContext context) {
    final chapters = c.l('chapters'), starts = c.m('starts');
    if (chapters.isEmpty) return HadithList(c, 0, c.s('name_en'));
    return Leaf(
      title: c.s('name_en'),
      note: c.s('author'),
      tint: _tint,
      src: art('study-hub/lib-hadith'),
      tall: 230,
      build: (context, _) => [
        const SizedBox(height: 10),
        ListenableBuilder(
          listenable: store,
          builder: (context, _) {
            final at = store.map('hadith')[c['key']];
            return at == null
                ? const SizedBox.shrink()
                : Line('Continue at number $at', icon: Icons.bookmark_rounded, tint: _tint, onTap: () => context.open(HadithList(c, (at as num).toInt(), c.s('name_en'), byNumber: true)));
          },
        ),
        Many(chapters.length, (context, i) {
          final h = chapters[i] as List, from = starts['${h[0]}'];
          final title = '${h[1]}'.isEmpty ? '${h[2]}' : '${h[1]}';
          return from == null ? const SizedBox.shrink() : Line(title, note: '${h[1]}'.isEmpty ? null : '${h[2]}', lead: StarMark('${h[0]}'), onTap: () => context.open(HadithList(c, from as int, title)));
        }),
      ],
    );
  }
}

class HadithList extends StatefulWidget {
  const HadithList(this.c, this.from, this.title, {super.key, this.byNumber = false});
  final Map c;
  final int from;
  final String title;
  final bool byNumber;
  @override
  State<HadithList> createState() => _HadithListState();
}

class _HadithListState extends State<HadithList> {
  final _files = <int, List>{};
  int? _from;

  @override
  void initState() {
    super.initState();
    _place();
  }

  Future<List> _file(int i) async => _files[i] ??= await Pack.find('hadith/${widget.c['key']}_$i') as List? ?? const [];

  Future<void> _place() async {
    var at = widget.from;
    if (widget.byNumber) {
      // Numbers can skip, so look from a little before where it should be.
      for (var i = ((widget.from ~/ 200) - 1).clamp(0, 999); i * 200 < widget.c.i('count'); i++) {
        final k = (await _file(i)).indexWhere((h) => (h['n'] as num) >= widget.from);
        if (k >= 0) {
          at = i * 200 + k;
          break;
        }
      }
    }
    await _file(at ~/ 200);
    if (mounted) setState(() => _from = at);
  }

  @override
  Widget build(BuildContext context) {
    final all = widget.c.i('count');
    return Scaffold(
      appBar: AppBar(title: Text(widget.title)),
      body: _from == null
          ? const SizedBox.shrink()
          : ListView.builder(
              padding: const EdgeInsets.only(top: 8, bottom: 40),
              itemCount: all - _from!,
              itemBuilder: (context, k) {
                final i = _from! + k, f = i ~/ 200;
                if (_files[f] == null) _file(f).then((_) => mounted ? setState(() {}) : null);
                final list = _files[f];
                if (list == null) return const SizedBox(height: 260);
                if (i % 200 >= list.length) return const SizedBox.shrink();
                return HadithCard(list[i % 200] as Map, widget.c, place: true);
              },
            ),
    );
  }
}

class HadithCard extends StatelessWidget {
  const HadithCard(this.h, this.c, {super.key, this.place = false});
  final Map h, c;
  final bool place;

  static Color _grade(String g) => switch (g.toLowerCase()) {
    final x when x.contains('sahih') => Pigment.emerald,
    final x when x.contains('hasan') => Pigment.verdigris,
    '' => Pigment.umber,
    _ => Pigment.vermilion,
  };

  @override
  Widget build(BuildContext context) {
    final ref = '${c['name_en']} ${h['n']}', name = 'hadith${c['key']}${h['n']}', grade = h.s('g');
    final words = '${h['a']}\n\n${h['e']}\n\n$ref${grade.isEmpty ? '' : ' ($grade)'}';
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
      child: Panel(
        padding: const EdgeInsets.fromLTRB(18, 16, 18, 6),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Wrap(
              spacing: 8,
              runSpacing: 6,
              crossAxisAlignment: WrapCrossAlignment.center,
              children: [
                Text(ref, style: context.type.titleSmall),
                Chip2(grade.isEmpty ? 'Grade not listed' : grade, tint: _grade(grade)),
                if (h['x'] == 1) const Chip2('Not used in the lessons', tint: Pigment.vermilion),
              ],
            ),
            const SizedBox(height: 10),
            Arabic(h.s('a'), size: 24),
            if (h.s('e').isNotEmpty) ...[const SizedBox(height: 10), Text(h.s('e'), style: context.type.bodyLarge)] else Text('This one has no English translation yet.', style: context.type.bodySmall),
            Row(
              children: [
                Hear(
                  name: name,
                  label: 'Hear it read',
                  size: 42,
                  tint: _tint,
                  play: () {
                    if (place) store.put('hadith', c.s('key'), h['n']);
                    voice.on == name ? voice.hush() : voice.read(name, [('ar', h.s('a')), if (h.s('e').isNotEmpty) ('en', h.s('e'))]);
                  },
                ),
                const Spacer(),
                IconButton(
                  tooltip: 'Mark my place here',
                  onPressed: () {
                    store.put('hadith', c.s('key'), h['n']);
                    context.say('Your place is kept at number ${h['n']}');
                  },
                  icon: const Icon(Icons.bookmark_add_outlined),
                ),
                IconButton(
                  tooltip: 'Copy',
                  onPressed: () => Clipboard.setData(ClipboardData(text: words)).then((_) => context.mounted ? context.say('Copied') : null),
                  icon: const Icon(Icons.copy_rounded),
                ),
                IconButton(tooltip: 'Share', onPressed: () => Share.share(words), icon: const Icon(Icons.ios_share_rounded)),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
