import 'package:flutter/material.dart';

import '../core/data.dart';
import '../ui/kit.dart';
import '../ui/theme.dart';
import 'duas.dart';
import 'hadith.dart';
import 'letters.dart';
import 'links.dart';
import 'memorize.dart';
import 'prophets.dart';
import 'reading.dart';
import 'study.dart';
import 'tajweed.dart';

/// The learning rooms, each behind its own arch.
class LearnHome extends StatelessWidget {
  const LearnHome({super.key});

  @override
  Widget build(BuildContext context) => Leaf(
    title: 'Learn your deen',
    note: 'Start with a letter, or finish with a certificate. It is all free.',
    src: art('study-hub/path-hero'),
    tint: Pigment.green,
    path: '/islam/stats',
    build: (context, d) {
      d as Map;
      return [
        const SizedBox(height: 16),
        Tiles(ratio: .66, [
          ArchDoor('Study Hub', 'Six levels from the basics to history, each with an exam', art('study-hub/level-1-foundations'), Pigment.emerald, () => context.open(const StudyHome())),
          ArchDoor('Tajweed course', '289 short lessons you hear, tap and trace', art('study-hub/level-4-quran'), Pigment.lapis, () => context.open(const TajweedHome())),
          ArchDoor('Stories of the prophets', 'Twenty-five prophets, to read, hear or walk through in 3D', poster('ibrahim-house'), Pigment.umber, () => context.open(const ProphetsPage())),
          ArchDoor('Arabic letters', 'The sound, the shape and the place of each letter', art('study-hub/ornament-arch'), Pigment.vermilion, () => context.open(const LettersPage())),
          ArchDoor('Hadith', '${_n(d.i('hadith'))} hadith in ${d.i('collections')} collections, searchable offline', art('study-hub/lib-hadith'), Pigment.umber, () => context.open(const HadithHome())),
          ArchDoor('Duas', '${d.i('duas')} supplications for every part of the day', art('photos/sunrise'), Pigment.plum, () => context.open(const DuasPage())),
          ArchDoor('Life of the Prophet ﷺ', 'The sirah, the caliphs and what came after', art('study-hub/lib-sirah'), Pigment.verdigris, () => context.open(const SirahPage())),
          ArchDoor('Signs and miracles', 'The Book, what was foretold, and creation', art('photos/night'), Pigment.plum, () => context.open(const MiraclesPage())),
        ]),
        const Heading('More ways to learn'),
        Group([
          Line('Memorise the Qur’an', note: 'A plan with a few ayahs each day', icon: Icons.psychology_outlined, tint: Pigment.plum, onTap: () => context.open(const MemorizePage())),
          Line('Learning paths', note: 'Courses made of several subjects', icon: Icons.route_outlined, tint: Pigment.emerald, onTap: () => context.open(const PathsPage())),
          Line('Lessons by subject', note: 'Fiqh, tauheed, sirah and more', icon: Icons.library_books_outlined, tint: Pigment.verdigris, onTap: () => context.open(const ModulesPage())),
          Line('Signs in creation', note: 'Verses about the heavens and the earth', icon: Icons.public_rounded, tint: Pigment.lapis, onTap: () => context.open(const SciencePage())),
          Line('How the Qur’an came to us', note: 'Revealed, memorised, written, kept', icon: Icons.history_edu_rounded, tint: Pigment.umber, onTap: () => context.open(const QuranStory())),
          Line('Video lessons', note: 'Guides and talks', icon: Icons.play_circle_outline_rounded, tint: Pigment.vermilion, onTap: () => openLink(context, '/tutorials/videos')),
          Line('Sources and credits', note: 'Where every text and voice comes from', icon: Icons.verified_outlined, tint: Pigment.emerald, onTap: () => context.open(const SourcesPage())),
        ]),
      ];
    },
  );

  static String _n(int v) => '$v'.replaceAllMapped(RegExp(r'(\d)(?=(\d{3})+$)'), (m) => '${m[1]},');
}
