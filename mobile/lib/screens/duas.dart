import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:share_plus/share_plus.dart';

import '../core/audio.dart';
import '../core/data.dart';
import '../core/store.dart';
import '../ui/kit.dart';
import '../ui/theme.dart';

const _tint = Pigment.plum;

class DuasPage extends StatefulWidget {
  const DuasPage({super.key});
  @override
  State<DuasPage> createState() => _DuasPageState();
}

class _DuasPageState extends State<DuasPage> {
  String _words = '';
  List<Map> _all = const [];

  @override
  void initState() {
    super.initState();
    Pack.find('duas').then((d) => mounted ? setState(() => _all = rows(d)) : null);
  }

  static IconData _icon(String s) => switch (s) {
    _ when s.contains('morning') => Icons.wb_sunny_outlined,
    _ when s.contains('sleep') || s.contains('night') => Icons.bedtime_outlined,
    _ when s.contains('travel') => Icons.directions_bus_outlined,
    _ when s.contains('food') || s.contains('eat') => Icons.restaurant_rounded,
    _ when s.contains('prayer') || s.contains('salah') || s.contains('mosque') => Icons.mosque_outlined,
    _ when s.contains('hajj') || s.contains('umrah') => Icons.explore_outlined,
    _ when s.contains('sick') || s.contains('ill') || s.contains('heal') => Icons.healing_outlined,
    _ when s.contains('rain') || s.contains('weather') => Icons.water_drop_outlined,
    _ when s.contains('quran') => Icons.menu_book_outlined,
    _ when s.contains('family') || s.contains('marri') || s.contains('parent') => Icons.family_restroom_rounded,
    _ when s.contains('home') || s.contains('house') => Icons.home_outlined,
    _ when s.contains('forgive') || s.contains('repent') => Icons.favorite_border_rounded,
    _ => Icons.front_hand_outlined,
  };

  @override
  Widget build(BuildContext context) => Leaf(
    title: 'Duas',
    note: 'Supplications for waking, eating, travelling, worrying and giving thanks',
    src: art('photos/sunrise'),
    tint: _tint,
    path: '/islam/duas/categories',
    build: (context, d) {
      final q = _words.toLowerCase();
      final found = q.length < 2 ? const <Map>[] : _all.where((x) => '${x['title']} ${x['translation']} ${x['transliteration']}'.toLowerCase().contains(q)).toList();
      final cats = rows(d).where((c) => c.i('count') > 0).toList();
      return [
        Find('Search all ${_all.length} duas', (v) => setState(() => _words = v)),
        if (q.length >= 2) ...[
          if (found.isEmpty) const Empty('No dua has those words.', icon: Icons.search_off_rounded),
          Many(found.length, (context, i) => DuaCard(found[i])),
        ] else ...[
          ListenableBuilder(
            listenable: store,
            builder: (context, _) => store.list('duas').isEmpty
                ? const SizedBox.shrink()
                : Padding(
                    padding: const EdgeInsets.only(bottom: 14),
                    child: Group([
                      Line(
                        'Duas you kept',
                        note: count(store.list('duas').length, 'dua'),
                        icon: Icons.favorite_rounded,
                        tint: Pigment.vermilion,
                        onTap: () => context.open(DuaList('Duas you kept', (x) => store.has('duas', x['id']))),
                      ),
                    ]),
                  ),
          ),
          Group([
            for (final c in cats)
              Line(c.s('title'), note: count(c.i('count'), 'dua'), icon: _icon(c.s('slug').toLowerCase()), tint: _tint, onTap: () => context.open(DuaList(c.s('title'), (x) => x['category'] == c['slug']))),
          ]),
        ],
      ];
    },
  );
}

class DuaList extends StatelessWidget {
  const DuaList(this.title, this.pick, {super.key});
  final String title;
  final bool Function(Map) pick;
  @override
  Widget build(BuildContext context) => Leaf(
    title: title,
    tint: _tint,
    src: art('photos/sunrise'),
    tall: 210,
    pack: 'duas',
    build: (context, d) {
      final all = rows(d).where(pick).toList();
      return [const SizedBox(height: 14), if (all.isEmpty) const Empty('Nothing here yet.'), Many(all.length, (context, i) => DuaCard(all[i]))];
    },
  );
}

class DuaCard extends StatefulWidget {
  const DuaCard(this.d, {super.key});
  final Map d;
  @override
  State<DuaCard> createState() => _DuaCardState();
}

class _DuaCardState extends State<DuaCard> {
  int _said = 0;
  @override
  Widget build(BuildContext context) {
    final d = widget.d, name = 'dua${d['id']}';
    return Padding(
      padding: const EdgeInsets.fromLTRB(16, 0, 16, 14),
      child: Panel(
        padding: const EdgeInsets.fromLTRB(18, 18, 18, 8),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          children: [
            Text(d.s('title'), style: context.type.titleLarge),
            const SizedBox(height: 10),
            Arabic(d.s('arabic'), size: 26),
            if (d.s('transliteration').isNotEmpty) ...[
              const SizedBox(height: 10),
              Text(
                d.s('transliteration'),
                style: context.type.bodyMedium!.copyWith(fontStyle: FontStyle.italic, color: context.ink.onSurfaceVariant),
              ),
            ],
            const SizedBox(height: 10),
            Text(d.s('translation'), style: context.type.bodyLarge),
            if (d.s('reference').isNotEmpty) ...[const SizedBox(height: 8), Text(d.s('reference'), style: context.type.bodySmall)],
            const SizedBox(height: 6),
            Row(
              children: [
                Hear(name: name, label: 'Hear it read', size: 44, tint: _tint, play: () => voice.on == name ? voice.hush() : voice.read(name, [('ar', d.s('arabic'))])),
                const SizedBox(width: 8),
                Tooltip(
                  message: 'Count each time you say it',
                  child: TextButton(
                    onPressed: () {
                      HapticFeedback.lightImpact();
                      setState(() => _said++);
                    },
                    child: Text(_said == 0 ? 'Count' : '$_said'),
                  ),
                ),
                const Spacer(),
                ListenableBuilder(
                  listenable: store,
                  builder: (context, _) {
                    final kept = store.has('duas', d['id']);
                    return IconButton(
                      tooltip: kept ? 'Kept. Tap to remove' : 'Keep this dua',
                      onPressed: () => store.flip('duas', d['id']),
                      icon: Icon(kept ? Icons.favorite_rounded : Icons.favorite_border_rounded, color: kept ? context.ink.error : null),
                    );
                  },
                ),
                IconButton(tooltip: 'Share', onPressed: () => Share.share('${d['title']}\n\n${d['arabic']}\n\n${d['translation']}\n\n${d['reference']}'), icon: const Icon(Icons.ios_share_rounded)),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
