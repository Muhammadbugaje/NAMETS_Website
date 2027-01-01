import 'dart:io';

import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;

import 'api.dart';

/// The copy of the website inside the app, for its 3D world. A web view can only
/// open it from an address, so this serves it to this phone alone. It holds
/// nothing private and only answers reading requests.
class PackedSite {
  HttpServer? _server;
  final _client = http.Client();

  static const _types = {
    'html': 'text/html; charset=utf-8',
    'js': 'text/javascript; charset=utf-8',
    'css': 'text/css; charset=utf-8',
    'json': 'application/json',
    'webp': 'image/webp',
    'svg': 'image/svg+xml',
    'glb': 'model/gltf-binary',
    'wasm': 'application/wasm',
    'woff2': 'font/woff2',
  };

  Future<String> open() async {
    final s = _server ??= await _start();
    return 'http://127.0.0.1:${s.port}';
  }

  Future<HttpServer> _start() async {
    // The same number each time keeps what the page remembered.
    final s = await HttpServer.bind(InternetAddress.loopbackIPv4, 47615).onError((_, _) => HttpServer.bind(InternetAddress.loopbackIPv4, 0));
    s.listen((r) => _answer(r).catchError((_) {}));
    return s;
  }

  Future<void> close() async {
    await _server?.close(force: true);
    _server = null;
  }

  Future<void> _answer(HttpRequest r) async {
    final out = r.response, path = Uri.decodeComponent(r.uri.path);
    try {
      if (r.method != 'GET' || path.contains('..')) {
        out.statusCode = 405;
      } else if (path.startsWith('/static/spa/')) {
        await _asset(out, 'assets/site/spa/${path.substring(12)}');
      } else if (path.startsWith('/static/images/logo/')) {
        await _asset(out, 'assets/site/spa/page/images-logo-${path.substring(20)}');
      } else if (path == '/app' || path.startsWith('/app/')) {
        await _asset(out, 'assets/site/index.html');
      } else {
        final back = await _client.get(Uri.parse('$site${r.uri}')).timeout(const Duration(seconds: 20));
        out.statusCode = back.statusCode;
        out.headers.set('Content-Type', back.headers['content-type'] ?? 'application/octet-stream');
        out.add(back.bodyBytes);
      }
    } catch (_) {
      out.statusCode = 404;
    }
    await out.close();
  }

  Future<void> _asset(HttpResponse out, String name) async {
    final d = await rootBundle.load(name);
    out.headers.set('Content-Type', _types[name.split('.').last] ?? 'application/octet-stream');
    out.headers.set('Cache-Control', name.endsWith('.html') ? 'no-store' : 'max-age=31536000');
    out.add(d.buffer.asUint8List(d.offsetInBytes, d.lengthInBytes));
  }
}

final packedSite = PackedSite();
