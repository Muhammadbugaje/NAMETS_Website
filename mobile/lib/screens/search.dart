import 'dart:async';

import 'package:flutter/material.dart';

import '../core/api.dart';
import '../core/data.dart';
import '../core/session.dart';
import '../ui/kit.dart';
import '../ui/theme.dart';
import 'links.dart';
import 'quran.dart';
import 'study.dart';

/// Every screen people look for by name.
const _places = [
  ('Qur’an', '/islam/quran', 'read recite surah'),
  ('Hadith', '/islam/hadith', 'bukhari muslim sunnah'),
  ('Duas', '/islam/duas', 'supplication adhkar'),
  ('Tajweed course', '/islam/tajweed', 'recitation learn'),
  ('Arabic letters', '/islam/letters', 'alphabet makhraj'),
  ('This week’s table', '/islam/leaderboard', 'leaderboard xp'),
  ('Memorise the Qur’an', '/islam/memorize', 'hifz'),
  ('Study Hub', '/islam/studyhub', 'levels lessons'),
  ('Prophets', '/islam/prophets', 'stories 3d'),
  ('Life of the Prophet ﷺ', '/islam/sirah', 'sirah seerah history'),
  ('Signs and miracles', '/islam/miracles', ''),
  ('Prayer times', '/prayer-times', 'salah adhan fajr'),
  ('The mosque', '/mosque', 'masjid imam'),
  ('CBT practice', '/cbt', 'test exam questions'),
  ('Courses', '/courses', 'tutorials academics'),
  ('Timetable', '/timetables', 'class lecture'),
  ('Exam results', '/academics/exams', 'marks grade'),
  ('Library', '/library', 'books'),
  ('Resources', '/resources', 'notes past questions'),
  ('Islamiyya', '/academics/islamiyya', 'register'),
  ('Events', '/events', ''),
  ('Announcements', '/announcements', 'news'),
  ('Magazines', '/magazines', ''),
  ('Articles', '/articles', ''),
  ('Gallery', '/gallery', 'photos pictures'),
  ('Executives', '/executives', 'exco leaders wakeel'),
  ('Patrons', '/patrons', ''),
  ('Developers and contributors', '/developers', 'team'),
  ('About NAMETS', '/about', 'history mission constitution'),
  ('Contact', '/contact', 'phone email'),
  ('Ask a question', '/ask', 'help'),
  ('Lost and found', '/lostfound', 'missing'),
  ('Certificates and awards', '/awards', ''),
  ('Competition results', '/competition-results', 'quiz'),
  ('Donate', '/donations', 'sadaqah account'),
  ('Shop and bookings', '/business', 'buy order'),
  ('Apply', '/apply', 'tutor member join'),
  ('Guide', '/guide', 'how to help'),
  ('Support', '/support', 'problem password'),
  ('My profile', '/profile', 'matric department'),
  ('My dashboard', '/dashboard', ''),
];

class SearchPage extends StatefulWidget {
  const SearchPage({super.key});
  @override
  State<SearchPage> createState() => _SearchPageState();
}

class _SearchPageState extends State<SearchPage> {
  String _q = '';
  List<Map> _surahs = const [], _lessons = const [], _groups = const [];
  Timer? _soon;

  @override
  void initState() {
    super.initState();
    Pack.find('api/islam_quran_surahs').then((d) => mounted ? setState(() => _surahs = rows(d)) : null);
    Pack.find('lessons').then((d) => mounted ? setState(() => _lessons = rows(d)) : null);
  }

  @override
  void dispose() {
    _soon?.cancel();
    super.dispose();
  }

  void _find(String q) {
    setState(() => _q = q.trim());
    _soon?.cancel();
    if (!session.on || _q.length < 2) return setState(() => _groups = const []);
    _soon = Timer(const Duration(milliseconds: 500), () async {
      try {
        final d = await api.fresh('/search?q=${Uri.encodeQueryComponent(_q)}', mine: true) as Map;
        if (mounted) setState(() => _groups = d.l('groups').cast<Map>().where((g) => g['key'] != 'pages').toList());
      } catch (_) {
        // What is inside the app is still searched.
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    final q = _q.toLowerCase(), hit = RegExp('(^|[^a-z0-9ء-ي])${RegExp.escape(bare(q))}');
    bool on(String s) => hit.hasMatch(bare(s.toLowerCase()));
    final places = q.isEmpty ? _places.take(12).toList() : _places.where((p) => on('${p.$1} ${p.$3}')).toList();
    final surahs = q.length < 2 ? const <Map>[] : _surahs.where((s) => on('${s['name_translit']} ${s['name_en']} ${s['name_ar']}'.replaceAll('-', ' '))).take(6).toList();
    final lessons = q.length < 3 ? const <Map>[] : _lessons.where((l) => on(l.s('t'))).take(8).toList();
    return Scaffold(
      appBar: AppBar(title: const Text('Search')),
      body: ListView(
        padding: const EdgeInsets.only(bottom: 40),
        children: [
          Find('A page, a surah, a lesson', _find, auto: true),
          if (places.isNotEmpty) ...[Heading(q.isEmpty ? 'Often opened' : 'Pages', top: 8), for (final p in places) Line(p.$1, onTap: () => openLink(context, p.$2))],
          if (surahs.isNotEmpty) ...[const Heading('Surahs'), for (final s in surahs) Line(s.s('name_translit'), note: s.s('name_en'), onTap: () => context.open(Reader(s.i('number'))))],
          if (lessons.isNotEmpty) ...[const Heading('Lessons'), for (final l in lessons) Line(l.s('t'), note: l.s('s'), onTap: () => context.open(UnitPage(l.s('m'), l.s('u'))))],
          for (final g in _groups) ...[Heading(g.s('label')), for (final x in g.l('items').cast<Map>()) Line(x.s('title'), note: x.s('subtitle'), onTap: () => openLink(context, x.s('url'), x.s('title')))],
          if (q.length > 1 && places.isEmpty && surahs.isEmpty && lessons.isEmpty && _groups.isEmpty)
            const Empty('Nothing has that name. Verses, hadith and duas have their own search on their pages.', icon: Icons.search_off_rounded),
        ],
      ),
    );
  }
}
