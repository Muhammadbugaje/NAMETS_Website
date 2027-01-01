import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import '../core/api.dart';
import '../ui/theme.dart';
import 'academics.dart';
import 'business.dart';
import 'cbt.dart';
import 'duas.dart';
import 'hadith.dart';
import 'letters.dart';
import 'me.dart';
import 'memorize.dart';
import 'news.dart';
import 'people.dart';
import 'prophets.dart';
import 'quran.dart';
import 'reading.dart';
import 'search.dart';
import 'study.dart';
import 'tajweed.dart';
import 'web.dart';

/// The screen for an address of the site, or null when only the site has it.
Widget? screenFor(String address) {
  final u = Uri.tryParse(address);
  if (u == null) return null;
  final p = [
    for (final s in u.pathSegments)
      if (s.isNotEmpty && s != 'app' && s != 'community' && s != 'communications') s,
  ];
  String at(int i) => i < p.length ? p[i] : '';
  final id = int.tryParse(at(p.length - 1)), n = int.tryParse(at(2)), surah = n != null && n >= 1 && n <= 114 ? n : null;
  return switch (at(0)) {
    'islam' => switch (at(1)) {
      'quran' => switch (at(2)) {
        'history' => const QuranStory(),
        'science' => const SciencePage(),
        _ => surah != null ? Reader(surah, from: int.tryParse(u.queryParameters['ayah'] ?? '') ?? 1) : const QuranHome(),
      },
      'hadith' => const HadithHome(),
      'prophets' => at(2).isEmpty ? const ProphetsPage() : (u.queryParameters['chapter'] != null ? StoryPage(at(2), id: u.queryParameters['chapter']!) : ProphetPage(at(2))),
      'sirah' => const SirahPage(),
      'miracles' => const MiraclesPage(),
      'letters' => const LettersPage(),
      'tajweed' => const TajweedHome(),
      'leaderboard' => const BoardPage(),
      'studyhub' => id != null && id >= 1 && id <= 6 ? LevelPage(id) : const StudyHome(),
      'duas' => const DuasPage(),
      'memorize' => surah != null ? Practise(surah) : const MemorizePage(),
      'learn' =>
        at(2).isEmpty
            ? const PathsPage()
            : at(2).startsWith('study-level-')
            ? LevelPage(int.tryParse(at(2).substring(12)) ?? 1)
            : PathPage(at(2), 'Learning path'),
      'lesson' when p.length > 3 => UnitPage(at(2), at(3)),
      'sources' => const SourcesPage(),
      '' => const StudyHome(),
      _ => ModulePage(at(1), 'Lessons'),
    },
    'events' => at(1).isEmpty ? const EventsPage() : EventPage(at(1)),
    'announcements' => at(1).isEmpty ? const AnnouncementsPage() : NewsPage(at(1)),
    'articles' => at(1).isEmpty ? const ArticlesPage() : ArticlePage(at(1)),
    'magazines' => const MagazinesPage(),
    'prayer-times' => const PrayerPage(),
    'mosque' => const MosquePage(),
    'gallery' => const GalleryPage(),
    'questions' || 'ask' => const QuestionsPage(),
    'patrons' => const PatronsPage(),
    'executives' => const ExecutivesPage(),
    'developers' || 'contributors' => const TeamPage(),
    'about' => const AboutPage(),
    'contact' => const ContactPage(),
    'lostfound' || 'lost-found' => const LostPage(),
    'awards' => const AwardsPage(),
    'competition-results' => const ResultsPage(),
    'donations' => const DonationsPage(),
    'business' => const BusinessPage(),
    'resources' => const ResourcesPage(),
    'library' => const LibraryPage(),
    'timetables' => const TimetablePage(),
    'courses' => at(1).isEmpty ? const CoursesPage() : CoursePage(at(1)),
    'cbt' => const CbtPage(),
    'academics' => switch (at(1)) {
      'courses' when at(2).isNotEmpty => CoursePage(at(2)),
      'cbt' => const CbtPage(),
      'library' => const LibraryPage(),
      'exams' => const ExamsPage(),
      'islamiyya' => const IslamiyyaPage(),
      'timetable' || 'timetables' || 'tutorials' => const TimetablePage(),
      _ => const CoursesPage(),
    },
    'apply' => const ApplyPage(),
    'guide' => const GuidePage(),
    'tutorials' || 'tutorial-videos' => const VideosPage(),
    'terms' => const LegalPage('terms', 'Terms of use'),
    'privacy' => const LegalPage('privacy', 'Privacy'),
    'support' => const SupportPage(),
    'login' || 'signup' => const SignIn(),
    'notifications' => const NotificationsPage(),
    'profile' => const ProfilePage(),
    'dashboard' => switch (at(1)) {
      '' => const DashboardPage(),
      'notifications' => const NotificationsPage(),
      'messages' => const MessagesPage(),
      'tasks' => const TasksPage(),
      _ => null,
    },
    'messages' => const MessagesPage(),
    'tasks' => const TasksPage(),
    'search' => const SearchPage(),
    _ => null,
  };
}

/// Opens a link in the app's own screen when it has one.
Future<void> openLink(BuildContext context, String address, [String title = 'NAMETS']) async {
  final own = address.startsWith('/') || address.startsWith(site) || address.startsWith('https://namets-website.onrender.com');
  if (own) {
    final s = screenFor(address);
    if (s != null) return context.open(s);
    return openOnSite(context, title, address.replaceFirst('https://namets-website.onrender.com', ''));
  }
  final u = Uri.tryParse(address);
  if (u == null || !const {'http', 'https', 'mailto', 'tel'}.contains(u.scheme)) return;
  final ok = await launchUrl(u, mode: LaunchMode.externalApplication);
  if (!ok && context.mounted) context.say('Nothing on this phone can open that link.');
}
