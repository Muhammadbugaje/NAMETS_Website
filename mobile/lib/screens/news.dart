import 'package:flutter/material.dart';

import '../prayer.dart';
import '../theme.dart';
import '../widgets.dart';

void _open(BuildContext context, Widget page) => Navigator.push(context, MaterialPageRoute(builder: (_) => page));

/// Announcements are written as text; some carry a little HTML.
String plain(Object? v) => '${v ?? ''}'
    .replaceAll(RegExp(r'<br\s*/?>|</p>|</li>|</h\d>', caseSensitive: false), '\n')
    .replaceAll(RegExp(r'</?[a-zA-Z][^>]*>'), '')
    .replaceAll('&nbsp;', ' ')
    .replaceAll('&quot;', '"')
    .replaceAll('&#39;', '’')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&amp;', '&')
    .replaceAll(RegExp(r'\n{3,}'), '\n\n')
    .trim();

class EventTile extends StatelessWidget {
  const EventTile(this.e, {super.key});
  final dynamic e;

  @override
  Widget build(BuildContext context) => ListTile(
    title: Text('${e['title']}'),
    subtitle: Text([dayOf(e['start_datetime'], week: true, time: true), e['location']].where((x) => x != null && '$x'.isNotEmpty).join('\n')),
    trailing: const Icon(Icons.chevron_right),
    onTap: () => _open(context, StoryPage('/events/${e['slug']}', title: '${e['title']}')),
  );
}

class NewsTile extends StatelessWidget {
  const NewsTile(this.a, {super.key});
  final dynamic a;

  @override
  Widget build(BuildContext context) => ListTile(
    title: Text('${a['title']}'),
    subtitle: Text(plain(a['content']).replaceAll('\n', ' '), maxLines: 2, overflow: TextOverflow.ellipsis),
    trailing: const Icon(Icons.chevron_right),
    onTap: () => _open(context, StoryPage('/announcements/${a['slug']}', title: '${a['title']}')),
  );
}

class ListPage extends StatelessWidget {
  const ListPage.events({super.key}) : events = true;
  const ListPage.news({super.key}) : events = false;
  final bool events;

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: Text(events ? 'Events' : 'Announcements')),
    body: Load(events ? '/events' : '/announcements', (context, d) {
      final all = d['results'] as List;
      if (all.isEmpty) return Center(child: Text(events ? 'No events yet.' : 'No announcements yet.', style: context.type.bodyLarge));
      if (!events) return ListView.separated(itemCount: all.length, separatorBuilder: (_, _) => const Divider(indent: 20), itemBuilder: (_, i) => NewsTile(all[i]));
      final ahead = [
            for (final e in all)
              if (e['status'] == 'upcoming' || e['status'] == 'ongoing') e,
          ],
          past = [
            for (final e in all)
              if (!ahead.contains(e)) e,
          ];
      return ListView(
        padding: const EdgeInsets.only(bottom: 24),
        children: [if (ahead.isNotEmpty) const Heading('Coming up'), for (final e in ahead) EventTile(e), if (past.isNotEmpty) const Heading('Past events'), for (final e in past) EventTile(e)],
      );
    }),
  );
}

class StoryPage extends StatelessWidget {
  const StoryPage(this.path, {super.key, required this.title});
  final String path, title;

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(),
    body: Load(path, (context, d) {
      final when = dayOf(d['start_datetime'], week: true, time: true), where = '${d['location'] ?? ''}';
      return ListView(
        padding: const EdgeInsets.fromLTRB(20, 4, 20, 40),
        children: [
          Text('${d['title'] ?? title}', style: context.type.headlineMedium),
          const SizedBox(height: 14),
          if (when != null) Text(when, style: context.type.titleMedium),
          if (where.isNotEmpty) Text(where, style: context.type.bodyMedium),
          if ('${d['image'] ?? ''}'.isNotEmpty) Padding(padding: const EdgeInsets.only(top: 18), child: Photo(d['image'])),
          const SizedBox(height: 18),
          SelectableText(plain(d['content'] ?? d['description']), style: context.type.bodyLarge),
        ],
      );
    }),
  );
}
