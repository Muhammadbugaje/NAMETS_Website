import 'dart:convert';

import 'package:flutter/services.dart';

/// Reads the loose maps the site answers with, without a cast on every line.
extension Loose on Map {
  String s(String k) => this[k] == null ? '' : '${this[k]}';
  int i(String k) => this[k] is num ? (this[k] as num).toInt() : int.tryParse(s(k)) ?? 0;
  bool b(String k) => this[k] == true;
  List l(String k) => this[k] is List ? this[k] as List : const [];
  Map m(String k) => this[k] is Map ? this[k] as Map : const {};
}

List<Map> rows(Object? v) => [
  for (final x in v is Map ? v.l('results') : (v is List ? v : const []))
    if (x is Map) x,
];

/// The content that ships inside the app. `tool/pack.py` writes it.
class Pack {
  static final _kept = <String, dynamic>{};

  static Future<dynamic> json(String name) async {
    if (_kept.containsKey(name)) return _kept[name];
    final d = await rootBundle.load('assets/pack/$name.json');
    final v = jsonDecode(utf8.decode(d.buffer.asUint8List(d.offsetInBytes, d.lengthInBytes)));
    if (_kept.length > 60) _kept.remove(_kept.keys.first);
    return _kept[name] = v;
  }

  static Future<dynamic> find(String name) async {
    try {
      return await json(name);
    } catch (_) {
      return null;
    }
  }

  /// The same rule as `name_of` in tool/pack.py.
  static String page(String path) => 'api/${path.toLowerCase().replaceAll(RegExp(r'[^a-z0-9]+'), '_').replaceAll(RegExp(r'^_+|_+$'), '')}';

  /// Pictures of the live pages that were packed: address to file name.
  static Map images = const {};

  /// Documents that were packed: address to file name.
  static Map files = const {};
  static Set<int> recited = const {};

  /// Reciters with an address of their own.
  static Map<String, String> reciters = const {};

  static Future<void> open() async {
    images = (await find('images')) as Map? ?? const {};
    files = (await find('files')) as Map? ?? const {};
    recited = {for (final n in (await find('recited')) as List? ?? const []) n as int};
    reciters = {for (final r in rows(await find(page('/islam/quran/reciters')))) r.s('id'): r.s('template')};
  }
}

final _tag = RegExp(r'<[^>]+>'), _gap = RegExp(r'\n{3,}');

/// Plain words from the small amount of HTML that announcements are written in.
String plain(String html) => html
    .replaceAll(RegExp(r'<(script|style)[^>]*>.*?</\1>', dotAll: true), '')
    .replaceAll(RegExp(r'<br\s*/?>|</(p|div|h\d|li|tr)>', caseSensitive: false), '\n')
    .replaceAll(RegExp(r'<li[^>]*>', caseSensitive: false), '•  ')
    .replaceAll(_tag, '')
    .replaceAll('&nbsp;', ' ')
    .replaceAll('&amp;', '&')
    .replaceAll('&lt;', '<')
    .replaceAll('&gt;', '>')
    .replaceAll('&quot;', '"')
    .replaceAll(RegExp('&#39;|&rsquo;|&lsquo;'), '’')
    .replaceAll(RegExp('&ndash;|&mdash;'), '–')
    .replaceAll('\r', '')
    .split('\n')
    .map((l) => l.trim())
    .join('\n')
    .replaceAll(_gap, '\n\n')
    .trim();

String money(Object? v) {
  final n = double.tryParse('$v') ?? 0;
  if (n == 0) return 'Free';
  return '₦${n.round().toString().replaceAllMapped(RegExp(r'(\d)(?=(\d{3})+$)'), (m) => '${m[1]},')}';
}

String count(num n, String one, [String? many]) => '$n ${n == 1 ? one : many ?? '${one}s'}';
String length(num minutes) => minutes < 60 ? '$minutes min' : '${(minutes / 6).round() / 10} hours'.replaceAll('.0 ', ' ');
