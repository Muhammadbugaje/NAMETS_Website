// The server inside the app: what it answers by itself, what it asks the live site
// for, and what it must never keep or give away.
import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:flutter_test/flutter_test.dart';
import 'package:namets/core/news.dart';
import 'package:namets/core/site.dart';

Future<Uint8List?> disk(String n) async => File(n).existsSync() ? File(n).readAsBytes() : null;

class Got {
  Got(this.code, this.head, this.bytes);
  final int code;
  final HttpHeaders head;
  final List<int> bytes;
  String get text => utf8.decode(bytes, allowMalformed: true);
  Map get json => jsonDecode(text) as Map;
}

void main() {
  late Directory folder;
  late HttpServer far; // stands in for the live website
  late AppSite site;
  late String root;
  final asked = <String>[];
  Map<String, String?> seen = {};
  final web = HttpClient()..autoUncompress = true;

  Future<Got> get(String path, {String method = 'GET', Map<String, String> head = const {}, String? body}) async {
    final q = await web.openUrl(method, Uri.parse('$root$path'));
    q.followRedirects = false;
    head.forEach(q.headers.set);
    if (body != null) q.write(body);
    final a = await q.close().timeout(const Duration(seconds: 12));
    return Got(a.statusCode, a.headers, await a.fold(<int>[], (s, c) => s..addAll(c)));
  }

  Future<void> start({String? home}) async {
    site = AppSite(load: disk, folder: folder, home: home ?? 'http://127.0.0.1:${far.port}', version: 'test', patience: const Duration(milliseconds: 400))
      ..top = 31
      ..bottom = 17;
    root = await site.open(port: 0);
  }

  setUp(() async {
    HttpOverrides.global = null;
    asked.clear();
    folder = Directory.systemTemp.createTempSync('namets');
    far = await HttpServer.bind(InternetAddress.loopbackIPv4, 0);
    far.listen((r) async {
      asked.add('${r.method} ${r.uri}');
      seen = {for (final h in ['origin', 'referer', 'cookie', 'authorization', 'host']) h: r.headers.value(h)};
      final o = r.response;
      switch (r.uri.path) {
        case '/api/v1/events':
          o.headers.contentType = ContentType.json;
          o.write('{"results":[],"from":"far"}');
        case '/api/v1/me':
          o.headers.contentType = ContentType.json;
          o.write('{"name":"someone"}');
        case '/accounts/login/':
          o.headers.contentType = ContentType.html;
          o.headers.add('Set-Cookie', 'sessionid=abc; Path=/; Secure; HttpOnly; SameSite=None; Domain=example.org');
          o.write('<html><head><title>x</title></head><body>form</body></html>');
        case '/go':
          o.statusCode = 302;
          o.headers.set('Location', 'http://127.0.0.1:${far.port}/accounts/login/');
        case '/slow':
          return; // never answers
        default:
          o.statusCode = 404;
          o.headers.contentType = ContentType.json;
          o.write('{"detail":"Not found"}');
      }
      await o.close();
    });
    await start();
  });
  tearDown(() async {
    await site.close();
    await far.close(force: true);
    folder.deleteSync(recursive: true);
  });

  test('every page of the site opens from the phone, told it is in the app', () async {
    for (final p in ['/app/', '/app/islam/quran/18', '/app/events']) {
      final a = await get(p);
      expect(a.code, 200, reason: p);
      expect(a.text, allOf(contains('window.NAMETS_APP='), contains('is-app'), contains('--app-top:31.0px'), contains('--app-bottom:17.0px')));
      expect(a.text, isNot(contains('fonts.googleapis.com')), reason: 'fonts come from the phone');
    }
    expect(asked, isEmpty);
  });

  test('the app answers again at the same address after the phone put it to sleep', () async {
    await site.loseDoor();
    await expectLater(get('/app/'), throwsA(anything));
    await site.wake();
    expect((await get('/app/')).code, 200);
    await site.wake();
    expect((await get('/app/')).code, 200, reason: 'waking twice changes nothing');
  });

  test('the page is told about notices only when this build has them', () async {
    expect((await get('/app/')).text, isNot(contains('"news"')));
    site.news = 'default';
    expect((await get('/app/')).text, contains('"news":"default"'));
  });

  test('a notice can open our own pages and nothing else', () {
    expect(pathOf({'path': '/app/announcements/ramadan-timetable'}), '/app/announcements/ramadan-timetable');
    for (final p in ['https://example.org/app/', '//example.org', '/app/../admin', '/accounts/login/', '/app/x?next=//a', 7, null]) {
      expect(pathOf({'path': p}), isNull, reason: '$p');
    }
  });

  test('every script and style the page names is in the app', () async {
    final page = (await get('/app/')).text;
    final names = RegExp(r'/static/spa/[\w./-]+\.(?:js|css)').allMatches(page).map((m) => m[0]!).toSet();
    expect(names.length, greaterThan(4));
    for (final n in names) {
      expect((await get(n)).code, 200, reason: n);
    }
    expect(asked, isEmpty);
  });

  test('styles ask the app how far the edges are', () {
    expect(utf8.decode(AppSite.edges(utf8.encode('a{top:max(8px, env(safe-area-inset-top, 0px));left:env(safe-area-inset-left)}'))), 'a{top:max(8px, var(--app-top,0px));left:env(safe-area-inset-left)}');
  });

  test('the Quran is answered by the phone, whole and in order', () async {
    final a = (await get('/api/v1/islam/quran/surahs/18')).json;
    expect((a['ayahs'] as List).length, 110);
    final f = (await get('/api/v1/islam/quran/surahs/1')).json;
    expect((f['ayahs'] as List).length, 7);
    expect(asked, isEmpty);
  });

  test('live pages are asked for once, kept, and shown again without a connection', () async {
    expect((await get('/api/v1/events')).json['from'], 'far');
    await site.close();
    await start(home: 'http://127.0.0.1:1');
    final a = await get('/api/v1/events');
    expect(a.code, 200);
    expect(a.json['from'], 'far');
  });

  test('two askers at the same time share one answer, and both get it', () async {
    final all = await Future.wait([for (var i = 0; i < 4; i++) get('/api/v1/events')]);
    expect(all.map((a) => a.code), everyElement(200));
    expect(asked.length, lessThan(4));
  });

  test('a page that is not there says so, and quickly', () async {
    final w = Stopwatch()..start();
    expect((await get('/api/v1/islam/tajweed/nothing')).code, 404);
    expect(w.elapsed, lessThan(const Duration(seconds: 4)));
  });

  test('nothing that belongs to a member is ever kept', () async {
    expect((await get('/api/v1/me', head: {'Authorization': 'Bearer t'})).json['name'], 'someone');
    await get('/api/v1/events', head: {'Authorization': 'Bearer t'});
    await Future<void>.delayed(const Duration(milliseconds: 100));
    final kept = [for (final f in folder.listSync(recursive: true).whereType<File>()) f.readAsStringSync()];
    expect(kept.where((s) => s.contains('someone')), isEmpty);
    await site.close();
    await start(home: 'http://127.0.0.1:1');
    expect((await get('/api/v1/me')).code, 503);
  });

  test('a form goes to the live site as if from its own page, but not from a stranger', () async {
    await get('/accounts/login/', method: 'POST', head: {'Origin': root, 'Referer': '$root/accounts/login/', 'Cookie': 'sessionid=abc'}, body: 'a=1');
    expect(seen['origin'], 'http://127.0.0.1:${far.port}');
    expect(seen['cookie'], contains('sessionid=abc'));
    await get('/accounts/login/', method: 'POST', head: {'Origin': 'https://evil.example'}, body: 'a=1');
    expect(seen['origin'], isNot('http://127.0.0.1:${far.port}'));
  });

  test('sign-in cookies work on the phone’s own address', () async {
    final a = await get('/accounts/login/');
    final c = a.head['set-cookie']!.single.toLowerCase();
    expect(c, allOf(contains('sessionid=abc'), contains('httponly'), isNot(contains('secure')), isNot(contains('domain'))));
    expect(a.text, contains('window.NAMETS_APP='));
    expect((await get('/go')).head.value('location'), '/accounts/login/');
  });

  test('another address pretending to be this phone is refused', () async {
    expect((await get('/app/', head: {'Host': 'evil.example'})).code, 403);
  });

  test('pictures are only fetched from the places the site uses', () async {
    expect((await get('/app-media?u=${Uri.encodeComponent('https://evil.example/a.jpg')}')).code, 403);
  });

  test('without a connection an unknown page explains itself', () async {
    await site.close();
    await start(home: 'http://127.0.0.1:1');
    final a = await get('/accounts/login/', head: {'Accept': 'text/html'});
    expect(a.code, 503);
    expect(a.text.toLowerCase(), contains('connect'));
  });
}
