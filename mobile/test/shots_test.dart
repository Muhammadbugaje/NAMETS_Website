// Pictures of the screens, for looking at: SHOTS=folder flutter test test/shots_test.dart
import 'dart:io';
import 'dart:ui' as ui;

import 'package:flutter/material.dart';
import 'package:flutter/rendering.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:namets/core/store.dart';
import 'package:namets/screens/campus.dart';
import 'package:namets/screens/home.dart';
import 'package:namets/screens/learn.dart';
import 'package:namets/screens/links.dart';
import 'package:namets/screens/me.dart';
import 'package:namets/screens/prophets.dart';
import 'package:namets/screens/tajweed_lesson.dart';

import 'stage.dart';

final _to = Platform.environment['SHOTS'] ?? '', _only = Platform.environment['ONLY'] ?? '';

void main() {
  if (_to.isEmpty) {
    test('no folder was asked for', () {});
    return;
  }
  stage();
  Widget at(String a) => screenFor(a)!;
  final all = <String, (Widget Function(), double)>{
    'home': (() => Home(onTab: (_) {}, now: DateTime.utc(2027, 1, 1, 15)), 0),
    'home2': (() => Home(onTab: (_) {}, now: DateTime.utc(2027, 1, 1, 15)), 760),
    'quran': (() => at('/islam/quran'), 0),
    'reader': (() => at('/islam/quran/18'), 0),
    'reader2': (() => at('/islam/quran/1'), 300),
    'learn': (() => const LearnHome(), 0),
    'learn2': (() => const LearnHome(), 800),
    'study': (() => at('/islam/studyhub'), 0),
    'study2': (() => at('/islam/studyhub'), 420),
    'level': (() => at('/islam/studyhub/4'), 300),
    'unit': (() => at('/islam/lesson/study-level-1/m01-what-is-islam'), 300),
    'tajweed': (() => at('/islam/tajweed'), 0),
    'tajweed2': (() => at('/islam/tajweed'), 620),
    'letters': (() => at('/islam/letters'), 0),
    'lesson': (() => const LessonPage('alif-family/1'), 0),
    'throat': (() => const LessonPage('throat/1'), 0),
    'duas': (() => at('/islam/duas'), 0),
    'hadith': (() => at('/islam/hadith'), 0),
    'prophets': (() => at('/islam/prophets'), 0),
    'prophet': (() => at('/islam/prophets/yusuf'), 0),
    'story': (() => const StoryPage('yusuf', chapter: 0), 0),
    'sirah': (() => at('/islam/sirah'), 200),
    'miracles': (() => at('/islam/miracles'), 0),
    'memorize': (() => at('/islam/memorize/112'), 0),
    'campus': (() => const CampusPage(), 0),
    'mosque': (() => at('/mosque'), 0),
    'prayer': (() => at('/prayer-times'), 0),
    'events': (() => at('/events'), 0),
    'event': (() => at('/events/ai-study-jam-2027'), 0),
    'executives': (() => at('/executives'), 0),
    'courses': (() => at('/courses'), 0),
    'course': (() => at('/courses/math-103'), 0),
    'timetable': (() => at('/timetables'), 0),
    'cbt': (() => at('/cbt'), 0),
    'gallery': (() => at('/gallery'), 0),
    'business': (() => at('/business'), 0),
    'donate': (() => at('/donations'), 0),
    'results': (() => at('/competition-results'), 0),
    'me': (() => const MePage(), 0),
    'login': (() => at('/login'), 0),
    'about': (() => at('/about'), 0),
    'search': (() => at('/search'), 0),
  };
  for (final mode in Brightness.values) {
    for (final e in all.entries) {
      final name = '${mode.name}-${e.key}';
      if (_only.isNotEmpty && !RegExp(_only).hasMatch(name)) continue;
      testWidgets(name, (t) async {
        store.put('tajweed', 'alif-family/1', 3);
        store.put('tajweed', 'alif-family/2', 2);
        await show(t, e.value.$1(), size: const Size(390, 844), dense: 1.5, mode: mode);
        if (e.value.$2 > 0) {
          t.state<ScrollableState>(find.byWidgetPredicate((w) => w is Scrollable && w.axisDirection == AxisDirection.down).first).position.jumpTo(e.value.$2);
          await settle(t);
        }
        // Pictures are decoded for real, which takes a moment.
        for (var i = 0; i < 3; i++) {
          await t.runAsync(() => Future.wait([for (final x in find.byType(Image).evaluate()) precacheImage((x.widget as Image).image, x, onError: (_, _) {})]));
          await settle(t, 3);
        }
        final box = t.renderObject<RenderRepaintBoundary>(find.byType(RepaintBoundary).first);
        await t.runAsync(() async {
          final img = await box.toImage(pixelRatio: 1.5), px = await img.toByteData(format: ui.ImageByteFormat.png);
          File('$_to/$name.png').writeAsBytesSync(px!.buffer.asUint8List());
        });
        await leave(t);
      });
    }
  }
}
