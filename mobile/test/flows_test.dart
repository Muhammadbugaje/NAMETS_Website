import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:namets/core/audio.dart';
import 'package:namets/core/data.dart';
import 'package:namets/core/session.dart';
import 'package:namets/core/store.dart';
import 'package:namets/main.dart';
import 'package:namets/screens/cbt.dart';
import 'package:namets/screens/links.dart';
import 'package:namets/screens/me.dart';
import 'package:namets/screens/study.dart';
import 'package:namets/screens/tajweed_lesson.dart';
import 'package:namets/ui/kit.dart';

import 'stage.dart';

const phone = Size(390, 844);

Future<void> tap(WidgetTester t, Finder f) async {
  await t.ensureVisible(f.first);
  await t.pump();
  await t.tap(f.first);
  await settle(t, 6);
}

void main() {
  stage();

  testWidgets('the five tabs, and back to home', (t) async {
    await show(t, const NametsApp(), size: phone);
    for (final tab in ['Qur’an', 'Learn', 'Campus', 'Me', 'Home']) {
      await t.tap(find.descendant(of: find.byType(NavigationBar), matching: find.text(tab)));
      await settle(t, 8);
      expect(t.takeException(), isNull);
    }
    await leave(t);
  });

  testWidgets('a tajweed lesson from the first card to the last, offline', (t) async {
    final deck = ((await t.runAsync(() => Pack.json('tajweed/0'))) as Map)['alif-family/1'] as Map;
    await show(t, const LessonPage('alif-family/1'), size: phone);
    for (final e in deck.l('exercises').cast<Map>()) {
      if (e['k'] == 'pick') {
        t.widget<Exercise>(find.byType(Exercise)).set(e['a']);
        await t.pump();
        await tap(t, find.text('Check'));
        expect(find.text('Not quite'), findsNothing);
        await tap(t, find.text('Continue'));
      } else if (e['k'] == 'teach') {
        await tap(t, find.text('Continue'));
      } else {
        await tap(t, find.text('Skip this one'));
      }
      await settle(t, 4);
    }
    await settle(t);
    expect(find.text('A perfect lesson'), findsOneWidget);
    expect(store.tajweed['alif-family/1'], 3);
    expect(find.text('Next lesson'), findsOneWidget);
    await leave(t);
  });

  testWidgets('a wrong answer costs a heart and comes back', (t) async {
    final deck = ((await t.runAsync(() => Pack.json('tajweed/0'))) as Map)['alif-family/1'] as Map;
    await show(t, const LessonPage('alif-family/1'), size: phone);
    for (final e in deck.l('exercises').cast<Map>()) {
      if (e['k'] == 'pick') {
        t.widget<Exercise>(find.byType(Exercise)).set((e['a'] as int) == 0 ? 1 : 0);
        await t.pump();
        await tap(t, find.text('Check'));
        expect(find.text('Not quite'), findsOneWidget);
        expect(find.text('4'), findsWidgets);
        break;
      }
      await tap(t, find.text(e['k'] == 'teach' ? 'Continue' : 'Skip this one'));
      await settle(t, 4);
    }
    await leave(t);
  });

  testWidgets('tracing a letter fills it', (t) async {
    var done = false;
    await show(
      t,
      Scaffold(body: Center(child: TraceBox('ب', () => done = true))),
      size: phone,
    );
    final r = t.getRect(find.descendant(of: find.byType(TraceBox), matching: find.byType(CustomPaint)).first);
    final g = await t.startGesture(r.topLeft + const Offset(20, 20));
    // A scribble everywhere strays too far to count.
    for (var y = 20.0; y < r.height - 20; y += 14) {
      await g.moveTo(r.topLeft + Offset(y % 28 < 14 ? 20 : r.width - 20, y));
    }
    await g.up();
    await t.pump();
    expect(done, isFalse);
    expect(find.textContaining('Stay on the letter'), findsOneWidget);
    await leave(t);
  });

  testWidgets('the Qur’an plays from the ayah on the bar', (t) async {
    await show(t, screenFor('/islam/quran/112')!, size: phone);
    await tap(t, find.byIcon(Icons.play_arrow_rounded).last);
    expect((voice as Silent).asked, contains('quran'));
    await leave(t);
  });

  testWidgets('sign in, then the page that was asked for', (t) async {
    answers.addAll({
      '/auth/login': {'token': 'abc'},
      '/me': {'full_name': 'Aisha Bello', 'email': 'a@b.c'},
      '/workspace/profile': {'profile': {}},
      '/dashboard': {
        'profile': {'email_verified': true, 'complete': true},
        'exam_results': [
          {'course': 'MATH-103', 'evaluation': 'Test 1', 'marks': '14', 'grade': 'A'},
        ],
        'subscription': {'is_active': true, 'notify_events': true},
      },
    });
    await show(t, const DashboardPage(), size: phone);
    await tap(t, find.widgetWithText(FilledButton, 'Sign in'));
    expect(find.text('Please fill this in'), findsNWidgets(2));
    await t.enterText(find.byType(TextFormField).at(0), 'a@b.c');
    await t.enterText(find.byType(TextFormField).at(1), 'secret12');
    await tap(t, find.widgetWithText(FilledButton, 'Sign in'));
    await settle(t);
    await settle(t, 40);
    await t.scrollUntilVisible(find.text('MATH-103: Test 1'), 200, scrollable: find.byType(Scrollable).first);
    await leave(t);
  });

  testWidgets('a wrong password says so and keeps the email', (t) async {
    answers['/auth/login'] = 401;
    await show(t, const SignIn(), size: phone);
    await t.enterText(find.byType(TextFormField).at(0), 'a@b.c');
    await t.enterText(find.byType(TextFormField).at(1), 'nope');
    await tap(t, find.widgetWithText(FilledButton, 'Sign in'));
    await settle(t);
    expect(session.on, isFalse);
    expect(find.text('a@b.c'), findsOneWidget);
    expect(find.byType(CircularProgressIndicator), findsNothing);
    await leave(t);
  });

  testWidgets('a CBT from start to marks', (t) async {
    final test = {
      'session_key': 'k',
      'course': {'name': 'MTH101'},
      'pretest': {'verse': 'وَٱللَّهُ يَعْلَمُ', 'message': 'Be honest.'},
      'time_limit_seconds': 120,
      'questions': [
        for (var i = 1; i <= 2; i++)
          {
            'id': i,
            'text': 'Question text $i',
            'options': {'a': 'one', 'b': 'two', 'c': '', 'd': 'four'},
          },
      ],
    };
    answers.addAll({
      '/cbt/k/begin': test,
      '/cbt/k/answers': {'saved': true},
      '/cbt/k/submit': {
        'score': 1,
        'total': 2,
        'percentage': 50.0,
        'time_taken_seconds': 30,
        'show_answers': true,
        'per_topic': {
          '': {'correct': 1, 'total': 2},
        },
        'review': [
          {
            'text': 'Question text 1',
            'options': {'a': 'one', 'b': 'two'},
            'your_answer': 'a',
            'correct_option': 'b',
            'explanation': 'Because.',
          },
        ],
      },
    });
    await show(t, CbtTest(test), size: phone);
    await tap(t, find.text('Begin'));
    expect(find.text('2:00').evaluate().isNotEmpty || find.textContaining('1:5').evaluate().isNotEmpty, isTrue);
    await tap(t, find.widgetWithText(Option2, 'one'));
    await tap(t, find.text('Next'));
    await tap(t, find.text('Hand in'));
    expect(find.textContaining('not answered 1 question'), findsOneWidget);
    await tap(t, find.descendant(of: find.byType(AlertDialog), matching: find.text('Hand in')));
    await settle(t);
    expect(find.text('50%'), findsOneWidget);
    expect(find.text('Because.'), findsOneWidget);
    expect(posted.last.$2['answers'], {'1': 'a'});
    await leave(t);
  });

  testWidgets('a level exam is marked by the site', (t) async {
    session.token = 'abc';
    answers.addAll({
      '/islam/quiz/start/study-level-1/level-1-exam': {
        'quiz_id': 7,
        'question_ids': [9, 8],
        'questions': [
          for (final i in [9, 8])
            {
              'id': i,
              'text': 'Ask $i',
              'options': ['yes', 'no'],
            },
        ],
      },
      '/islam/quiz/7/submit': {'score': 2, 'total': 2, 'percentage': 100, 'passed': true, 'pass_mark': 80, 'review': []},
    });
    await show(t, const QuizRun('study-level-1', 'level-1-exam', 'Level 1 exam', Colors.green), size: phone);
    await tap(t, find.text('yes'));
    await tap(t, find.text('Next'));
    await tap(t, find.text('no'));
    await tap(t, find.text('Hand in'));
    await settle(t);
    expect(find.text('You passed'), findsOneWidget);
    expect(posted.last.$2, {
      'answers': [0, 1],
      'question_ids': [9, 8],
    });
    await leave(t);
  });

  testWidgets('searching finds pages, surahs and lessons without a connection', (t) async {
    await show(t, screenFor('/search')!, size: phone);
    await t.enterText(find.byType(TextField), 'kahf');
    await settle(t);
    expect(find.text('Al-Kahf'), findsWidgets);
    await t.enterText(find.byType(TextField), 'wudu');
    await settle(t);
    expect(find.byType(Line), findsWidgets);
    await leave(t);
  });
}
