import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:namets/core/api.dart';
import 'package:namets/core/audio.dart';
import 'package:namets/core/data.dart';
import 'package:namets/core/prayer.dart';
import 'package:namets/core/server.dart';
import 'package:namets/core/session.dart';
import 'package:namets/core/store.dart';
import 'package:namets/screens/academics.dart';
import 'package:namets/screens/links.dart';
import 'package:namets/screens/prophets.dart';
import 'package:namets/screens/quran.dart';
import 'package:namets/screens/tajweed.dart';
import 'package:namets/screens/tajweed_lesson.dart';

import 'stage.dart';

Map pack(String name) => jsonDecode(File('assets/pack/$name.json').readAsStringSync()) as Map;

class _Real extends HttpOverrides {}

void main() {
  stage();

  group('prayer', () {
    final p = Prayer.read(const {
      'Fajr': {'adhan': '05:05', 'iqama': '05:20'},
      'Dhuhr': {'adhan': '13:00'},
      'Asr': '16:00',
      'Maghrib': {'adhan': null},
      'Isha': {'adhan': '19:45', 'iqama': '19:55'},
    });
    test('a missing time is left out, never guessed', () => expect(p.map((x) => '${x.name} ${x.time} ${x.iqama}'.trim()), ['Fajr 5:05 am 5:20 am', 'Dhuhr 1:00 pm', 'Asr 4:00 pm', 'Isha 7:45 pm 7:55 pm']));
    test('finds the next one, and tomorrow’s fajr after isha', () {
      expect(next(p, DateTime(2027, 1, 1, 13))!.$2, 180);
      expect(next(p, DateTime(2027, 1, 1, 23, 5))!.$1.name, 'Fajr');
      expect(next(const [], DateTime(2027)), isNull);
    });
    test('the clock is Zaria’s', () => expect(zaria(DateTime.utc(2027, 1, 1, 23, 30)).day, 2));
  });

  group('what is packed', () {
    test('114 surahs and 6,236 ayahs, in order', () {
      var n = 0;
      for (var s = 1; s <= 114; s++) {
        final a = pack('quran/$s').l('ayahs');
        expect([for (final x in a) x['number']], [for (var i = 1; i <= a.length; i++) i]);
        for (final x in a) {
          expect('${x['text_uthmani']}', isNotEmpty);
          expect((x['tr'] as Map).values.every((t) => '$t'.isNotEmpty), isTrue);
          expect(x['global'], ++n);
        }
      }
      expect(n, 6236);
    });
    test('every recited ayah has its sound', () {
      for (final s in jsonDecode(File('assets/pack/recited.json').readAsStringSync()) as List) {
        for (final a in pack('quran/$s').l('ayahs')) {
          expect(File('assets/audio/quran/${a['global']}.m4a').lengthSync(), greaterThan(2000), reason: '$s:${a['number']}');
        }
      }
    });
    test('every word in the tajweed course has its sound', () {
      void walk(Object? v) {
        if (v is Map) {
          if (v['c'] is List && v['t'] is String) expect(File('assets/audio/words/${(v['c'] as List).join('-')}.m4a').existsSync(), isTrue, reason: '${v['c']}');
          v.values.forEach(walk);
        } else if (v is List) {
          v.forEach(walk);
        }
      }

      for (var i = 0; i < 3; i++) {
        walk(pack('tajweed/$i'));
      }
    });
    test('every letter has its sounds', () {
      final all = pack('api/islam_tajweed_letters').l('letters');
      expect(all, hasLength(29));
      for (final l in all) {
        for (final k in l['t'] == 'ا' ? ['n'] : ['n', 'a', 'i', 'u']) {
          expect(File('assets/letters/${l['code']}-$k.mp3').existsSync(), isTrue, reason: '${l['name']} $k');
        }
      }
    });
    test('no answers to exams, no marks and no keys', () {
      for (final f in Directory('assets/pack/api').listSync().cast<File>()) {
        final t = f.readAsStringSync();
        for (final no in const ['correct_index', 'correct_option', 'registration_number', 'marks_obtained', 'matric_number', 'claimed_by', 'eyJhbGciOi']) {
          expect(t.contains('"$no"') || (no.startsWith('eyJ') && t.contains(no)), isFalse, reason: '$no in ${f.path}');
        }
      }
      final page = File('assets/site/index.html').readAsStringSync();
      expect(page.contains('eyJhbGciOi'), isFalse);
      expect(page, contains('supabaseUrl: ""'));
    });
  });

  group('tajweed', () {
    final sections = pack('api/islam_tajweed').l('sections');
    final units = [
      for (final s in sections)
        for (final u in s['units'] as List) u as Map,
    ];
    test('a lesson opens when the one before it is done', () {
      final a = units[0]['slug'], b = units[1]['slug'];
      expect(nextLesson(sections, const {}), '$a/1');
      expect(isOpen(sections, const {}, '$a/1'), isTrue);
      expect(isOpen(sections, const {}, '$a/2'), isFalse);
      expect(isOpen(sections, {'$a/1': 1}, '$a/2'), isTrue);
      expect(isOpen(sections, const {}, '$a/test'), isTrue);
      expect(isOpen(sections, const {}, '$b/1'), isFalse);
      expect(nextLesson(sections, {'$a/test': 2}), '$b/1');
    });
    test('a section test clears every unit up to it', () {
      final done = {'${sections[1]['slug']}/jump': 1};
      expect(clearedUnits(sections, done).length, (sections[0]['units'] as List).length + (sections[1]['units'] as List).length);
    });
    test('the right answer of every packed exercise is accepted', () {
      for (var i = 0; i < 3; i++) {
        for (final l in pack('tajweed/$i').values) {
          for (final e in (l['exercises'] as List).cast<Map>()) {
            if (!const {'pick', 'tap', 'sort', 'build', 'mouth'}.contains(e['k'])) continue;
            final right = e['k'] == 'tap' ? [for (final g in e['a']) g.first] : e['a'];
            expect(ready(e, right) && isRight(e, right), isTrue, reason: '${l['title']}: ${e['q']}');
            expect(ready(e, e['k'] == 'tap' || e['k'] == 'build' ? [] : null), isFalse);
          }
        }
      }
    });
    test('wrong answers are not', () {
      expect(isRight(const {'k': 'pick', 'a': 1}, 2), isFalse);
      expect(
        isRight(
          const {
            'k': 'tap',
            'a': [
              [1, 2],
              [5],
            ],
          },
          [1],
        ),
        isFalse,
      );
      expect(
        isRight(
          const {
            'k': 'tap',
            'a': [
              [1, 2],
              [5],
            ],
          },
          [2, 5],
        ),
        isTrue,
      );
      expect(
        isRight(
          const {
            'k': 'tap',
            'a': [
              [1, 2],
              [5],
            ],
          },
          [2, 5, 7],
        ),
        isFalse,
      );
      // Two tiles with the same letter are the same.
      const b = {
        'k': 'build',
        'tiles': [
          {'ar': 'ل'},
          {'ar': 'ل'},
          {'ar': 'م'},
        ],
        'a': [0, 1, 2],
      };
      expect(
        [
          isRight(b, [1, 0, 2]),
          isRight(b, [0, 2, 1]),
        ],
        [true, false],
      );
    });
  });

  test('a saved page opens without a connection, and a private one is emptied at sign-out', () async {
    answers['/x'] = {'a': 1};
    answers['/me'] = {'full_name': 'A'};
    await api.fresh('/x');
    await api.fresh('/me', mine: true);
    final again = Api(folder: folder);
    expect((await again.saved('/x'))['a'], 1);
    expect((await again.saved('/me', mine: true))['full_name'], 'A');
    session.token = 't';
    await session.signOut();
    expect(await Api(folder: folder).saved('/me', mine: true), isNull);
    expect((await Api(folder: folder).saved('/x'))['a'], 1);
  });

  test('a packed document opens without a connection', () async {
    final f = await api.file('${Pack.files.keys.first}');
    expect(f!.lengthSync(), greaterThan(1000));
  });

  test('the site inside the app answers this phone, and only for reading', () async {
    await HttpOverrides.runWithHttpOverrides(() async {
      final root = await packedSite.open(), c = HttpClient();
      Future<(int, String, int)> get(String p, [String how = 'GET']) async {
        final r = await (await c.openUrl(how, Uri.parse('$root$p'))).close();
        return (r.statusCode, '${r.headers.contentType?.mimeType}', (await r.expand((b) => b).toList()).length);
      }

      expect(root, startsWith('http://127.0.0.1:'));
      expect((await get('/app/islam/prophets?world=yusuf')).$2, 'text/html');
      // Everything the page asks for first has to be in the app.
      final named = RegExp(r'/static/[^"?]+').allMatches(File('assets/site/index.html').readAsStringSync()).map((m) => m[0]!).toSet();
      expect(named.where((n) => n.contains('chunk-app')), hasLength(1));
      for (final n in named) {
        expect(n, startsWith('/static/spa/'));
        expect((await get(n)).$1, 200, reason: n);
      }
      expect((await get(named.firstWhere((n) => n.contains('chunk-app')))).$2, 'text/javascript');
      expect((await get('/static/spa/world/posters/tree.webp')).$3, greaterThan(5000));
      expect((await get('/static/spa/none.js')).$1, 404);
      expect((await get('/app/', 'POST')).$1, 405);
      expect((await get('/static/spa/%2e%2e/%2e%2e/pack/duas.json')).$1, isNot(200));
      c.close();
      await packedSite.close();
    }, _Real());
  });

  test('signing in reads the member and what they may do', () async {
    answers.addAll({
      '/auth/login': {'token': 'abc'},
      '/me': {'full_name': 'Aisha Bello', 'email': 'a@b.c'},
      '/workspace/profile': {
        'profile': {'is_exco': true},
      },
    });
    await session.signIn('a@b.c', 'secret');
    expect((session.on, session.me['full_name'], session.rights.b('is_exco')), (true, 'Aisha Bello', true));
    final later = Session(session.vault);
    await later.open();
    expect(later.token, 'abc');
  });

  test('the bismillah of Al-Fatihah is not counted', () => expect([shown(1, 2), shown(1, 7), shown(2, 1)], [1, 6, 1]));
  test('the reading voice gets short pieces and loses no word', () {
    final text = List.generate(90, (i) => 'word$i${i % 9 == 8 ? '.' : ''}').join(' '), b = Voice.breaths(text);
    expect(b.join(' '), text);
    expect(b.every((x) => x.length <= 185), isTrue);
  });
  test('the cgpa', () {
    final r = [
      {'units': '3', 'grade': 'A'},
      {'units': '2', 'grade': 'C'},
      {'units': '1', 'grade': 'E'},
      {'units': '', 'grade': 'A'},
    ];
    expect(cgpa(r), closeTo(22 / 6, 1e-9));
    expect(cgpa(r, before: 4, beforeUnits: 6), closeTo(46 / 12, 1e-9));
    expect(cgpa(const []), isNull);
  });
  test('html is turned into text', () => expect(plain('<p>One &amp; two<br>3 < 4</p>'), 'One & two\n3 < 4'));
  test('a damaged store does not stop the app', () {
    store.setWord('memorize', '{broken');
    expect(store.map('memorize'), isEmpty);
  });
  test('a chapter link from the 3D world opens that chapter', () => expect((screenFor('/islam/prophets/yusuf?chapter=yusuf-ch-02') as StoryPage).id, 'yusuf-ch-02'));
  test('only an address of our own gets a screen', () => expect([screenFor('/app/tutor/cbt'), screenFor('/business/shop/1/') != null], [null, true]));
}
