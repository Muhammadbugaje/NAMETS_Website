import 'package:flutter/material.dart';

import '../core/data.dart';
import '../ui/art.dart';
import '../ui/kit.dart';
import '../ui/theme.dart';
import 'links.dart';

/// A line of time: what happened, in order.
class Times extends StatelessWidget {
  const Times(this.rows, {super.key, required this.when, required this.what, required this.text, required this.tint, this.more});
  final List rows;
  final String when, what, text;
  final Color tint;
  final Widget? Function(Map)? more;
  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.fromLTRB(20, 0, 20, 0),
    child: Column(
      children: [
        for (final (i, r) in rows.indexed)
          IntrinsicHeight(
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                SizedBox(
                  width: 26,
                  child: Stack(
                    alignment: Alignment.topCenter,
                    children: [
                      if (i < rows.length - 1) Positioned(top: 12, bottom: 0, child: Container(width: 2, color: tint.withValues(alpha: .35))),
                      Padding(
                        padding: const EdgeInsets.only(top: 5),
                        child: Transform.rotate(angle: .785, child: Container(width: 11, height: 11, color: onGround(context, tint))),
                      ),
                    ],
                  ),
                ),
                const SizedBox(width: 12),
                Expanded(
                  child: Padding(
                    padding: const EdgeInsets.only(bottom: 26),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text('${r[when]}', style: context.type.labelLarge!.copyWith(color: onGround(context, tint))),
                        const SizedBox(height: 3),
                        Text('${r[what]}', style: context.type.titleLarge),
                        const SizedBox(height: 5),
                        Text('${r[text]}', style: context.type.bodyLarge),
                        ?more?.call(r as Map),
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
      ],
    ),
  );
}

class QuranStory extends StatelessWidget {
  const QuranStory({super.key});
  @override
  Widget build(BuildContext context) => Leaf(
    title: 'How the Qur’an came to us',
    note: 'From Cave Hira to the book in your hand',
    src: art('photos/hira'),
    tint: Pigment.umber,
    pack: 'content/timeline',
    build: (context, d) => [
      const SizedBox(height: 14),
      Times(d as List, when: 'when', what: 'title', text: 'body', tint: Pigment.umber),
      const Heading('The shape of the book'),
      packed('structure', (context, s) => Group([for (final r in s as List) Line('${r['label']}: ${r['value']}', note: '${r['note']}')])),
      const Heading('Surahs to know first'),
      packed(
        'spotlights',
        (context, s) => Column(
          children: [
            for (final r in s as List)
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 0, 16, 10),
                child: Panel(
                  onTap: () => openLink(context, '/islam/quran/${'${r['ref']}'.split(' ').first}'),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('${r['title']}', style: context.type.titleLarge),
                      const SizedBox(height: 4),
                      Text('${r['lesson']}', style: context.type.bodyMedium),
                    ],
                  ),
                ),
              ),
          ],
        ),
      ),
      const Heading('What it teaches us'),
      packed('lessons', (context, s) => Prose((s as List).map((x) => '- $x').join('\n'), tint: Pigment.umber)),
    ],
  );
}

Widget packed(String name, Widget Function(BuildContext, dynamic) build) => Bit('', build, pack: 'content/$name');

class SciencePage extends StatelessWidget {
  const SciencePage({super.key});
  @override
  Widget build(BuildContext context) => Leaf(
    title: 'Signs in creation',
    note: 'The Qur’an is a book of guidance, not of science. These verses ask us to look up, look down and think.',
    src: art('photos/stars'),
    tint: Pigment.lapis,
    pack: 'content/topics',
    build: (context, d) => [
      for (final t in (d as List).cast<Map>()) ...[
        const SizedBox(height: 18),
        if (t.s('img').isNotEmpty)
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: Photo(t.s('img'), label: t.s('imgAlt')),
          ),
        Heading(t.s('title'), note: 'Qur’an ${t.s('ref')}', top: 16),
        Say(t.s('verse'), style: context.type.titleLarge!.copyWith(color: onGround(context, Pigment.lapis))),
        Say(t.s('body')),
        Say(t.s('later')),
        if (t.s('imgCredit').isNotEmpty) Say(t.s('imgCredit'), style: context.type.labelSmall),
      ],
    ],
  );
}

class MiraclesPage extends StatefulWidget {
  const MiraclesPage({super.key});
  @override
  State<MiraclesPage> createState() => _MiraclesPageState();
}

class _MiraclesPageState extends State<MiraclesPage> {
  String _at = 'all';
  @override
  Widget build(BuildContext context) => Leaf(
    title: 'Signs and miracles',
    note: 'The Book, what was foretold, and the signs given to the Messenger ﷺ',
    src: art('photos/night'),
    tint: Pigment.plum,
    pack: 'content/miracles',
    build: (context, d) {
      final all = (d as List).cast<Map>().where((m) => _at == 'all' || m['category'] == _at).toList();
      return [
        const SizedBox(height: 14),
        packed('categories', (context, c) => Picks([for (final x in c as List) ('${x['id']}', '${x['label']}')], _at, (v) => setState(() => _at = v), tint: Pigment.plum)),
        const SizedBox(height: 14),
        Many(all.length, (context, i) {
          final m = all[i];
          return Padding(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
            child: Panel(
              onTap: () => context.open(
                Leaf(
                  title: m.s('title'),
                  note: m.s('ref'),
                  tint: Pigment.plum,
                  src: art('photos/night'),
                  tall: 240,
                  build: (context, _) => [
                    if (m.s('arabic').isNotEmpty)
                      Padding(
                        padding: const EdgeInsets.fromLTRB(20, 16, 20, 12),
                        child: Arabic(m.s('arabic'), size: 27, align: TextAlign.center),
                      ),
                    Say(m.s('verse'), style: context.type.titleLarge),
                    Say(m.s('body')),
                    const Heading('Think about it', top: 14),
                    Say(m.s('reflection')),
                    const Heading('Where this comes from', top: 14),
                    Say(m.s('source'), style: context.type.bodyMedium),
                  ],
                ),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(m.s('title'), style: context.type.titleLarge),
                  const SizedBox(height: 5),
                  Text(m.s('verse'), maxLines: 3, overflow: TextOverflow.ellipsis, style: context.type.bodyMedium),
                  const SizedBox(height: 7),
                  Text(m.s('ref'), style: context.type.labelMedium!.copyWith(color: onGround(context, Pigment.plum))),
                ],
              ),
            ),
          );
        }),
      ];
    },
  );
}

class SirahPage extends StatelessWidget {
  const SirahPage({super.key});
  @override
  Widget build(BuildContext context) => Leaf(
    title: 'Life of the Prophet ﷺ',
    note: 'The sirah in order, then the caliphs and the centuries that followed',
    src: art('study-hub/lib-sirah'),
    tint: Pigment.verdigris,
    pack: 'content/sirah_events',
    build: (context, d) => [
      const SizedBox(height: 14),
      Times(
        d as List,
        when: 'date',
        what: 'title',
        text: 'detail',
        tint: Pigment.verdigris,
        more: (r) => r.s('quranRef').isEmpty
            ? null
            : Padding(
                padding: const EdgeInsets.only(top: 8),
                child: ActionChip(
                  avatar: const Icon(Icons.menu_book_rounded, size: 17),
                  label: Text('Qur’an ${r.s('quranRef')}'),
                  onPressed: () => openLink(context, '/islam/quran/${r.s('quranRef').split(RegExp('[ ,;–-]')).first.replaceFirst(':', '?ayah=')}'),
                ),
              ),
      ),
      Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16),
        child: Panel(
          onTap: () => openLink(context, '/islam/studyhub/6'),
          child: Line('Study it lesson by lesson', note: 'Level 6 of the Study Hub, with a quiz after each lesson', icon: Icons.school_outlined, tint: Pigment.verdigris),
        ),
      ),
      const Heading('The rightly guided caliphs'),
      packed('caliphs', (context, x) => Times(x as List, when: 'period', what: 'name', text: 'points', tint: Pigment.emerald)),
      const Heading('The empires', top: 12),
      packed('empires', (context, x) => Times(x as List, when: 'period', what: 'name', text: 'points', tint: Pigment.umber)),
      const Heading('Scholars of the golden age', top: 12),
      packed('golden_age', (context, x) => Times(x as List, when: 'field', what: 'name', text: 'knownFor', tint: Pigment.lapis)),
      const Heading('Islam in West Africa', note: 'How it reached Kanem, Mali and Hausaland', top: 12),
      packed('west_africa', (context, x) => Times(x as List, when: 'date', what: 'title', text: 'detail', tint: Pigment.vermilion)),
    ],
  );
}

class SourcesPage extends StatelessWidget {
  const SourcesPage({super.key});
  @override
  Widget build(BuildContext context) {
    Widget part(String name) => packed(
      name,
      (context, d) =>
          Group([for (final r in (d as List).cast<Map>()) Line(r.s('name'), note: '${r.s('what')}. ${r.s('use')} Licence: ${r.s('licence')}', onTap: r.s('url').isEmpty ? null : () => openLink(context, r.s('url')))]),
    );
    return Leaf(
      title: 'Sources and credits',
      note: 'Where every text, voice and picture here comes from',
      tint: Pigment.umber,
      src: art('study-hub/ornament-scroll'),
      build: (context, _) => [
        const Heading('Texts, recitations and pictures'),
        part('content'),
        const Heading('Books and references'),
        part('reference'),
        const Heading('Software'),
        part('code'),
        const Say(
          'In this app the words of the letters and tajweed lessons are from Shaykh al-Husary’s teaching recitation (EveryAyah), and the surahs that come with it are read by Mishary al-Afasy (Islamic Network).',
          pad: EdgeInsets.fromLTRB(20, 24, 20, 0),
        ),
      ],
    );
  }
}

class LegalPage extends StatelessWidget {
  const LegalPage(this.name, this.title, {super.key});
  final String name, title;
  @override
  Widget build(BuildContext context) => Leaf(
    title: title,
    note: 'NAMETS, Ahmadu Bello University, Zaria',
    tint: Pigment.green,
    tall: 220,
    pack: 'content/$name',
    build: (context, d) => [
      const SizedBox(height: 6),
      for (final r in (d as List).cast<Map>())
        switch (r['k']) {
          'h2' => Heading(r.s('t')),
          'h3' => Say(r.s('t'), style: context.type.titleMedium),
          'li' => Prose('- ${r.s('t')}'),
          _ => Say(r.s('t')),
        },
    ],
  );
}

/// An arch with a picture in it and its name below: how the learning rooms are shown.
class ArchDoor extends StatelessWidget {
  const ArchDoor(this.title, this.note, this.src, this.tint, this.onTap, {super.key});
  final String title, note, src;
  final Color tint;
  final VoidCallback onTap;
  @override
  Widget build(BuildContext context) => Tap(
    onTap: onTap,
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Expanded(
          child: CustomPaint(
            painter: ArchLine(onGround(context, tint), 2),
            child: Padding(
              padding: const EdgeInsets.fromLTRB(6, 7, 6, 0),
              child: ClipPath(
                clipper: const ArchClip(),
                child: ColoredBox(color: tint, child: Pic(src, wide: 560)),
              ),
            ),
          ),
        ),
        Container(height: 5, margin: const EdgeInsets.only(bottom: 9), color: onGround(context, tint)),
        Text(title, maxLines: 2, overflow: TextOverflow.ellipsis, style: context.type.titleMedium),
        const SizedBox(height: 2),
        Text(note, maxLines: 2, overflow: TextOverflow.ellipsis, style: context.type.bodySmall),
      ],
    ),
  );
}
