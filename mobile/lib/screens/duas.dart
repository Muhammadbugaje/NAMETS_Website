import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../api.dart';
import '../store.dart';
import '../theme.dart';
import '../widgets.dart';

class DuasPage extends StatelessWidget {
  const DuasPage({super.key});

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Duas')),
    body: Load('/islam/duas/categories', (context, d) {
      final all = (d['results'] as List).where((c) => (c['count'] as int? ?? 0) > 0).toList();
      return ListView.separated(
        itemCount: all.length,
        separatorBuilder: (_, _) => const Divider(indent: 20),
        itemBuilder: (context, i) => ListTile(
          title: Text('${all[i]['title']}'),
          subtitle: Text(all[i]['count'] == 1 ? '1 dua' : '${all[i]['count']} duas'),
          trailing: const Icon(Icons.chevron_right),
          onTap: () => Navigator.push(
            context,
            MaterialPageRoute(
              builder: (_) => DuaList(slug: '${all[i]['slug']}', title: '${all[i]['title']}', count: all[i]['count']),
            ),
          ),
        ),
      );
    }),
  );
}

class DuaList extends StatefulWidget {
  const DuaList({super.key, required this.slug, required this.title, required this.count});
  final String slug, title;
  final int count;

  @override
  State<DuaList> createState() => _DuaListState();
}

class _DuaListState extends State<DuaList> {
  final List _more = [];
  bool _busy = false;

  String _path(int from) => '/islam/duas?category=${Uri.encodeQueryComponent(widget.slug)}&limit=50&offset=$from';

  Future<void> _next(int from) async {
    if (_busy) return;
    _busy = true;
    try {
      final d = await api.fresh(_path(from)).onError((_, _) async => await api.saved(_path(from)) ?? {'results': const []});
      if (mounted && (d['results'] as List).isNotEmpty) setState(() => _more.addAll(d['results']));
    } finally {
      _busy = false;
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: Text(widget.title)),
    body: Load(_path(0), (context, d) {
      final seen = <Object?>{},
          all = [
            for (final x in [...d['results'] as List, ..._more])
              if (seen.add(x['id'])) x,
          ],
          total = d['count'] as int;
      return ListenableBuilder(
        listenable: store,
        builder: (context, _) => ListView.separated(
          padding: const EdgeInsets.only(bottom: 32),
          itemCount: all.length + (all.length < total ? 1 : 0),
          separatorBuilder: (_, _) => const Divider(indent: 20, endIndent: 20),
          itemBuilder: (context, i) => i == all.length
              ? Padding(
                  padding: const EdgeInsets.all(20),
                  child: OutlinedButton(onPressed: () => _next(all.length), child: Text('Show more (${total - all.length} left)')),
                )
              : DuaView(all[i]),
        ),
      );
    }),
  );
}

class DuaView extends StatelessWidget {
  const DuaView(this.d, {super.key});
  final dynamic d;

  @override
  Widget build(BuildContext context) {
    String part(String k) => '${d[k] ?? ''}'.trim();
    final kept = store.kept.contains('${d['id']}');
    return Padding(
      padding: const EdgeInsets.fromLTRB(20, 20, 20, 10),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.stretch,
        children: [
          Text(part('title'), style: context.type.titleMedium),
          const SizedBox(height: 8),
          Arabic(part('arabic'), size: 27 * store.arabic, height: 2),
          if (part('transliteration').isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(top: 8),
              child: Text(part('transliteration'), style: context.type.bodyMedium),
            ),
          if (part('translation').isNotEmpty)
            Padding(
              padding: const EdgeInsets.only(top: 8),
              child: Text(part('translation'), style: context.type.bodyLarge),
            ),
          Row(
            children: [
              Expanded(child: Text(part('reference').isEmpty ? 'No source recorded yet' : part('reference'), style: context.type.bodySmall)),
              IconButton(
                tooltip: 'Copy',
                icon: const Icon(Icons.copy_rounded, size: 20),
                onPressed: () {
                  Clipboard.setData(ClipboardData(text: [part('arabic'), part('translation'), part('reference')].where((x) => x.isNotEmpty).join('\n\n')));
                  ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('Copied')));
                },
              ),
              IconButton(tooltip: kept ? 'Remove the mark' : 'Mark this dua', isSelected: kept, icon: const Icon(Icons.bookmark_border_rounded), selectedIcon: const Icon(Icons.bookmark_rounded), onPressed: () => store.keep(d['id'])),
            ],
          ),
        ],
      ),
    );
  }
}
