import 'package:flutter/material.dart';

import '../core/api.dart';
import '../core/audio.dart';
import '../core/data.dart';
import '../core/session.dart';
import '../core/store.dart';
import '../ui/kit.dart';
import '../ui/theme.dart';
import 'web.dart';

const _tint = Pigment.umber;
const _ages = [
  ('The first people', 'From the garden to the flood', ['adam', 'idris', 'nuh']),
  ('The peoples of Arabia', 'Towers in the sand, houses in the rock', ['hud', 'salih', 'shuayb']),
  ('The house of Ibrahim', 'One family, from Iraq to Makkah and Egypt', ['ibrahim', 'lut', 'ismail', 'ishaq', 'yaqub', 'yusuf', 'ayyub', 'dhul-kifl']),
  ('The Children of Israel', 'The sea, the mountain, the kingdom and the prayer room', ['musa', 'harun', 'dawud', 'sulayman', 'ilyas', 'alyasa', 'yunus', 'zakariyya', 'yahya', 'isa']),
  ('The last messenger', 'From the valley of Makkah to the plain of Arafat', ['muhammad']),
];

class ProphetsPage extends StatelessWidget {
  const ProphetsPage({super.key});
  @override
  Widget build(BuildContext context) => Leaf(
    title: 'Stories of the prophets',
    note: 'All twenty-five prophets named in the Qur’an. Every claim says whether it is from the Qur’an, a hadith or later tradition.',
    src: poster('tree'),
    tint: _tint,
    tall: 330,
    pack: 'content/prophets',
    build: (context, d) {
      final by = {for (final p in (d as List).cast<Map>()) p.s('slug'): p};
      return [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 14, 16, 0),
          child: FilledButton.icon(
            onPressed: () => openWorld(context),
            icon: const Icon(Icons.threed_rotation_rounded),
            label: const Text('Walk through the 3D world'),
            style: FilledButton.styleFrom(backgroundColor: Pigment.gold, foregroundColor: Pigment.night),
          ),
        ),
        packed3(
          'places',
          (context, places) => Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              for (final (title, note, slugs) in _ages) ...[
                Heading(title, note: note),
                for (final s in slugs)
                  if (by[s] case final Map p)
                    Padding(
                      padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
                      child: Tap(
                        onTap: () => context.open(ProphetPage(s)),
                        child: ClipRRect(
                          borderRadius: BorderRadius.circular(22),
                          child: SizedBox(
                            height: 176 + (MediaQuery.textScalerOf(context).scale(1) - 1).clamp(0, 1) * 70,
                            child: Stack(
                              fit: StackFit.expand,
                              children: [
                                Pic(poster('${((places as Map)[s] as List).first['id']}')),
                                const DecoratedBox(
                                  decoration: BoxDecoration(
                                    gradient: LinearGradient(begin: Alignment.topCenter, end: Alignment.bottomCenter, stops: [.25, 1], colors: [Color(0x0006281E), Color(0xF006281E)]),
                                  ),
                                ),
                                Padding(
                                  padding: const EdgeInsets.all(16),
                                  child: Row(
                                    crossAxisAlignment: CrossAxisAlignment.end,
                                    children: [
                                      Expanded(
                                        child: Column(
                                          mainAxisAlignment: MainAxisAlignment.end,
                                          crossAxisAlignment: CrossAxisAlignment.start,
                                          children: [
                                            Text(p.s('name_en'), style: context.type.headlineSmall!.copyWith(color: Colors.white)),
                                            Text(
                                              p.s('tagline'),
                                              maxLines: 2,
                                              overflow: TextOverflow.ellipsis,
                                              style: context.type.bodyMedium!.copyWith(color: Colors.white.withValues(alpha: .9)),
                                            ),
                                          ],
                                        ),
                                      ),
                                      const SizedBox(width: 10),
                                      Arabic(p.s('name_ar'), size: 30, height: 1.3, color: Pigment.gold),
                                    ],
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ),
                    ),
              ],
            ],
          ),
        ),
      ];
    },
  );
}

Widget packed3(String name, Widget Function(BuildContext, dynamic) build) => Bit('', build, pack: 'content/$name');

class ProphetPage extends StatelessWidget {
  const ProphetPage(this.slug, {super.key});
  final String slug;
  @override
  Widget build(BuildContext context) => Bit('', pack: 'content/places', (context, places) {
    final spots = ((places as Map)[slug] as List? ?? const []).cast<Map>();
    return Bit(
      '',
      pack: 'prophets/$slug',
      (context, d) => Leaf(
        title: 'Prophet ${(d as Map).s('nameEn')} ${slug == 'muhammad' ? 'ﷺ' : 'عليه السلام'}',
        note: d.s('tagline'),
        src: spots.isEmpty ? '' : poster(spots.first.s('id')),
        tint: _tint,
        tall: 320,
        build: (context, _) => [
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 14, 16, 4),
            child: Wrap(
              spacing: 10,
              runSpacing: 10,
              children: [
                ListenableBuilder(
                  listenable: store,
                  builder: (context, _) {
                    final at = (store.map('stories')[slug] as num?)?.toInt();
                    return FilledButton.icon(
                      onPressed: () => context.open(StoryPage(slug, chapter: at ?? 0)),
                      icon: const Icon(Icons.auto_stories_rounded),
                      label: Text(at == null ? 'Start the story' : 'Continue at chapter ${at + 1}'),
                    );
                  },
                ),
                OutlinedButton.icon(onPressed: () => openWorld(context, slug), icon: const Icon(Icons.threed_rotation_rounded), label: Text(spots.length == 1 ? 'See it in 3D' : '${spots.length} places in 3D')),
              ],
            ),
          ),
          Say(d.s('bio'), pad: const EdgeInsets.fromLTRB(20, 16, 20, 6)),
          for (final (k, v) in [
            ('Meaning of the name', d.s('meaning')),
            ('Family', d.s('relation')),
            ('People', d.s('people')),
            ('When', d.s('period')),
            ('Age', d.s('ageNote')),
            ('In the Qur’an', d.l('quranRefs').join(', ')),
          ])
            if (v.isNotEmpty)
              Padding(
                padding: const EdgeInsets.fromLTRB(20, 8, 20, 0),
                child: Text.rich(
                  TextSpan(
                    children: [
                      TextSpan(text: '$k: ', style: context.type.titleSmall),
                      TextSpan(text: v),
                    ],
                  ),
                  style: context.type.bodyMedium,
                ),
              ),
          if (spots.length > 1) ...[
            const Heading('Places in the story'),
            SizedBox(
              height: 190 + (MediaQuery.textScalerOf(context).scale(1) - 1).clamp(0, 1) * 60,
              child: ListView.separated(
                scrollDirection: Axis.horizontal,
                padding: const EdgeInsets.symmetric(horizontal: 16),
                itemCount: spots.length,
                separatorBuilder: (_, _) => const SizedBox(width: 12),
                itemBuilder: (context, i) => Tap(
                  onTap: () => openWorld(context, slug),
                  child: SizedBox(
                    width: 210,
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Photo(poster(spots[i].s('id')), radius: 16),
                        const SizedBox(height: 8),
                        Text(spots[i].s('title'), maxLines: 2, overflow: TextOverflow.ellipsis, style: context.type.titleSmall),
                      ],
                    ),
                  ),
                ),
              ),
            ),
          ],
          Heading('Chapters', note: '${d.l('chapters').length} chapters, ${length(d.i('totalMinutes'))}'),
          Group([
            for (final (i, c) in d.l('chapters').cast<Map>().indexed)
              Line(
                c.s('title'),
                note: '${c.s('summary')} ${c['minutes']} min',
                lead: Container(
                  width: 40,
                  height: 40,
                  alignment: Alignment.center,
                  decoration: BoxDecoration(
                    color: _tint.withValues(alpha: context.dark ? .5 : .14),
                    shape: BoxShape.circle,
                  ),
                  child: Text('${i + 1}', style: context.type.titleSmall),
                ),
                onTap: () => context.open(StoryPage(slug, chapter: i)),
              ),
          ]),
          if (d.l('lessons').isNotEmpty) ...[const Heading('What we learn'), Prose(d.l('lessons').map((x) => '- $x').join('\n'), tint: _tint)],
          if (d.l('sources').isNotEmpty) ...[const Heading('Sources'), Prose(d.l('sources').map((x) => '- ${x is Map ? x.values.join('. ') : x}').join('\n'), tint: _tint)],
        ],
      ),
    );
  });
}

/// One chapter to read or listen to.
class StoryPage extends StatefulWidget {
  const StoryPage(this.slug, {super.key, this.chapter = 0, this.id = ''});
  final String slug;
  final int chapter;

  /// The chapter's own name, such as `yusuf-ch-02`, when a link gives that.
  final String id;
  @override
  State<StoryPage> createState() => _StoryPageState();
}

class _StoryPageState extends State<StoryPage> {
  final _scroll = ScrollController(), _rows = <int, GlobalKey>{};
  Map? _d;
  late int _at = widget.chapter;
  int _reading = -1;

  String get _name => 'story${widget.slug}$_at';

  @override
  void initState() {
    super.initState();
    voice.addListener(_sound);
    Pack.find('prophets/${widget.slug}').then((d) {
      if (!mounted || d == null) return;
      _d = d as Map;
      final all = _d!.l('chapters'), named = all.indexWhere((c) => c['id'] == widget.id);
      _go(named >= 0 ? named : widget.chapter.clamp(0, all.length - 1));
    });
  }

  @override
  void dispose() {
    voice.removeListener(_sound);
    if (voice.on.startsWith('story')) voice.hush();
    _scroll.dispose();
    super.dispose();
  }

  void _sound() {
    if (voice.on != _name && _reading >= 0) setState(() => _reading = -1);
  }

  void _go(int i) {
    if (voice.on.startsWith('story')) voice.hush();
    setState(() {
      _at = i;
      _rows.clear();
    });
    if (_scroll.hasClients) _scroll.jumpTo(0);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      store.put('stories', widget.slug, i);
      store.setWord('story', '{}');
      for (final (k, v) in [('slug', widget.slug), ('name', _d!.s('nameEn')), ('title', (_d!.l('chapters')[i] as Map).s('title')), ('chapter', i)]) {
        store.put('story', k, v);
      }
    });
    if (session.on) {
      api.post('/islam/playback/position', {
        'medium': 'story',
        'key': widget.slug,
        'position': {'chapter': i},
      }).ignore();
    }
  }

  void _read(List paras, int from) => voice.read(
    _name,
    [for (final p in paras.skip(from)) ('en', '${p['en']}')],
    step: (i) {
      if (!mounted) return;
      setState(() => _reading = from + i);
      final row = _rows[from + i]?.currentContext;
      if (row != null) Scrollable.ensureVisible(row, alignment: .25, duration: const Duration(milliseconds: 500), curve: Curves.easeInOutCubic);
    },
  );

  @override
  Widget build(BuildContext context) {
    final d = _d;
    if (d == null) return const Scaffold();
    final all = d.l('chapters'), c = all[_at] as Map, paras = c.l('paragraphs'), size = store.number('story', 1);
    final pic = c.s('image').replaceFirst(RegExp(r'^/'), '');
    return Leaf(
      title: c.s('title'),
      note: '${d.s('nameEn')}, chapter ${_at + 1} of ${all.length}',
      src: pic.isEmpty || pic.endsWith('.svg') || pic.contains('nuh-1') ? poster('tree') : 'assets/site/spa/$pic',
      tint: _tint,
      controller: _scroll,
      actions: [
        IconButton(tooltip: 'Smaller text', onPressed: () => setState(() => store.setNumber('story', (size - .1).clamp(.8, 1.6))), icon: const Icon(Icons.text_decrease_rounded)),
        IconButton(tooltip: 'Bigger text', onPressed: () => setState(() => store.setNumber('story', (size + .1).clamp(.8, 1.6))), icon: const Icon(Icons.text_increase_rounded)),
      ],
      bottom: Material(
        color: context.dark ? const Color(0xFF0E3B2C) : Pigment.green,
        child: SafeArea(
          top: false,
          child: ListenableBuilder(
            listenable: voice,
            builder: (context, _) {
              final on = voice.on == _name;
              return Padding(
                padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 8),
                child: Row(
                  children: [
                    IconButton(tooltip: 'Chapter before', onPressed: _at == 0 ? null : () => _go(_at - 1), color: Colors.white, disabledColor: Colors.white30, icon: const Icon(Icons.skip_previous_rounded)),
                    Expanded(
                      child: Text(
                        on
                            ? (voice.paused ? 'Paused' : 'Reading aloud')
                            : voice.failed
                            ? 'Reading aloud needs the internet'
                            : 'Listen, ${c['minutes']} min',
                        textAlign: TextAlign.center,
                        style: context.type.titleMedium!.copyWith(color: Colors.white),
                      ),
                    ),
                    IconButton.filled(
                      iconSize: 28,
                      tooltip: on && !voice.paused ? 'Pause' : 'Listen',
                      style: IconButton.styleFrom(backgroundColor: Pigment.gold, foregroundColor: Pigment.night),
                      onPressed: () => !on ? _read(paras, 0) : (voice.paused ? voice.resume() : voice.pause()),
                      icon: Icon(on && !voice.paused ? Icons.pause_rounded : Icons.play_arrow_rounded),
                    ),
                    IconButton(tooltip: 'Next chapter', onPressed: _at + 1 == all.length ? null : () => _go(_at + 1), color: Colors.white, disabledColor: Colors.white30, icon: const Icon(Icons.skip_next_rounded)),
                  ],
                ),
              );
            },
          ),
        ),
      ),
      build: (context, _) => [
        if (c.s('titleAr').isNotEmpty)
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 12, 20, 4),
            child: Arabic(c.s('titleAr'), size: 28, align: TextAlign.center, color: onGround(context, _tint)),
          ),
        for (final (i, p) in paras.cast<Map>().indexed)
          GestureDetector(
            key: _rows.putIfAbsent(i, GlobalKey.new),
            onLongPress: () => _read(paras, i),
            child: AnimatedContainer(
              duration: const Duration(milliseconds: 250),
              color: _reading == i ? Pigment.gold.withValues(alpha: context.dark ? .2 : .25) : Pigment.gold.withValues(alpha: 0),
              padding: const EdgeInsets.fromLTRB(20, 10, 20, 10),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(p.s('en'), style: context.type.bodyLarge!.copyWith(fontSize: 17 * size, height: 1.75)),
                  if (p.s('ref').isNotEmpty)
                    Padding(
                      padding: const EdgeInsets.only(top: 6),
                      child: Text(p.s('ref'), style: context.type.labelMedium!.copyWith(color: onGround(context, _tint))),
                    ),
                ],
              ),
            ),
          ),
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 20, 16, 0),
          child: _at + 1 < all.length
              ? FilledButton(
                  onPressed: () => _go(_at + 1),
                  child: Text('Next: ${(all[_at + 1] as Map).s('title')}', textAlign: TextAlign.center),
                )
              : FilledButton(onPressed: () => Navigator.pop(context), child: const Text('You finished the story')),
        ),
      ],
    );
  }
}
