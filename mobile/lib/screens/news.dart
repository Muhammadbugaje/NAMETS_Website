import 'package:flutter/material.dart';
import 'package:share_plus/share_plus.dart';

import '../core/api.dart';
import '../core/data.dart';
import '../core/prayer.dart';
import '../core/session.dart';
import '../ui/kit.dart';
import '../ui/theme.dart';
import 'me.dart';
import 'pdf.dart';

/// The opening words of a longer piece.
String brief(Object? html, [int most = 90]) {
  final t = plain('${html ?? ''}').replaceAll(RegExp(r'\s+'), ' ');
  return t.length <= most ? t : '${t.substring(0, t.lastIndexOf(' ', most).clamp(20, most))}…';
}

bool isOver(Map e) => DateTime.tryParse('${e['end_datetime'] ?? e['start_datetime']}')?.isBefore(DateTime.now()) ?? false;

class EventCard extends StatelessWidget {
  const EventCard(this.e, {super.key});
  final Map e;
  @override
  Widget build(BuildContext context) => Panel(
    padding: EdgeInsets.zero,
    onTap: () => context.open(EventPage(e.s('slug'))),
    child: Column(
      crossAxisAlignment: CrossAxisAlignment.stretch,
      children: [
        Expanded(child: Pic(e.s('image'), wide: 800, empty: Pic(art('study-hub/path-hero')))),
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                dayOf(e['start_datetime'], week: true, time: true) ?? '',
                maxLines: 1,
                overflow: TextOverflow.ellipsis,
                style: context.type.labelMedium!.copyWith(color: context.ink.secondary),
              ),
              Text(e.s('title'), maxLines: 2, overflow: TextOverflow.ellipsis, style: context.type.titleMedium),
            ],
          ),
        ),
      ],
    ),
  );
}

class NewsRow extends StatelessWidget {
  const NewsRow(this.a, {super.key});
  final Map a;
  @override
  Widget build(BuildContext context) => Line(
    a.s('title'),
    note: brief(a['content']),
    lead: a.s('image').isEmpty
        ? null
        : ClipRRect(
            borderRadius: BorderRadius.circular(12),
            child: SizedBox.square(dimension: 52, child: Pic(a.s('image'), wide: 200)),
          ),
    icon: Icons.campaign_outlined,
    tint: Pigment.emerald,
    onTap: () => context.open(NewsPage(a.s('slug'))),
  );
}

class EventsPage extends StatelessWidget {
  const EventsPage({super.key});
  @override
  Widget build(BuildContext context) => Leaf(
    title: 'Events',
    note: 'What is coming up, and what has been',
    src: art('study-hub/path-hero'),
    tint: Pigment.emerald,
    path: '/events',
    build: (context, d) {
      final all = rows(d), ahead = all.where((e) => !isOver(e)).toList()..sort((a, b) => a.s('start_datetime').compareTo(b.s('start_datetime'))), past = all.where(isOver).toList();
      return [
        if (all.isEmpty) const Empty('No events yet.', icon: Icons.event_outlined),
        const SizedBox(height: 14),
        for (final e in ahead)
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 14),
            child: SizedBox(height: 270, child: EventCard(e)),
          ),
        if (past.isNotEmpty) ...[
          const Heading('Past events'),
          Group([for (final e in past) Line(e.s('title'), note: dayOf(e['start_datetime']), icon: Icons.event_available_outlined, tint: Pigment.umber, onTap: () => context.open(EventPage(e.s('slug'))))]),
        ],
      ];
    },
  );
}

class EventPage extends StatelessWidget {
  const EventPage(this.slug, {super.key});
  final String slug;
  @override
  Widget build(BuildContext context) => Leaf(
    title: '',
    path: '/events/$slug',
    tint: Pigment.emerald,
    cover: (context, d) => Cover(title: d is Map ? d.s('title') : 'Event', src: d is Map ? d.s('image') : '', tint: Pigment.emerald, tall: 340),
    build: (context, d) {
      d as Map;
      return [
        const SizedBox(height: 14),
        Group([
          Line(
            dayOf(d['start_datetime'], week: true, time: true) ?? 'Date to be announced',
            note: d['end_datetime'] == null ? null : 'Ends ${dayOf(d['end_datetime'], time: true)}',
            icon: Icons.schedule_rounded,
            tint: Pigment.emerald,
          ),
          if (d.s('location').isNotEmpty) Line(d.s('location'), icon: Icons.place_outlined, tint: Pigment.vermilion),
        ]),
        Say(plain(d['description']), pad: const EdgeInsets.fromLTRB(20, 20, 20, 20)),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (!isOver(d))
                Doing(session.on ? 'Keep it on my dashboard' : 'Sign in to keep it', icon: Icons.push_pin_outlined, () async {
                  if (!session.on) return context.open(const SignIn());
                  final r = await api.post('/dashboard/pin/${d['id']}') as Map;
                  if (context.mounted) context.say(r.b('pinned') ? 'Kept on your dashboard' : 'Taken off your dashboard');
                }),
              const SizedBox(height: 10),
              OutlinedButton.icon(
                onPressed: () => Share.share('${d['title']}\n${dayOf(d['start_datetime'], week: true, time: true) ?? ''}\n${d['location']}\n$site/app/events/$slug'),
                icon: const Icon(Icons.ios_share_rounded),
                label: const Text('Share'),
              ),
            ],
          ),
        ),
      ];
    },
  );
}

class AnnouncementsPage extends StatelessWidget {
  const AnnouncementsPage({super.key});
  @override
  Widget build(BuildContext context) => Leaf(
    title: 'From the executives',
    tint: Pigment.lapis,
    src: art('study-hub/tree-mosque'),
    path: '/announcements',
    build: (context, d) => [
      const SizedBox(height: 14),
      if (rows(d).isEmpty) const Empty('No announcements yet.', icon: Icons.campaign_outlined) else Group([for (final a in rows(d)) NewsRow(a)]),
      const Heading('Get these by email'),
      Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16),
        child: OutlinedButton(onPressed: () => context.open(const SubscribePage()), child: const Text('Choose what you get')),
      ),
    ],
  );
}

class NewsPage extends StatelessWidget {
  const NewsPage(this.slug, {super.key});
  final String slug;
  @override
  Widget build(BuildContext context) => _Article('/announcements/$slug');
}

class ArticlePage extends StatelessWidget {
  const ArticlePage(this.slug, {super.key});
  final String slug;
  @override
  Widget build(BuildContext context) => _Article('/articles/$slug');
}

class _Article extends StatelessWidget {
  const _Article(this.path);
  final String path;
  @override
  Widget build(BuildContext context) => Leaf(
    title: '',
    path: path,
    tint: Pigment.lapis,
    cover: (context, d) => Cover(title: d is Map ? d.s('title') : 'News', src: d is Map ? (d.s('image').isEmpty ? d.s('cover_image') : d.s('image')) : '', tint: Pigment.lapis, tall: 320),
    build: (context, d) {
      d as Map;
      final when = dayOf(d['publish_at'] ?? d['published_at'] ?? d['published_date']);
      return [
        if (when != null)
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 16, 20, 4),
            child: Text(d.s('author').isEmpty ? when : '$when, by ${d['author']}', style: context.type.bodySmall),
          ),
        Say(plain(d['content'] ?? d['body']), pad: const EdgeInsets.fromLTRB(20, 8, 20, 20)),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: OutlinedButton.icon(onPressed: () => Share.share('${d['title']}\n$site/app$path'), icon: const Icon(Icons.ios_share_rounded), label: const Text('Share')),
        ),
      ];
    },
  );
}

class ArticlesPage extends StatelessWidget {
  const ArticlesPage({super.key});
  @override
  Widget build(BuildContext context) => Leaf(
    title: 'Articles',
    tint: Pigment.plum,
    path: '/articles',
    build: (context, d) => [
      const SizedBox(height: 14),
      if (rows(d).isEmpty)
        const Empty('No articles have been published yet.', icon: Icons.article_outlined)
      else
        Group([
          for (final a in rows(d))
            Line(
              a.s('title'),
              note: a.s('excerpt').isEmpty ? plain(a['content']).replaceAll(RegExp(r'\s+'), ' ') : a.s('excerpt'),
              icon: Icons.article_outlined,
              tint: Pigment.plum,
              onTap: () => context.open(ArticlePage(a.s('slug'))),
            ),
        ]),
    ],
  );
}

class MagazinesPage extends StatelessWidget {
  const MagazinesPage({super.key});
  @override
  Widget build(BuildContext context) => Leaf(
    title: 'Magazines',
    note: 'The association’s own magazine, to read here',
    tint: Pigment.plum,
    path: '/magazines',
    build: (context, d) => [
      const SizedBox(height: 14),
      if (rows(d).isEmpty) const Empty('No magazines yet.', icon: Icons.menu_book_outlined),
      for (final m in rows(d))
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 0, 16, 14),
          child: Panel(
            onTap: m.s('pdf').isEmpty ? null : () => context.open(PdfPage(m.s('title'), m.s('pdf'))),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                ClipRRect(
                  borderRadius: BorderRadius.circular(10),
                  child: SizedBox(width: 96, height: 132, child: Pic(m.s('cover_image'), wide: 400)),
                ),
                const SizedBox(width: 16),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(m.s('title'), style: context.type.titleLarge),
                      Text(dayOf(m['published_date']) ?? '', style: context.type.bodySmall),
                      const SizedBox(height: 6),
                      Text(plain(m['description']), maxLines: 4, overflow: TextOverflow.ellipsis, style: context.type.bodyMedium),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
    ],
  );
}
