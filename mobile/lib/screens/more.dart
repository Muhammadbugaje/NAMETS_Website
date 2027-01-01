import 'package:flutter/material.dart';

import '../api.dart';
import '../store.dart';
import '../theme.dart';
import '../widgets.dart';
import 'news.dart';
import 'quran.dart';

class MorePage extends StatelessWidget {
  const MorePage({super.key});

  @override
  Widget build(BuildContext context) {
    ListTile page(IconData i, String t, Widget p) => ListTile(
      leading: Icon(i),
      title: Text(t),
      trailing: const Icon(Icons.chevron_right),
      onTap: () => Navigator.push(context, MaterialPageRoute(builder: (_) => p)),
    );
    ListTile web(IconData i, String t, String s, String path) => ListTile(
      leading: Icon(i),
      title: Text(t),
      subtitle: Text(s),
      trailing: const Icon(Icons.open_in_new, size: 20, semanticLabel: 'Opens the website'),
      onTap: () => openSite(context, path),
    );
    return Scaffold(
      appBar: AppBar(title: const Text('More')),
      body: ListView(
        padding: const EdgeInsets.only(bottom: 32),
        children: [
          page(Icons.event_outlined, 'Events', const ListPage.events()),
          page(Icons.campaign_outlined, 'Announcements', const ListPage.news()),
          const Heading('On the website'),
          web(Icons.graphic_eq_rounded, 'Tajweed course', 'Lessons, leaderboard and certificate', '/islam/tajweed'),
          web(Icons.park_outlined, 'Stories of the prophets', 'Read, listen or walk through them in 3D', '/islam/prophets'),
          web(Icons.school_outlined, 'Study Hub', 'Islamic courses from beginner up', '/islam/studyhub'),
          web(Icons.quiz_outlined, 'Practice tests', 'CBT by course', '/academics/cbt'),
          web(Icons.folder_open_outlined, 'Past questions and notes', 'Shared by students', '/resources'),
          web(Icons.storefront_outlined, 'Student businesses', 'Services and products', '/business'),
          web(Icons.person_outline, 'My account', 'Sign in, profile and messages', '/dashboard'),
          const Heading('Settings'),
          ListenableBuilder(
            listenable: store,
            builder: (context, _) => Padding(
              padding: const EdgeInsets.fromLTRB(20, 0, 20, 8),
              child: SegmentedButton<ThemeMode>(
                showSelectedIcon: false,
                segments: const [
                  ButtonSegment(value: ThemeMode.system, label: Text('Phone')),
                  ButtonSegment(value: ThemeMode.light, label: Text('Light')),
                  ButtonSegment(value: ThemeMode.dark, label: Text('Dark')),
                ],
                selected: {store.theme},
                onSelectionChanged: (v) => store.theme = v.first,
              ),
            ),
          ),
          ListTile(leading: const Icon(Icons.text_fields), title: const Text('Qur’an text and reciter'), trailing: const Icon(Icons.chevron_right), onTap: () => showReading(context)),
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 24, 20, 0),
            child: Text('NAMETS, Ahmadu Bello University, Zaria. Your place, settings and marked letters stay on this phone.', style: context.type.bodySmall),
          ),
          if (Uri.parse(site).host.isNotEmpty)
            Padding(
              padding: const EdgeInsets.fromLTRB(8, 4, 20, 0),
              child: Align(
                alignment: Alignment.centerLeft,
                child: TextButton(onPressed: () => openSite(context, '/privacy'), child: const Text('Privacy')),
              ),
            ),
        ],
      ),
    );
  }
}
