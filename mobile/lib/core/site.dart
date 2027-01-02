import 'dart:async';
import 'dart:convert';
import 'dart:io';
import 'dart:math';
import 'dart:typed_data';

import 'answers.dart';

/// The live site. Everything that is not inside the app comes from here.
const live = String.fromEnvironment('SITE', defaultValue: 'https://namets-web.muhammad-iliyasu2348.workers.dev');

typedef Load = Future<Uint8List?> Function(String asset);

/// Serves the website to this phone alone, from the copy inside the app.
///
/// Pages, styles, lessons, the Qur'an, hadith, duas and sounds are answered here,
/// with or without a connection. Sign-in, orders, tests and the executives'
/// dashboard are passed on to the live site. Nothing that belongs to a member is
/// ever written down: only answers asked for without a sign-in are kept.
///
/// It has no Flutter in it, so `tool/serve.dart` can run the same code on a computer.
class AppSite {
  AppSite({required this.load, required this.folder, this.home = live, this.version = '', this.patience = const Duration(milliseconds: 2500)}) : answers = Answers(load);

  final Load load;
  final Directory folder;
  final String home, version;

  /// How long a page waits for news before it is shown what the phone has.
  final Duration patience;
  final Answers answers;

  HttpServer? _server;
  int _port = 0;
  final _web = HttpClient()
    ..connectionTimeout = const Duration(seconds: 12)
    ..idleTimeout = const Duration(seconds: 30)
    ..maxConnectionsPerHost = 8;
  final _busy = <String, Future<dynamic>>{};
  final _checked = <String>{};
  Map _page = const {}, _img = const {}, _files = const {};
  Directory? _newer;

  /// Space the phone keeps for its clock and its buttons, in page pixels.
  double top = 0, bottom = 0;

  /// Whether the phone lets us show notices: granted, denied or default. Null when this build has none.
  String? news;

  String get root => 'http://127.0.0.1:${_server!.port}';

  Future<String> open({int port = 47615}) async {
    if (_server != null) return root;
    _port = port;
    for (final d in const ['api', 'static', 'img', 'audio', 'docs']) {
      await Directory('${folder.path}/$d').create(recursive: true);
    }
    _page = await _json('assets/site/page.json') ?? const {};
    _img = await _json('assets/pack/images.json') ?? const {};
    _files = await _json('assets/pack/files.json') ?? const {};
    await _pickVersion();
    // The same number each time keeps what the page remembered.
    _serve(await HttpServer.bind(InternetAddress.loopbackIPv4, port).onError((_, _) => HttpServer.bind(InternetAddress.loopbackIPv4, 0)));
    unawaited(_tidy());
    return root;
  }

  void _serve(HttpServer s) {
    _server = s;
    _port = s.port;
    s.autoCompress = false;
    s.listen((r) => _answer(r).catchError((_) {}), onError: (_) {});
  }

  /// An iPhone takes the door away from an app that sleeps for long. When the app is
  /// opened again, knock, and if nobody answers open the same door afresh.
  Future<void> wake() async {
    final old = _server;
    if (old == null) return;
    try {
      final s = await Socket.connect(InternetAddress.loopbackIPv4, _port, timeout: const Duration(seconds: 2));
      s.destroy();
    } catch (_) {
      await old.close(force: true).catchError((_) {});
      _serve(await HttpServer.bind(InternetAddress.loopbackIPv4, _port));
    }
  }

  /// For the tests: the door is taken away while the app still believes it is open.
  Future<void> loseDoor() async => _server?.close(force: true);

  Future<void> close() async {
    await _server?.close(force: true);
    _server = null;
  }

  Future<dynamic> _json(String asset) async {
    final b = await load(asset);
    return b == null ? null : jsonDecode(utf8.decode(b));
  }

  // ------------------------------------------------------------- one request
  Future<void> _answer(HttpRequest r) async {
    final out = r.response, path = Uri.decodeComponent(r.uri.path);
    try {
      // A page elsewhere that points its own name at this phone is turned away.
      if (r.headers.value('host') != '127.0.0.1:${_server!.port}' || path.contains('..')) {
        out.statusCode = 403;
      } else if (r.method != 'GET' && r.method != 'HEAD') {
        await _pass(r);
      } else if (path == '/') {
        out.statusCode = 302;
        out.headers.set('Location', '/app/');
      } else if (path == '/sw.js') {
        _send(r, utf8.encode(_worker), 'text/javascript; charset=utf-8');
      } else if (path == '/app' || path.startsWith('/app/')) {
        _send(r, utf8.encode(dress(await _shell(), local: true)), 'text/html; charset=utf-8');
      } else if (path == '/app-media') {
        await _media(r, r.uri.queryParameters['u'] ?? '');
      } else if (path.startsWith('/app-word/') && RegExp(r'^/app-word/[\d-]+$').hasMatch(path)) {
        final b = await load('assets/audio/words/${path.substring(10)}.m4a');
        b == null ? out.statusCode = 404 : _send(r, b, 'audio/mp4', keep: true);
      } else if (path.startsWith('/static/')) {
        await _static(r, path);
      } else if (path == '/api/tts') {
        await _kept(r, 'audio', '$home${r.uri}', 'audio/mpeg');
      } else if (path.startsWith('/api/v1/') && r.headers.value('authorization') == null && !_private(path)) {
        await _public(r);
      } else {
        await _pass(r);
      }
    } catch (_) {
      try {
        out.statusCode = 504;
      } catch (_) {}
    }
    await out.close();
  }

  static bool _private(String path) => RegExp(r'^/api/v1/(auth|me|cbt/|workspace|islam/(quiz|placement)|exams/|lostfound/|mosque/photos|islam/videos/\d+/thumbnail)').hasMatch(path);

  void _send(HttpRequest r, List<int> b, String type, {bool keep = false, int status = 200}) {
    final h = r.response.headers;
    h.set('Content-Type', type);
    h.set('Cache-Control', keep ? 'max-age=31536000' : 'no-store');
    h.set('Accept-Ranges', 'bytes');
    h.set('X-Content-Type-Options', 'nosniff');
    final range = RegExp(r'^bytes=(\d*)-(\d*)$').firstMatch(r.headers.value('range') ?? '');
    var from = 0, to = b.length - 1;
    if (range != null && b.isNotEmpty && status == 200) {
      if (range[1]!.isEmpty) {
        from = max(0, b.length - (int.tryParse(range[2]!) ?? 0));
      } else {
        from = int.parse(range[1]!);
        if (range[2]!.isNotEmpty) to = min(to, int.parse(range[2]!));
      }
      if (from > to) {
        r.response.statusCode = 416;
        h.set('Content-Range', 'bytes */${b.length}');
        return;
      }
      status = 206;
      h.set('Content-Range', 'bytes $from-$to/${b.length}');
    }
    r.response.statusCode = status;
    r.response.contentLength = b.isEmpty ? 0 : to - from + 1;
    if (r.method != 'HEAD' && b.isNotEmpty) r.response.add(from == 0 && to == b.length - 1 ? b : b.sublist(from, to + 1));
  }

  // ------------------------------------------------------------- pages
  Future<String> _shell() async {
    final n = _newer == null ? null : File('${_newer!.path}/index.html');
    if (n != null && n.existsSync()) return n.readAsString();
    return utf8.decode((await load('assets/site/index.html'))!);
  }

  /// Turns a page of the site into a page of the app: its fonts and styles come
  /// from the phone, and it is told that it is running inside the app.
  String dress(String page, {bool local = false}) {
    if (local) {
      page = page.replaceAll(RegExp(r'<link[^>]+rel="preconnect"[^>]*>|<noscript>.*?</noscript>', dotAll: true), '');
      for (final e in _page.entries) {
        page = page.replaceAll('${e.key}', '/static/spa/page/${e.value}');
      }
    }
    final info = jsonEncode({'version': version, 'site': home, 'local': local, 'news': ?news});
    final head =
        '<script>window.NAMETS_APP=$info;document.documentElement.classList.add("is-app");'
        'try{localStorage.setItem("namets:tuck-hint","1")}catch(e){}</script>'
        '<style>:root{--app-top:${top}px;--app-bottom:${bottom}px}</style>';
    page = page.replaceFirst(RegExp(r'<head[^>]*>'), '<head>$head').replaceFirst('initial-scale=1.0"', 'initial-scale=1.0, viewport-fit=cover, interactive-widget=resizes-content"');
    if (local) {
      // The worker hands pictures and recitations to the phone, so it has to be awake first.
      page = page.replaceFirstMapped(RegExp(r'<script type="module" src="([^"]+)"[^>]*></script>'), (m) => '<script>${_boot.replaceFirst('ENTRY', m[1]!)}</script>');
    }
    return page;
  }

  // ------------------------------------------------------------- files of the site
  static const _types = {
    'html': 'text/html; charset=utf-8', 'js': 'text/javascript; charset=utf-8', 'css': 'text/css; charset=utf-8', 'json': 'application/json', 'webp': 'image/webp', 'svg': 'image/svg+xml', 'png': 'image/png', //
    'jpg': 'image/jpeg', 'jpeg': 'image/jpeg', 'gif': 'image/gif', 'avif': 'image/avif', 'ico': 'image/x-icon', 'glb': 'model/gltf-binary', 'wasm': 'application/wasm', 'woff2': 'font/woff2', 'woff': 'font/woff', //
    'ttf': 'font/ttf', 'mp3': 'audio/mpeg', 'm4a': 'audio/mp4', 'ogg': 'audio/ogg', 'mp4': 'video/mp4', 'pdf': 'application/pdf',
  };
  static String typeOf(String name) => _types[name.split('?').first.split('.').last.toLowerCase()] ?? 'application/octet-stream';

  Future<void> _static(HttpRequest r, String path) async {
    Uint8List? b;
    if (path.startsWith('/static/spa/')) {
      final name = path.substring(12), newer = _newer == null ? null : File('${_newer!.path}/$name');
      b = newer != null && newer.existsSync() ? await newer.readAsBytes() : await load('assets/site/spa/$name');
    } else if (path.startsWith('/static/audio/letters/')) {
      b = await load('assets/letters/${path.substring(22)}');
    } else if (_page[path] != null) {
      b = await load('assets/site/spa/page/${_page[path]}');
    } else if (_img[path] != null) {
      b = await load('assets/pack/img/${_img[path]}');
      if (b != null) return _send(r, b, 'image/webp', keep: true);
    }
    if (b != null && path.endsWith('.css')) b = edges(b);
    if (b != null) return _send(r, b, typeOf(path), keep: true);
    await _kept(r, 'static', '$home${r.uri}', typeOf(path));
  }

  /// The app draws to the edges of the screen and knows their size, so styles ask it.
  static Uint8List edges(Uint8List css) => utf8.encode(utf8.decode(css).replaceAllMapped(RegExp(r'env\(safe-area-inset-(top|bottom)[^)]*\)'), (m) => 'var(--app-${m[1]},0px)'));

  /// A file the phone already fetched once, or fetches now and keeps.
  Future<void> _kept(HttpRequest r, String shelf, String url, String type) async {
    final f = File('${folder.path}/$shelf/${keyOf(url)}');
    if (!f.existsSync() && !await _once(url, () => _fetch(url, f))) {
      r.response.statusCode = 404;
      return;
    }
    _send(r, await f.readAsBytes(), type, keep: true);
  }

  Future<bool> _once(String key, Future<bool> Function() go) async {
    final f = _busy[key] ??= go().whenComplete(() {
      _busy.remove(key); // not handed back: it is this very request, which would then wait for itself
    });
    return (await f) as bool;
  }

  Future<bool> _fetch(String url, File to, {int most = 80 << 20}) async {
    try {
      final q = await _web.getUrl(Uri.parse(url));
      final a = await q.close().timeout(const Duration(seconds: 25));
      if (a.statusCode != 200) {
        await a.drain<void>();
        return false;
      }
      final b = BytesBuilder(copy: false);
      await for (final c in a.timeout(const Duration(seconds: 25))) {
        b.add(c);
        if (b.length > most) return false;
      }
      await _write(to, b.takeBytes());
      return true;
    } catch (_) {
      return false;
    }
  }

  static int _n = 0;
  static Future<void> _write(File to, List<int> b) async {
    final part = File('${to.path}.${_n++}.part');
    await part.writeAsBytes(b, flush: true);
    await part.rename(to.path);
  }

  /// A short name that is the same every time for the same address.
  static String keyOf(String s) {
    var a = 0xcbf29ce484222325, b = 0x84222325cbf29ce4;
    for (final c in utf8.encode(s)) {
      a = (a ^ c) * 0x100000001b3;
      b = (b + c) * 0x100000001b3 ^ (b >>> 29);
    }
    String hex(int v) => '${(v >>> 32).toRadixString(16).padLeft(8, '0')}${(v & 0xffffffff).toRadixString(16).padLeft(8, '0')}';
    return hex(a) + hex(b);
  }

  // ------------------------------------------------------------- pictures, recitations, documents
  static const _hosts = {'res.cloudinary.com', 'everyayah.com', 'www.everyayah.com', 'cdn.islamic.network', 'images-assets.nasa.gov', 'upload.wikimedia.org'};

  Future<void> _media(HttpRequest r, String address) async {
    final u = Uri.tryParse(address);
    if (u == null || u.scheme != 'https' || !_hosts.contains(u.host)) {
      r.response.statusCode = 403;
      return;
    }
    final g = await answers.ayahOf(u);
    final bool fixed = g != null;
    Uint8List? b = fixed ? await load('assets/audio/quran/$g.m4a') : null;
    if (b != null) return _send(r, b, 'audio/mp4', keep: true);
    // The site asks for some pictures at a smaller size. The one in the app will do.
    final plain = address.replaceFirstMapped(RegExp(r'(/upload/)(?:[a-z]{1,3}_[^/]+/)+'), (m) => m[1]!);
    final name = _img[address] ?? _img[plain];
    if (name != null && (b = await load('assets/pack/img/$name')) != null) return _send(r, b!, 'image/webp', keep: true);
    final doc = _files[address];
    if (doc != null && (b = await load('assets/pack/files/$doc')) != null) return _send(r, b!, typeOf('$doc'), keep: true);
    final type = typeOf(u.path);
    await _kept(r, type.startsWith('audio') ? 'audio' : (type.startsWith('image') || type == 'application/octet-stream' ? 'img' : 'docs'), address, type == 'application/octet-stream' ? 'image/jpeg' : type);
  }

  // ------------------------------------------------------------- what anyone may read
  final _no = <String, (int, Uint8List)>{};
  Future<void> _public(HttpRequest r) async {
    final path = '${r.uri}'.substring(7), at = r.uri.path.substring(7);
    final f = File('${folder.path}/api/${keyOf(path)}');
    final own = await answers.find(r.uri.path.substring(7), r.uri.queryParameters);

    // The Book and the collections do not change. The app answers by itself.
    if (own != null && Answers.fixed(at)) return _send(r, own, 'application/json');

    Future<bool> ask() => _once(path, () async {
      try {
        final q = await _web.getUrl(Uri.parse('$home${r.uri}'));
        q.headers.set('Accept', 'application/json');
        final a = await q.close().timeout(const Duration(seconds: 25));
        final b = await a.timeout(const Duration(seconds: 25)).fold(BytesBuilder(copy: false), (BytesBuilder s, List<int> c) => s..add(c));
        if (a.statusCode != 200 || !(a.headers.contentType?.mimeType ?? '').contains('json')) {
          _no[path] = (a.statusCode, b.takeBytes());
          return false;
        }
        await _write(f, b.takeBytes());
        return true;
      } catch (_) {
        return false;
      }
    });

    // Lessons open at once. A correction made on the site shows the next time.
    if (Answers.lessons(at) && (f.existsSync() || own != null)) {
      _send(r, f.existsSync() ? await f.readAsBytes() : own!, 'application/json');
      if (_checked.add(path)) unawaited(ask());
      return;
    }
    final have = f.existsSync() || own != null;
    final asked = ask();
    final fresh = await (have ? asked.timeout(patience, onTimeout: () => false) : asked);
    if (fresh || f.existsSync()) return _send(r, await f.readAsBytes(), 'application/json');
    if (own != null) return _send(r, own, 'application/json');
    // The site did answer, and the answer was no: "there is no such page" is not "you are not connected".
    final no = _no.remove(path);
    if (no != null && no.$1 >= 400) return _send(r, no.$2, 'application/json', status: no.$1);
    _send(r, utf8.encode('{"detail":"You are not connected to the internet."}'), 'application/json', status: 503);
  }

  // ------------------------------------------------------------- what only the live site can answer
  static const _up = ['accept', 'accept-language', 'content-type', 'authorization', 'cookie', 'x-csrftoken', 'x-requested-with', 'range', 'user-agent', 'if-none-match', 'cache-control'];
  static const _down = ['content-type', 'content-disposition', 'cache-control', 'etag', 'content-range', 'accept-ranges', 'retry-after', 'x-frame-options', 'last-modified'];

  Future<void> _pass(HttpRequest r) async {
    final out = r.response;
    late HttpClientResponse a;
    try {
      final q = await _web.openUrl(r.method, Uri.parse('$home${r.uri}'));
      q.followRedirects = false;
      for (final h in _up) {
        final v = r.headers.value(h);
        if (v != null) q.headers.set(h, v);
      }
      // The live site only takes a form from its own pages. Only our own page may say it is one.
      for (final h in const ['origin', 'referer']) {
        final v = r.headers.value(h);
        if (v != null && (v == root || v.startsWith('$root/'))) q.headers.set(h, v.replaceFirst(root, home));
      }
      if (r.method != 'GET' && r.method != 'HEAD') {
        q.contentLength = r.contentLength;
        await q.addStream(r);
      }
      a = await q.close().timeout(const Duration(seconds: 60));
    } catch (_) {
      final page = (r.headers.value('accept') ?? '').contains('text/html');
      return _send(r, utf8.encode(page ? _offline : '{"detail":"You are not connected to the internet."}'), page ? 'text/html; charset=utf-8' : 'application/json', status: 503);
    }
    out.statusCode = a.statusCode;
    for (final h in _down) {
      final v = a.headers.value(h);
      if (v != null) out.headers.set(h, v);
    }
    final to = a.headers.value('location');
    if (to != null) out.headers.set('Location', to.startsWith(home) ? to.substring(home.length) : to);
    for (final c in a.headers['set-cookie'] ?? const <String>[]) {
      out.headers.add('Set-Cookie', c.replaceAll(RegExp(r';\s*(secure|domain=[^;]*|partitioned)(?=;|$)', caseSensitive: false), '').replaceAll(RegExp('samesite=none', caseSensitive: false), 'SameSite=Lax'));
    }
    if ((a.headers.contentType?.mimeType ?? '') == 'text/html') {
      final b = await a.fold(BytesBuilder(copy: false), (BytesBuilder s, List<int> c) => s..add(c));
      out.add(utf8.encode(dress(utf8.decode(b.takeBytes(), allowMalformed: true))));
    } else {
      await out.addStream(a);
    }
  }

  // ------------------------------------------------------------- newer versions of the site
  File get _mark => File('${folder.path}/version.json');

  Future<void> _pickVersion() async {
    try {
      final d = jsonDecode(await _mark.readAsString()) as Map;
      // A version that came with an older app, or that never opened properly, is dropped.
      final dir = Directory('${folder.path}/site-${d['entry']}');
      if (d['app'] == version && d['bad'] != true && '${d['entry']}' != await _entry() && File('${dir.path}/index.html').existsSync()) _newer = dir;
    } catch (_) {}
    await for (final d in folder.list()) {
      if (d is Directory && d.uri.pathSegments.lastWhere((s) => s.isNotEmpty).startsWith('site-') && d.path != _newer?.path) await d.delete(recursive: true);
    }
  }

  Future<String> _entry() async => RegExp(r'chunk-app-[\w-]+\.js').firstMatch(utf8.decode(await load('assets/site/index.html') ?? Uint8List(0)))?[0] ?? '';

  /// The page opened well. Looks for a newer website and has it ready for the next time.
  Future<bool> renew() async {
    try {
      final now = jsonDecode(utf8.decode(await _bytes('$home/static/spa/precache.json'))) as Map;
      final list = [for (final f in now['files'] as List) '$f'], entry = list.firstWhere((f) => f.startsWith('chunk-app-'));
      if (entry == await _entry() || _newer?.path.endsWith('site-$entry') == true) return false;
      final dir = Directory('${folder.path}/site-$entry');
      for (final f in list) {
        if (!RegExp(r'^[\w./-]+$').hasMatch(f) || f.contains('..')) return false;
        final to = File('${dir.path}/$f');
        if (to.existsSync() || await load('assets/site/spa/$f') != null) continue;
        await to.parent.create(recursive: true);
        if (!await _fetch('$home/static/spa/$f', to)) return false;
      }
      final page = utf8.decode(await _bytes('$home/app/'));
      if (!page.contains('/static/spa/$entry')) return false;
      await File('${dir.path}/index.html').writeAsString(page, flush: true);
      await _mark.writeAsString(jsonEncode({'entry': entry, 'app': version}), flush: true);
      return true;
    } catch (_) {
      return false;
    }
  }

  /// The newer website did not open. Goes back to the one that came with the app.
  Future<bool> goBack() async {
    final n = _newer;
    if (n == null) return false;
    _newer = null;
    await _mark.writeAsString(jsonEncode({'entry': n.path.split('site-').last, 'app': version, 'bad': true}), flush: true);
    return true;
  }

  Future<List<int>> _bytes(String url) async {
    final a = await (await _web.getUrl(Uri.parse(url))).close().timeout(const Duration(seconds: 25));
    if (a.statusCode != 200) throw HttpException('${a.statusCode}');
    return (await a.fold(BytesBuilder(copy: false), (BytesBuilder s, List<int> c) => s..add(c))).takeBytes();
  }

  /// Pictures take at most 250 MB. Recitations a member kept are never removed here.
  Future<void> _tidy() async {
    final all = <(File, FileStat)>[];
    await for (final f in Directory('${folder.path}/img').list()) {
      if (f is File) all.add((f, await f.stat()));
    }
    var size = all.fold(0, (s, e) => s + e.$2.size);
    all.sort((a, b) => a.$2.modified.compareTo(b.$2.modified));
    for (final (f, s) in all) {
      if (size < 250 << 20) break;
      await f.delete();
      size -= s.size;
    }
  }
}

/// Waits for the worker, then starts the site.
const _boot =
    "(function(){var go=function(){if(go.on)return;go.on=1;var s=document.createElement('script');s.type='module';s.src='ENTRY';document.body.appendChild(s)};"
    "var w=navigator.serviceWorker;if(!w)return go();"
    "w.register('/sw.js').catch(go);if(w.controller)return go();w.addEventListener('controllerchange',go);setTimeout(go,2500)})()";

/// Sends pictures, recitations and documents on other sites through the phone.
/// Recitations it has are also noted where the site looks for saved ones.
const _worker = r'''
const hosts=['res.cloudinary.com','everyayah.com','www.everyayah.com','cdn.islamic.network','images-assets.nasa.gov','upload.wikimedia.org'];
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{
  const q=e.request,u=new URL(q.url);
  if(q.method!=='GET'||!hosts.includes(u.hostname)||/\/video\/upload\//.test(u.pathname))return;
  const h={},range=q.headers.get('range');if(range)h.range=range;
  e.respondWith(fetch('/app-media?u='+encodeURIComponent(q.url),{headers:h}).then(r=>{
    if(r.status===200&&/audio/.test(r.headers.get('content-type')||''))caches.open('namets-quran-audio-v1').then(c=>c.put(q.url,new Response('',{status:200}))).catch(()=>{});
    return r.ok?r:fetch(q);
  }).catch(()=>fetch(q)));
});
''';

const _offline =
    '<!doctype html><meta name="viewport" content="width=device-width,initial-scale=1"><style>body{margin:0;min-height:100vh;display:grid;place-content:center;gap:16px;text-align:center;font:16px/1.6 Inter,sans-serif;background:#f4f8f5;color:#123;padding:24px}'
    'a,button{font:600 15px Inter,sans-serif;border:0;border-radius:99px;padding:12px 22px;background:#0f3d2e;color:#fff;text-decoration:none}@media(prefers-color-scheme:dark){body{background:#07140f;color:#e8f1ec}}</style>'
    '<head></head><h1 style="font-size:22px;margin:0">This page needs the internet</h1><p style="margin:0">Connect, then try again.</p><p><button onclick="location.reload()">Try again</button> <a href="/app/">Go home</a></p>';
