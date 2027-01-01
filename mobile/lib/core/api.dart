import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:flutter/services.dart';
import 'package:http/http.dart' as http;
import 'package:path_provider/path_provider.dart';

import 'data.dart';
import 'session.dart';

/// The website. Point a test build somewhere else with
/// `--dart-define=SITE=http://10.0.2.2:8000`.
const site = String.fromEnvironment('SITE', defaultValue: 'https://namets-web.muhammad-iliyasu2348.workers.dev');

class ApiError implements Exception {
  ApiError(this.message, [this.status = 0]);
  final String message;
  final int status;
  @override
  String toString() => message;
}

/// What to tell a person when something did not work.
String why(Object e) => e is ApiError ? e.message : 'There is no connection to NAMETS right now. Check your internet and try again.';

/// Reads the site's API. An answer comes from the phone first (the last good one,
/// or the copy packed inside the app) and is then refreshed from the site.
class Api {
  Api({http.Client? client, this.folder}) : _client = client ?? http.Client();

  final http.Client _client;
  final Directory? folder;
  final _memory = <String, dynamic>{};
  final _when = <String, DateTime>{};

  Future<Directory?> dir(String name) async {
    if (kIsWeb) return null;
    try {
      final d = Directory('${(folder ?? await getApplicationSupportDirectory()).path}/$name');
      return await d.create(recursive: true);
    } catch (_) {
      return null;
    }
  }

  String _name(String path) => base64Url.encode(utf8.encode(path)).replaceAll('=', '');

  /// A member's own pages sit in their own folder, which is emptied at sign-out.
  Future<File?> _file(String path, bool mine) async {
    final d = await dir(mine ? 'mine' : 'pages');
    final n = _name(path);
    return d == null || n.length > 180 ? null : File('${d.path}/$n.json');
  }

  Future<dynamic> saved(String path, {bool mine = false}) async {
    if (_memory.containsKey(path)) return _memory[path];
    try {
      final f = await _file(path, mine);
      if (f != null && await f.exists()) return _memory[path] = jsonDecode(await f.readAsString());
    } catch (_) {
      // A half-written file is the same as no file.
    }
    return mine ? null : await Pack.find(Pack.page(path));
  }

  bool isFresh(String path, [Duration within = const Duration(minutes: 5)]) => _when[path] != null && DateTime.now().difference(_when[path]!) < within;

  Map<String, String> _headers() => {'Accept': 'application/json', if (session.token.isNotEmpty) 'Authorization': 'Bearer ${session.token}'};

  Future<http.Response> _send(Future<http.Response> Function() go) async {
    var r = await go().timeout(const Duration(seconds: 40));
    if (r.statusCode == 401 && session.token.isNotEmpty && await session.renew()) r = await go().timeout(const Duration(seconds: 40));
    return r;
  }

  dynamic _read(http.Response r) {
    dynamic body;
    try {
      body = jsonDecode(utf8.decode(r.bodyBytes));
    } catch (_) {}
    if (r.statusCode >= 200 && r.statusCode < 300 && body != null) return body;
    final said = body is Map ? (body['detail'] ?? body['error'] ?? body['message']) : null;
    throw ApiError(
      said is String && said.isNotEmpty
          ? said
          : switch (r.statusCode) {
              401 => 'Sign in to open this.',
              403 => 'Your account cannot open this.',
              404 => 'This is no longer on the site.',
              429 => 'That was too many tries. Wait a few minutes.',
              _ => 'The site did not answer properly. Try again in a moment.',
            },
      r.statusCode,
    );
  }

  /// A fresh answer from the site. Throws when there is none.
  Future<dynamic> fresh(String path, {bool mine = false}) async {
    final r = await _send(() => _client.get(Uri.parse('$site/api/v1$path'), headers: _headers()));
    final data = _read(r);
    _memory[path] = data;
    _when[path] = DateTime.now();
    try {
      final f = await _file(path, mine);
      if (f != null) {
        final part = File('${f.path}.part');
        await part.writeAsBytes(r.bodyBytes, flush: true);
        await part.rename(f.path);
      }
    } catch (_) {
      // A full phone should not stop the page from opening.
    }
    return data;
  }

  /// Fresh when possible, else whatever the phone has.
  Future<dynamic> get(String path, {bool mine = false}) async {
    try {
      return await fresh(path, mine: mine);
    } catch (_) {
      final old = await saved(path, mine: mine);
      if (old != null) return old;
      rethrow;
    }
  }

  Future<dynamic> post(String path, [Object body = const {}]) async =>
      _read(await _send(() => _client.post(Uri.parse('$site/api/v1$path'), headers: {..._headers(), 'Content-Type': 'application/json'}, body: jsonEncode(body))));

  /// Sends one of the site's own forms: fetch its page for the cookie, then post.
  Future<void> form(String path, Map<String, Object> fields, {String? fileField, String? filePath}) async {
    final url = Uri.parse('$site$path');
    final page = await _client.get(url, headers: _headers()).timeout(const Duration(seconds: 40));
    final cookies = (page.headers['set-cookie'] ?? '').split(RegExp(r',(?=\s*[A-Za-z_]+=)')).map((c) => c.split(';').first.trim()).where((c) => c.contains('=')).toList();
    final token = cookies.where((c) => c.startsWith('csrftoken=')).map((c) => c.substring(10)).firstOrNull ?? RegExp(r'name="csrfmiddlewaretoken" value="([^"]+)"').firstMatch(page.body)?[1] ?? '';
    final r = http.MultipartRequest('POST', url)
      ..followRedirects = false
      ..headers.addAll({'Cookie': cookies.join('; '), 'X-CSRFToken': token, 'Origin': site, 'Referer': '$site$path', if (session.token.isNotEmpty) 'Authorization': 'Bearer ${session.token}'});
    fields.forEach((k, v) {
      if (v is List) {
        // A part with no file name is read as an ordinary field, so one name can come many times.
        for (final x in v) {
          r.files.add(http.MultipartFile.fromString(k, '$x'));
        }
      } else {
        r.fields[k] = '$v';
      }
    });
    if (fileField != null && filePath != null) r.files.add(await http.MultipartFile.fromPath(fileField, filePath));
    final back = await _client.send(r).timeout(const Duration(seconds: 90));
    await back.stream.drain<void>();
    if (back.statusCode == 302 || back.statusCode == 303) return;
    throw ApiError(back.statusCode == 429 ? 'That was too many tries. Wait a few minutes.' : 'Some answers were not accepted. Check each one and send again.', back.statusCode);
  }

  /// A file kept on the phone after the first time: a picture, a PDF, a recitation.
  Future<File?> file(String url, {String folder = 'files', void Function(double)? progress}) async {
    final d = await dir(folder);
    if (d == null || url.isEmpty) return null;
    final full = url.startsWith('http') ? url : '$site$url';
    final name = _name(full);
    final f = File('${d.path}/${name.length > 150 ? '${name.hashCode}_${name.substring(name.length - 120)}' : name}');
    if (await f.exists()) return f;
    if (Pack.files[url] case final packed?) {
      final d = await rootBundle.load('assets/pack/files/$packed');
      return f.writeAsBytes(d.buffer.asUint8List(d.offsetInBytes, d.lengthInBytes));
    }
    final ours = full.startsWith(site);
    final r = await _client.send(http.Request('GET', Uri.parse(full))..headers.addAll(ours ? _headers() : const {})).timeout(const Duration(seconds: 40));
    if (r.statusCode != 200) throw ApiError('This file could not be downloaded.', r.statusCode);
    final part = File('${f.path}.${DateTime.now().microsecondsSinceEpoch}.part');
    final out = part.openWrite();
    var got = 0;
    try {
      await for (final bit in r.stream.timeout(const Duration(seconds: 40))) {
        out.add(bit);
        got += bit.length;
        if (r.contentLength case final int all when all > 0) progress?.call(got / all);
      }
    } finally {
      await out.close();
    }
    return part.rename(f.path);
  }

  Future<String> text(String url) async => utf8.decode((await _client.get(Uri.parse(url)).timeout(const Duration(seconds: 40))).bodyBytes);

  Future<http.Response> raw(String url, {Map<String, String>? headers, Object? body}) => _client.post(Uri.parse(url), headers: headers, body: body).timeout(const Duration(seconds: 40));

  /// Forgets everything that belonged to the member who signed out.
  Future<void> forget() async {
    _memory.clear();
    _when.clear();
    for (final n in ['mine', 'private']) {
      try {
        await (await dir(n))?.delete(recursive: true);
      } catch (_) {}
    }
  }
}

Api api = Api();
