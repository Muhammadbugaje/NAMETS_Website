import 'package:flutter/material.dart';

import '../audio.dart';
import '../store.dart';
import '../theme.dart';
import '../widgets.dart';

void openSurah(BuildContext context, int number, String name, {int ayah = 1}) => Navigator.push(
  context,
  MaterialPageRoute(
    builder: (_) => SurahPage(number: number, name: name, ayah: ayah),
  ),
);

/// In al-Fatihah the site shows the bismillah above the surah and counts from the ayah after it.
int shown(int surah, int ayah) => surah == 1 ? ayah - 1 : ayah;

/// Letters only, so "al ikhlas" finds "Al-Ikhlas" and "baqara" finds "Al-Baqarah".
String _bare(Object? v) => '$v'.toLowerCase().replaceAll(RegExp(r'[^a-z0-9\u0621-\u064a]'), '');

class SurahList extends StatefulWidget {
  const SurahList({super.key});

  @override
  State<SurahList> createState() => _SurahListState();
}

class _SurahListState extends State<SurahList> {
  String _find = '';

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('The Qur’an')),
    body: Load('/islam/quran/surahs', (context, d) {
      final all = d['results'] as List, q = _bare(_find);
      final list = q.isEmpty ? all : all.where((s) => '${s['number']}' == q || _bare(s['name_translit']).contains(q) || _bare(s['name_en']).contains(q) || _bare(s['name_ar']).contains(q)).toList();
      return ListenableBuilder(
        listenable: store,
        builder: (context, _) {
          final place = store.place, here = place == null ? null : all.where((s) => s['number'] == place.$1).firstOrNull;
          return ListView.builder(
            keyboardDismissBehavior: ScrollViewKeyboardDismissBehavior.onDrag,
            itemCount: list.length + 1,
            itemBuilder: (context, i) {
              if (i == 0) {
                return Padding(
                  padding: const EdgeInsets.fromLTRB(20, 4, 20, 10),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.stretch,
                    children: [
                      TextField(
                        onChanged: (v) => setState(() => _find = v),
                        textInputAction: TextInputAction.search,
                        decoration: InputDecoration(
                          hintText: 'Find a surah by name or number',
                          prefixIcon: const Icon(Icons.search),
                          filled: true,
                          fillColor: context.ink.surfaceContainer,
                          border: OutlineInputBorder(borderRadius: BorderRadius.circular(14), borderSide: BorderSide.none),
                        ),
                      ),
                      if (here != null && q.isEmpty) ...[
                        const SizedBox(height: 12),
                        FilledButton(
                          onPressed: () => openSurah(context, place.$1, here['name_translit'], ayah: place.$2),
                          child: Text('Continue ${here['name_translit']}, ayah ${shown(place!.$1, place.$2).clamp(1, 999)}', textAlign: TextAlign.center),
                        ),
                      ],
                      if (list.isEmpty)
                        Padding(
                          padding: const EdgeInsets.only(top: 32),
                          child: Text('No surah matches “$_find”.', style: context.type.bodyLarge, textAlign: TextAlign.center),
                        ),
                    ],
                  ),
                );
              }
              final s = list[i - 1];
              return ListTile(
                leading: SizedBox(
                  width: 34,
                  child: Text('${s['number']}', style: context.type.titleMedium?.copyWith(color: context.ink.onSurfaceVariant)),
                ),
                title: Text('${s['name_translit']}'),
                subtitle: Text('${s['name_en']}, ${s['verses_count']} ayahs'),
                trailing: Arabic('${s['name_ar']}', size: 23, height: 1.4),
                onTap: () => openSurah(context, s['number'], s['name_translit']),
              );
            },
          );
        },
      );
    }),
  );
}

class SurahPage extends StatefulWidget {
  const SurahPage({super.key, required this.number, required this.name, this.ayah = 1});
  final int number, ayah;
  final String name;

  @override
  State<SurahPage> createState() => _SurahPageState();
}

class _SurahPageState extends State<SurahPage> {
  final _scroll = ScrollController(), _centre = GlobalKey(), _rows = <int, GlobalKey>{};
  late int _from = widget.ayah, _seen = widget.ayah, _heard = 0;
  List _ayahs = const [];

  @override
  void initState() {
    super.initState();
    voice.addListener(_follow);
  }

  @override
  void dispose() {
    voice.removeListener(_follow);
    if (voice.surah == widget.number) voice.hush();
    _scroll.dispose();
    super.dispose();
  }

  /// Keeps the ayah being recited on the screen.
  void _follow() {
    if (voice.surah != widget.number || voice.ayah == _heard || voice.ayah == 0) return;
    final first = _heard == 0;
    _heard = voice.ayah;
    store.place = (widget.number, _heard);
    final row = _rows[_heard]?.currentContext;
    if (row != null) {
      if (!first) Scrollable.ensureVisible(row, alignment: .12, duration: const Duration(milliseconds: 500), curve: Curves.easeInOutCubic);
    } else {
      setState(() => _from = _heard);
      if (_scroll.hasClients) _scroll.jumpTo(0);
    }
  }

  /// The first ayah whose end is still below the top of the page.
  void _mark() {
    final top = (context.findRenderObject() as RenderBox?)?.localToGlobal(Offset.zero).dy ?? 0;
    final list = _rows.entries.where((e) => e.value.currentContext != null).toList()..sort((a, b) => a.key.compareTo(b.key));
    for (final e in list) {
      final box = e.value.currentContext!.findRenderObject() as RenderBox;
      if (box.localToGlobal(Offset(0, box.size.height)).dy > top + 150) {
        if (e.key != _seen) store.place = (widget.number, _seen = e.key);
        return;
      }
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      title: Text(widget.name),
      actions: [IconButton(onPressed: () => showReading(context), icon: const Icon(Icons.text_fields), tooltip: 'Reading settings')],
    ),
    body: Load('/islam/quran/surahs/${widget.number}', (context, d) {
      _ayahs = d['ayahs'] as List;
      final rows = [
        for (final a in _ayahs)
          if (!(widget.number == 1 && a['number'] == 1)) a,
      ];
      final cut = rows.indexWhere((a) => a['number'] >= _from), split = cut < 0 ? 0 : cut;
      final before = rows.sublist(0, split).reversed.toList(), after = rows.sublist(split);
      return NotificationListener<ScrollEndNotification>(
        onNotification: (_) {
          // The rows settle into place in the frame after the scroll ends.
          WidgetsBinding.instance.addPostFrameCallback((_) {
            if (mounted) _mark();
          });
          return false;
        },
        child: ListenableBuilder(
          listenable: Listenable.merge([store, voice]),
          builder: (context, _) => CustomScrollView(
            controller: _scroll,
            center: split == 0 ? null : _centre,
            slivers: [
              if (split > 0) ...[SliverToBoxAdapter(child: _Opening(d)), SliverList.builder(itemCount: before.length, itemBuilder: (_, i) => _row(before[i]))] else SliverToBoxAdapter(child: _Opening(d)),
              SliverList.builder(key: _centre, itemCount: after.length, itemBuilder: (_, i) => _row(after[i])),
              const SliverToBoxAdapter(child: SizedBox(height: 40)),
            ],
          ),
        ),
      );
    }),
    bottomNavigationBar: ListenableBuilder(
      listenable: voice,
      builder: (context, _) {
        final on = voice.surah == widget.number && voice.ayah > 0;
        return Material(
          color: context.ink.surfaceContainerHigh,
          child: SafeArea(
            top: false,
            child: Padding(
              padding: const EdgeInsets.fromLTRB(20, 8, 12, 8),
              child: Row(
                children: [
                  Expanded(
                    child: Text(
                      voice.failed && !on
                          ? 'The recitation did not play. Check your connection.'
                          : on
                          ? 'Ayah ${shown(widget.number, voice.ayah)}'
                          : 'Listen from ayah ${shown(widget.number, _seen).clamp(1, 999)}',
                      style: context.type.titleMedium,
                    ),
                  ),
                  if (on) IconButton(onPressed: voice.hush, icon: const Icon(Icons.stop_rounded), tooltip: 'Stop'),
                  IconButton.filled(
                    iconSize: 30,
                    onPressed: () => !on ? _play(_seen) : (voice.paused ? voice.resume() : voice.pause()),
                    icon: Icon(on && !voice.paused ? Icons.pause_rounded : Icons.play_arrow_rounded),
                    tooltip: on && !voice.paused ? 'Pause' : 'Play',
                  ),
                ],
              ),
            ),
          ),
        );
      },
    ),
  );

  void _play(int from) {
    if (_ayahs.isEmpty) return;
    _heard = 0;
    voice.recite(widget.number, _ayahs, from, store.reciter);
  }

  Widget _row(dynamic a) {
    final n = a['number'] as int, on = voice.surah == widget.number && voice.ayah == n, tr = a['translations'] as List? ?? const [];
    return AnimatedContainer(
      key: _rows.putIfAbsent(n, GlobalKey.new),
      duration: const Duration(milliseconds: 250),
      color: on ? context.ink.surfaceContainer : context.ink.surfaceContainer.withValues(alpha: 0),
      padding: const EdgeInsets.fromLTRB(20, 14, 20, 16),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Arabic('${a['text_uthmani']}', quran: true, size: 29 * store.arabic, height: 2.05),
          if (store.translation && tr.isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(top: 8),
              child: Text('${tr.first['text']}', style: context.type.bodyLarge),
            ),
          Row(
            children: [
              Expanded(
                child: Text('${shown(widget.number, n)}', style: context.type.bodySmall?.copyWith(fontWeight: FontWeight.w700)),
              ),
              IconButton(onPressed: () => on ? voice.hush() : _play(n), icon: Icon(on ? Icons.stop_rounded : Icons.play_arrow_rounded), tooltip: on ? 'Stop' : 'Play from ayah ${shown(widget.number, n)}'),
            ],
          ),
        ],
      ),
    );
  }
}

class _Opening extends StatelessWidget {
  const _Opening(this.d);
  final dynamic d;

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.fromLTRB(20, 6, 20, 14),
    child: Column(
      children: [
        Arabic('${d['name_ar']}', size: 42, height: 1.5),
        Text('${d['name_en']}', style: context.type.bodyLarge),
        Text('Revealed in ${d['revelation_place'] == 'meccan' ? 'Makkah' : 'Madinah'}', style: context.type.bodySmall),
        // At-Tawbah has no bismillah.
        if (d['number'] != 9)
          const Padding(
            padding: EdgeInsets.only(top: 12),
            child: Arabic('بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ', quran: true, size: 30, align: TextAlign.center),
          ),
      ],
    ),
  );
}

/// Text size, translation and reciter.
void showReading(BuildContext context) => showModalBottomSheet<void>(
  context: context,
  showDragHandle: true,
  isScrollControlled: true,
  useSafeArea: true,
  builder: (context) => ListenableBuilder(
    listenable: store,
    builder: (context, _) => SingleChildScrollView(
      padding: const EdgeInsets.only(bottom: 24),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 20),
            child: Arabic('ٱلۡحَمۡدُ لِلَّهِ رَبِّ ٱلۡعَٰلَمِينَ', quran: true, size: 29 * store.arabic, align: TextAlign.center),
          ),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 12),
            child: Slider(
              value: store.arabic,
              min: .8,
              max: 1.7,
              divisions: 9,
              label: '${(store.arabic * 100).round()}%',
              semanticFormatterCallback: (v) => 'Arabic text size ${(v * 100).round()} percent',
              onChanged: (v) => store.arabic = v,
            ),
          ),
          SwitchListTile(title: const Text('Show the English meaning'), subtitle: const Text('Saheeh International'), value: store.translation, onChanged: (v) => store.translation = v),
          const Heading('Reciter'),
          Load(
            '/islam/quran/reciters',
            (context, d) => RadioGroup<String>(
              groupValue: store.reciter,
              onChanged: (v) {
                if (v == null) return;
                if (voice.surah > 0) voice.hush();
                store.reciter = v;
              },
              child: Column(
                children: [for (final r in d['results'] as List) RadioListTile<String>(value: r['id'], title: Text('${r['name']}'))],
              ),
            ),
          ),
        ],
      ),
    ),
  ),
);
