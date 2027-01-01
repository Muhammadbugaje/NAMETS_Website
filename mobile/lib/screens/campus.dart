import 'package:flutter/material.dart';

import '../ui/kit.dart';
import '../ui/theme.dart';
import 'links.dart';

/// Everything on campus: classes, people, the mosque and the shop.
class CampusPage extends StatelessWidget {
  const CampusPage({super.key});
  @override
  Widget build(BuildContext context) {
    Line go(String t, String n, IconData i, Color c, String to) => Line(t, note: n, icon: i, tint: c, onTap: () => openLink(context, to));
    return Leaf(
      title: '',
      path: '/mosque',
      cover: (context, d) =>
          Cover(title: 'Campus', note: 'Classes, people and the mosque at ABU Zaria', src: d is Map ? '${d['cover_url'] ?? ''}' : '', tint: Pigment.verdigris, tall: 300, leading: const SizedBox.shrink()),
      build: (context, _) => [
        const Heading('Study', top: 20),
        Group([
          go('Courses and tutorials', 'Register, and get the materials', Icons.school_outlined, Pigment.lapis, '/courses'),
          go('Timetable', 'This week, by level', Icons.calendar_month_outlined, Pigment.verdigris, '/timetables'),
          go('CBT practice', 'Timed questions like the real exam', Icons.timer_outlined, Pigment.vermilion, '/cbt'),
          go('Exams and results', 'Find your marks', Icons.fact_check_outlined, Pigment.umber, '/academics/exams'),
          go('Library', 'Books', Icons.local_library_outlined, Pigment.plum, '/library'),
          go('Resources', 'Notes and past questions', Icons.folder_open_rounded, Pigment.emerald, '/resources'),
          go('Islamiyya', 'Weekend classes at the mosque', Icons.menu_book_outlined, Pigment.emerald, '/academics/islamiyya'),
        ]),
        const Heading('What is on'),
        Group([
          go('Events', 'Coming up and past', Icons.event_outlined, Pigment.emerald, '/events'),
          go('Announcements', 'From the executives', Icons.campaign_outlined, Pigment.lapis, '/announcements'),
          go('Magazines', 'Read the whole issue here', Icons.auto_stories_outlined, Pigment.plum, '/magazines'),
          go('Articles', 'Written by members', Icons.article_outlined, Pigment.umber, '/articles'),
          go('Gallery', 'Pictures from NAMETS days', Icons.photo_library_outlined, Pigment.vermilion, '/gallery'),
          go('Competition results', 'Who won, and with how many points', Icons.emoji_events_outlined, Pigment.umber, '/competition-results'),
          go('Certificates and awards', 'Members thanked in public', Icons.workspace_premium_outlined, Pigment.umber, '/awards'),
        ]),
        const Heading('The mosque and the people'),
        Group([
          go('The mosque', 'Photos, rules and who to ask', Icons.mosque_outlined, Pigment.emerald, '/mosque'),
          go('Prayer times', 'Adhan and iqama', Icons.schedule_rounded, Pigment.lapis, '/prayer-times'),
          go('Executives', 'Who serves this session', Icons.groups_outlined, Pigment.verdigris, '/executives'),
          go('Patrons', 'Who stands behind us', Icons.handshake_outlined, Pigment.umber, '/patrons'),
          go('Questions', 'Ask, and read the answers', Icons.help_outline_rounded, Pigment.plum, '/questions'),
          go('Join the work', 'Teach, or become a member', Icons.group_add_outlined, Pigment.vermilion, '/apply'),
        ]),
        const Heading('Giving and getting'),
        Group([
          go('Donate', 'Sadaqah for the mosque', Icons.volunteer_activism_outlined, Pigment.emerald, '/donations'),
          go('Shop and bookings', 'Lab coats, trips and forms', Icons.storefront_outlined, Pigment.vermilion, '/business'),
          go('Lost and found', 'Something missing?', Icons.search_rounded, Pigment.lapis, '/lostfound'),
        ]),
        const Heading('NAMETS'),
        Group([
          go('About', 'History, mission and constitution', Icons.info_outline_rounded, Pigment.green, '/about'),
          go('Contact', 'Phone, email and social pages', Icons.call_outlined, Pigment.verdigris, '/contact'),
          go('Who built this', 'Developers and contributors', Icons.code_rounded, Pigment.lapis, '/developers'),
        ]),
      ],
    );
  }
}
