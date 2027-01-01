import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:namets/screens/links.dart';
import 'package:namets/screens/campus.dart';
import 'package:namets/screens/home.dart';
import 'package:namets/screens/learn.dart';
import 'package:namets/screens/me.dart';
import 'package:namets/screens/tajweed_lesson.dart';
import 'package:namets/screens/study.dart';

import 'stage.dart';

/// Every address of the site that has a screen here.
const addresses = [
  '/islam/quran',
  '/islam/quran/1',
  '/islam/quran/2?ayah=255',
  '/islam/quran/114',
  '/islam/quran/history',
  '/islam/quran/science',
  '/islam/hadith',
  '/islam/prophets',
  '/islam/prophets/yusuf',
  '/islam/prophets/muhammad',
  '/islam/sirah',
  '/islam/miracles',
  '/islam/letters',
  '/islam/tajweed',
  '/islam/studyhub',
  '/islam/studyhub/6',
  '/islam/duas',
  '/islam/memorize',
  '/islam/memorize/112',
  '/islam/learn',
  '/islam/learn/foundations',
  '/islam/learn/study-level-2',
  '/islam/lesson/study-level-1/m01-what-is-islam',
  '/islam/fiqh',
  '/islam/sources',
  '/events',
  '/events/ai-study-jam-2027',
  '/announcements',
  '/announcements/namets-islamiyyah',
  '/articles',
  '/magazines',
  '/prayer-times',
  '/mosque',
  '/gallery',
  '/questions',
  '/patrons',
  '/executives',
  '/developers',
  '/about',
  '/contact',
  '/lostfound',
  '/awards',
  '/competition-results',
  '/donations',
  '/business',
  '/resources',
  '/academics/library',
  '/timetables',
  '/courses',
  '/academics/courses/math-103',
  '/cbt',
  '/academics/exams',
  '/academics/islamiyya',
  '/apply',
  '/guide',
  '/terms',
  '/privacy',
  '/support',
  '/login',
  '/search',
];

void main() {
  stage();

  for (final a in addresses) {
    testWidgets('opens $a offline, on a small phone with large letters', (t) async {
      final w = screenFor('/app$a');
      expect(w, isNotNull);
      await show(t, w!, text: 1.3);
      expect(find.byType(CircularProgressIndicator), findsNothing, reason: 'still waiting');
      expect(find.textContaining('There is no connection'), findsNothing, reason: 'not in the pack');
      expect(find.byType(Text).evaluate().length + find.byType(RichText).evaluate().length, greaterThan(3));
      // All the way down, so that every part of the page is laid out.
      final list = find.byWidgetPredicate((w) => w is Scrollable && w.axisDirection == AxisDirection.down);
      for (var i = 0; i < 7 && list.evaluate().isNotEmpty; i++) {
        final at = t.state<ScrollableState>(list.first).position;
        at.jumpTo(at.maxScrollExtent * (i + 1) / 7);
        await settle(t, 3);
      }
      await leave(t);
    });
  }

  for (final (name, w) in <(String, Widget)>[
    ('Home', Home(onTab: (_) {})),
    ('Learn', const LearnHome()),
    ('Campus', const CampusPage()),
    ('Me', const MePage()),
    ('Settings', const SettingsPage()),
    ('a lesson', const LessonPage('alif-family/1')),
    ('a level', const LevelPage(4)),
  ]) {
    testWidgets('$name fits a small phone with large letters', (t) async {
      await show(t, w, text: 1.3);
      final list = find.byWidgetPredicate((w) => w is Scrollable && w.axisDirection == AxisDirection.down);
      for (var i = 0; i < 6 && list.evaluate().isNotEmpty; i++) {
        final at = t.state<ScrollableState>(list.first).position;
        at.jumpTo(at.maxScrollExtent * (i + 1) / 6);
        await settle(t, 3);
      }
      await leave(t);
    });
  }

  test('only pages the app does not have go to the site', () {
    expect(screenFor('/dashboard/memos/'), isNull);
    expect(screenFor('/app/tutor/cbt'), isNull);
  });
}
