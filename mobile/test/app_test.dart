import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:namets/api.dart';
import 'package:namets/audio.dart';
import 'package:namets/main.dart';
import 'package:namets/prayer.dart';
import 'package:namets/screens/duas.dart';
import 'package:namets/screens/letters.dart';
import 'package:namets/screens/news.dart';
import 'package:namets/screens/quran.dart';
import 'package:namets/screens/today.dart';
import 'package:namets/store.dart';
import 'package:namets/theme.dart';
import 'package:namets/widgets.dart';
import 'package:shared_preferences/shared_preferences.dart';

const schedule = {
  'date': '2026-09-08',
  'Fajr': {'adhan': '05:05', 'iqama': '05:20'},
  'Dhuhr': {'adhan': '13:00', 'iqama': '13:10'},
  'Asr': {'adhan': '16:00', 'iqama': '16:05'},
  'Maghrib': {'adhan': '18:40', 'iqama': '18:45'},
  'Isha': {'adhan': '19:45', 'iqama': '19:55'},
};
Map ayah(int s, int n, String t) => {
  'surah': s,
  'number': n,
  'global': 1000 + n,
  'text_uthmani': t,
  'translations': [
    {'text': 'Meaning $n'},
  ],
};
final answers = <String, Object>{
  '/prayer-times': {'schedule': schedule},
  '/islam/votd': {
    'hijri': {'formatted': '23 Rajab 1448 AH'},
    'verse': {'surah': 112, 'ayah': 2, 'surah_name': 'Al-Ikhlas', 'arabic': 'ٱللَّهُ ٱلصَّمَدُ', 'translation': 'Allah, the Eternal Refuge.', 'reference': 'Surah Al-Ikhlas 112:2'},
  },
  '/home': {
    'upcoming_events': [
      {'title': 'Orientation and Welcome Week for every new student', 'slug': 'o', 'start_datetime': '2027-01-18T09:00:00Z', 'location': 'Faculty of Engineering Complex'},
    ],
    'pinned_announcements': [
      {'title': 'Islamiyyah', 'slug': 'i', 'content': '<p>Classes &amp; more</p>'},
    ],
  },
  '/islam/quran/surahs': {
    'results': [
      {'number': 1, 'name_ar': 'الفاتحة', 'name_en': 'The Opening', 'name_translit': 'Al-Fatihah', 'verses_count': 7},
      {'number': 2, 'name_ar': 'البقرة', 'name_en': 'The Cow', 'name_translit': 'Al-Baqarah', 'verses_count': 40},
    ],
  },
  '/islam/quran/surahs/1': {
    'number': 1,
    'name_ar': 'الفاتحة',
    'name_en': 'The Opening',
    'revelation_place': 'meccan',
    'ayahs': [ayah(1, 1, 'بِسۡمِ ٱللَّهِ ٱلرَّحۡمَٰنِ ٱلرَّحِيمِ'), ayah(1, 2, 'ٱلۡحَمۡدُ لِلَّهِ رَبِّ ٱلۡعَٰلَمِينَ')],
  },
  '/islam/quran/surahs/2': {
    'number': 2,
    'name_ar': 'البقرة',
    'name_en': 'The Cow',
    'revelation_place': 'medinan',
    'ayahs': [for (var i = 1; i <= 40; i++) ayah(2, i, 'الٓمٓ')],
  },
  '/islam/duas/categories': {
    'results': [
      {'slug': 'after prayer', 'title': 'After prayer', 'count': 1},
    ],
  },
  '/islam/duas?category=after+prayer&limit=50&offset=0': {
    'count': 1,
    'results': [
      {'id': 1, 'title': 'After wudu', 'arabic': 'أَشْهَدُ', 'translation': 'I bear witness', 'reference': ''},
    ],
  },
};

/// Remembers what it was asked to play and stays quiet.
class Silent extends Voice {
  final asked = <String>[];
  @override
  Future<void> run(String name, Future<void> Function() load) async {
    asked.add(name);
    on = name;
    notifyListeners();
  }
}

void main() {
  late Directory dir;
  late bool online;

  setUp(() async {
    SharedPreferences.setMockInitialValues({});
    await store.open();
    online = true;
    voice = Silent();
    dir = Directory.systemTemp.createTempSync('namets');
    api = Api(
      folder: dir,
      client: MockClient((r) async {
        if (!online) throw const SocketException('offline');
        final key = r.url.toString().split('/api/v1').last, a = answers[key];
        return a == null ? http.Response('{}', 404) : http.Response.bytes(utf8.encode(jsonEncode(a)), 200);
      }),
    );
  });
  tearDown(() => dir.deleteSync(recursive: true));

  /// Files are real here, so let them finish before looking.
  Future<void> show(WidgetTester t, Widget w, {Size size = const Size(320, 640), double text = 1, Brightness mode = Brightness.light}) async {
    t.view.physicalSize = size;
    t.view.devicePixelRatio = 1;
    addTearDown(t.view.reset);
    await t.pumpWidget(
      MediaQuery(
        data: MediaQueryData(size: size, textScaler: TextScaler.linear(text)),
        child: w is NametsApp ? w : MaterialApp(theme: look(mode), home: w),
      ),
    );
    await settle(t);
  }

  group('prayer', () {
    final p = Prayer.read(schedule);
    test('reads the five times', () => expect(p.map((x) => x.time), ['5:05 am', '1:00 pm', '4:00 pm', '6:40 pm', '7:45 pm']));
    test('finds the next one', () {
      final n = next(p, DateTime(2027, 1, 1, 13, 0))!;
      expect((n.$1.name, n.$2), ('Asr', 180));
    });
    test('after isha it is tomorrow’s fajr', () {
      final n = next(p, DateTime(2027, 1, 1, 23, 5))!;
      expect((n.$1.name, n.$2), ('Fajr', 360));
    });
    test('a missing time is left out, never guessed', () {
      expect(
        Prayer.read({
          'Fajr': {'adhan': null},
          'Asr': {'adhan': '16:00'},
        }).map((x) => x.name),
        ['Asr'],
      );
      expect(Prayer.read(null), isEmpty);
      expect(next(const [], DateTime(2027)), isNull);
    });
    test('the clock is Zaria’s', () => expect(zaria(DateTime.utc(2027, 1, 1, 23, 30)).day, 2));
    test('midnight and noon', () => expect([clock(0), clock(720), wait(60), wait(61), wait(0)], ['12:00 am', '12:00 pm', '1 hr', '1 hr 1 min', '0 min']));
  });

  test('a saved page opens without a connection', () async {
    await api.fresh('/prayer-times');
    final again = Api(folder: dir, client: MockClient((_) async => throw const SocketException('offline')));
    expect((await again.saved('/prayer-times'))['schedule']['date'], '2026-09-08');
    expect(await again.saved('/never'), isNull);
    await expectLater(again.fresh('/prayer-times'), throwsA(anything));
  });

  test('every letter has its sounds in the app', () {
    final d = jsonDecode(File('assets/letters.json').readAsStringSync());
    expect(d['letters'], hasLength(29));
    for (final l in d['letters']) {
      for (final k in l['t'] == 'ا' ? ['n'] : ['n', 'a', 'i', 'u']) {
        expect(File('assets/letters/${l['code']}-$k.mp3').lengthSync(), greaterThan(1000), reason: '${l['name']} $k');
      }
    }
  });

  test('html is turned into text', () => expect(plain('<p>One &amp; two<br>3 < 4</p>'), 'One & two\n3 < 4'));

  for (final (size, text) in [(const Size(320, 640), 1.0), (const Size(320, 640), 1.7), (const Size(820, 1180), 1.0)]) {
    testWidgets('every section fits at ${size.width} wide, text x$text', (t) async {
      await show(t, const NametsApp(), size: size, text: text);
      expect(find.textContaining(' at '), findsOneWidget);
      for (final name in ['Qur’an', 'Letters', 'Duas', 'More', 'Today']) {
        await t.tap(find.descendant(of: find.byType(NavigationBar), matching: find.text(name)));
        await settle(t);
        expect(t.takeException(), isNull, reason: name);
      }
    });
    testWidgets('every letter fits at ${size.width} wide, text x$text', (t) async {
      final d = jsonDecode(File('assets/letters.json').readAsStringSync());
      for (final l in d['letters']) {
        await show(
          t,
          Scaffold(body: LetterView(l, d['letters'])),
          size: size,
          text: text,
        );
        expect(find.text(l['how']), findsOneWidget);
        expect(t.takeException(), isNull, reason: l['name']);
      }
    });
  }

  testWidgets('no connection and nothing saved: says so, then recovers', (t) async {
    online = false;
    await show(t, const SurahList());
    expect(find.textContaining('did not load'), findsOneWidget);
    online = true;
    await t.tap(find.text('Try again'));
    await settle(t);
    expect(find.text('Al-Fatihah'), findsOneWidget);
  });

  testWidgets('surahs are found by a loose spelling', (t) async {
    await show(t, const SurahList());
    await t.enterText(find.byType(TextField), 'al baqara');
    await t.pump();
    expect(find.text('Al-Baqarah'), findsOneWidget);
    expect(find.text('Al-Fatihah'), findsNothing);
  });

  testWidgets('the bismillah is above al-Fatihah, not an ayah of it', (t) async {
    await show(t, const SurahPage(number: 1, name: 'Al-Fatihah'));
    expect(find.textContaining('بِسۡمِ ٱللَّهِ', findRichText: true), findsOneWidget);
    expect(find.text('Meaning 1'), findsNothing);
    expect(find.text('Meaning 2'), findsOneWidget);
    expect(find.byTooltip('Play from ayah 1'), findsOneWidget);
  });

  testWidgets('a surah opens at the ayah asked for, and you can scroll back up', (t) async {
    await show(t, const SurahPage(number: 2, name: 'Al-Baqarah', ayah: 30));
    expect(find.text('Meaning 30'), findsOneWidget);
    await t.drag(find.byType(CustomScrollView), const Offset(0, 500));
    await settle(t);
    expect(find.text('Meaning 28'), findsOneWidget);
    expect(store.place!.$1, 2);
    expect(store.place!.$2, lessThan(30));
    await t.fling(find.byType(CustomScrollView), const Offset(0, 9000), 9000);
    await settle(t);
    await t.fling(find.byType(CustomScrollView), const Offset(0, 9000), 9000);
    await settle(t);
    expect(find.text('The Cow'), findsOneWidget);
    // The list must read downwards from its name.
    expect(t.getTopLeft(find.text('The Cow')).dy, lessThan(t.getTopLeft(find.text('Meaning 1')).dy));
  });

  testWidgets('a dua can be marked', (t) async {
    await show(t, const DuaList(slug: 'after prayer', title: 'After prayer', count: 1));
    expect(find.text('No source recorded yet'), findsOneWidget);
    await t.tap(find.byTooltip('Mark this dua'));
    await t.pump();
    expect(store.kept, ['1']);
  });

  testWidgets('a letter says its name when its page opens, and each button says its own sound', (t) async {
    final d = jsonDecode(File('assets/letters.json').readAsStringSync());
    await show(t, LetterPages(letters: d['letters'], at: 1), size: const Size(390, 2600));
    expect((voice as Silent).asked, ['628-n']);
    await t.tap(find.bySemanticsLabel('Hear Baa with Kasrah'));
    await t.tap(find.byWidgetPredicate((w) => w is Say && w.label == 'Hear the word').first);
    await t.pump();
    expect((voice as Silent).asked[1], '628-i');
    expect((voice as Silent).asked[2], startsWith('w'));
    await t.tap(find.byTooltip('Next letter'));
    await settle(t);
    expect((voice as Silent).asked.last, '62a-n');
  });

  testWidgets('reciting starts at the ayah on the screen and marks it', (t) async {
    await show(t, const SurahPage(number: 2, name: 'Al-Baqarah', ayah: 12));
    await t.tap(find.byTooltip('Play'));
    await settle(t);
    expect((voice.surah, voice.ayah), (2, 12));
    expect(find.text('Ayah 12'), findsOneWidget);
    await t.tap(find.byTooltip('Stop').last);
    await settle(t);
    expect(voice.surah, 0);
  });

  testWidgets('the quiz can be finished', (t) async {
    final d = jsonDecode(File('assets/letters.json').readAsStringSync());
    await show(t, QuizPage(letters: d['letters'], seed: 4), size: const Size(390, 900));
    for (var i = 0; i < 10; i++) {
      await t.tap(find.descendant(of: find.byType(GridView), matching: find.byType(InkWell)).first);
      await t.pump();
      await t.tap(find.text(i == 9 ? 'See the result' : 'Next'));
      await t.pump();
    }
    expect(find.textContaining('out of 10'), findsOneWidget);
  });

  testWidgets('writing over a letter leaves ink only when the pen is up', (t) async {
    await show(t, const Scaffold(body: Tracing('ب')));
    final clear = find.widgetWithText(TextButton, 'Clear');
    await t.drag(find.byType(CustomPaint).last, const Offset(40, 10));
    await t.pump();
    expect(t.widget<TextButton>(clear).onPressed, isNull);
    await t.tap(find.text('Pick up the pen'));
    await t.pump();
    await t.dragFrom(const Offset(120, 120), const Offset(60, 20));
    await t.pump();
    expect(t.widget<TextButton>(clear).onPressed, isNotNull);
  });

  testWidgets('the sky is drawn at any hour', (t) async {
    for (var h = 0; h < 24; h++) {
      await show(
        t,
        Scaffold(
          body: PrayerSky(prayers: Prayer.read(schedule), now: DateTime(2027, 1, 1, h, 20), set: '2026-09-08'),
        ),
      );
      expect(t.takeException(), isNull, reason: '$h');
    }
    expect(find.textContaining('last updated on 8 September 2026'), findsOneWidget);
  });
}

Future<void> settle(WidgetTester t) async {
  for (var i = 0; i < 14; i++) {
    await t.runAsync(() => Future<void>.delayed(const Duration(milliseconds: 4)));
    await t.pump(const Duration(milliseconds: 120));
  }
}
