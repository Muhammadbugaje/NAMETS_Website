import 'dart:convert';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:http/http.dart' as http;
import 'package:path_provider/path_provider.dart';

/// The website. Point a test build somewhere else with
/// `--dart-define=SITE=http://10.0.2.2:8000`.
const site = String.fromEnvironment('SITE', defaultValue: 'https://namets-web.muhammad-iliyasu2348.workers.dev');

/// Reads the site's public API and keeps the last good answer on the phone,
/// so a page that was opened once opens again without a connection.
class Api {
  Api({http.Client? client, this.folder}) : _client = client ?? http.Client();

  final http.Client _client;
  final Directory? folder;
  final Map<String, dynamic> _memory = {};

  Future<File?> _file(String path) async {
    if (kIsWeb) return null;
    final root = folder ?? Directory('${(await getApplicationSupportDirectory()).path}/api');
    await root.create(recursive: true);
    return File('${root.path}/${base64Url.encode(utf8.encode(path)).replaceAll('=', '')}.json');
  }

  /// What was saved last time, or null.
  Future<dynamic> saved(String path) async {
    if (_memory.containsKey(path)) return _memory[path];
    try {
      final f = await _file(path);
      if (f != null && await f.exists()) return _memory[path] = jsonDecode(await f.readAsString());
    } catch (_) {
      // A half-written file is the same as no file.
    }
    return null;
  }

  /// A fresh answer from the site. Throws when there is none.
  Future<dynamic> fresh(String path) async {
    final r = await _client.get(Uri.parse('$site/api/v1$path'), headers: {'Accept': 'application/json'}).timeout(const Duration(seconds: 30));
    if (r.statusCode != 200) throw HttpException('${r.statusCode}');
    final text = utf8.decode(r.bodyBytes);
    final data = jsonDecode(text);
    _memory[path] = data;
    try {
      final f = await _file(path);
      if (f != null) {
        final part = File('${f.path}.part');
        await part.writeAsString(text, flush: true);
        await part.rename(f.path);
      }
    } catch (_) {
      // A full phone should not stop the page from opening.
    }
    return data;
  }
}

Api api = Api();

/// Pictures come back either as a full address or as a path on the site.
String picture(String? url) => url == null || url.isEmpty ? '' : (url.startsWith('http') ? url : '$site$url');
