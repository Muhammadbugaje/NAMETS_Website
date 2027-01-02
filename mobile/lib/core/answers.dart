import 'dart:convert';
import 'dart:typed_data';

typedef _Load = Future<Uint8List?> Function(String asset);

/// Answers the website's own questions from the content inside the app, in the
/// same words the live site would use.
class Answers {
  Answers(this._load);
  final _Load _load;
  final _kept = <String, dynamic>{};

  Future<dynamic> _json(String name) async {
    if (_kept.containsKey(name)) return _kept[name];
    final b = await _load('assets/pack/$name.json');
    if (b == null) return null;
    final v = jsonDecode(utf8.decode(b));
    if (_kept.length > 90) _kept.remove(_kept.keys.first);
    return _kept[name] = v;
  }

  /// The same rule as `name_of` in tool/pack.py.
  static String nameOf(String path) => 'api/${path.toLowerCase().replaceAll(RegExp(r'[^a-z0-9]+'), '_').replaceAll(RegExp(r'^_+|_+$'), '')}';

  /// Words that do not change: the phone never asks the site for them.
  static bool fixed(String path) => RegExp(r'^/islam/(quran/(surahs/\d+|ayah/|search)|hadith/collections/|duas$|tajweed/lesson$)').hasMatch(path);

  /// Lessons and lists that change now and then.
  static bool lessons(String path) => RegExp(r'^/islam/(modules|units|learn|tajweed$|tajweed/letters|quran/(surahs|editions|reciters)$|hadith/collections$|duas/categories)').hasMatch(path);

  static String _s(Object? v) => v == null ? '' : '$v';
  static int _i(Object? v, [int or = 0]) => int.tryParse(_s(v)) ?? or;
  static List<int> _out(Object v) => utf8.encode(jsonEncode(v));

  Future<List<int>?> find(String path, Map<String, String> q) async {
    final v = await _find(path.length > 1 && path.endsWith('/') ? path.substring(0, path.length - 1) : path, q);
    return v == null ? null : _out(v as Object);
  }

  Future<dynamic> _find(String path, Map<String, String> q) async {
    final p = path.split('/').skip(1).toList();
    if (p.length == 4 && path.startsWith('/islam/quran/surahs/')) return _surah(_i(p[3]), q);
    if (p.length == 5 && path.startsWith('/islam/quran/ayah/')) return _ayah(_i(p[3]), _i(p[4]));
    if (path == '/islam/quran/search') return _quranSearch(_s(q['q']).trim(), _i(q['limit'], 20), _i(q['offset']));
    if (path.startsWith('/islam/hadith/collections/')) return _hadith(Uri.decodeComponent(p[3]), p.length > 4 ? p[4] : '', q);
    if (path == '/islam/duas') return _duas(q);
    if (path == '/islam/tajweed/lesson') return ((await _json('tajweed/${_i(q['seed']) % 3}')) as Map?)?[q['key']];
    if (path == '/events' && q['when'] != null) return _events(q['when']!);
    // A search or a filter the pack does not hold is for the live site.
    if (q.entries.any((e) => e.value.isNotEmpty && e.value != '0' && !(e.key == 'sort' && e.value == 'title') && e.key != 'limit')) return null;
    return _json(nameOf(path));
  }

  Future<dynamic> _events(String when) async {
    final d = await _json(nameOf('/events')) as Map?;
    if (d == null) return null;
    final now = DateTime.now().toUtc();
    final rows = [
      for (final e in d['results'] as List)
        if ((DateTime.tryParse(_s(e['end_datetime'] ?? e['start_datetime']))?.toUtc().isBefore(now) ?? false) == (when == 'past')) e,
    ];
    int by(dynamic a, dynamic b) => _s(a['start_datetime']).compareTo(_s(b['start_datetime']));
    rows.sort(when == 'past' ? (a, b) => by(b, a) : by);
    return {'count': rows.length, 'results': rows};
  }

  // ------------------------------------------------------------- the Qur'an
  static const _names = {'en.saheeh': 'Saheeh International', 'en.rwwad': 'English — Rwwad (QuranEnc)'};

  static Map _verse(Map a, Iterable<String> want, {String? tafsir}) => {
    for (final k in const ['surah', 'number', 'global', 'text_uthmani', 'juz', 'page', 'sajda']) k: a[k],
    'translations': [
      for (final e in want)
        if (_s(a['tr'][e]).isNotEmpty) {'edition': e, 'name': _names[e] ?? e, 'language': 'en', 'text': a['tr'][e]},
    ],
    if (tafsir != null)
      'tafsirs': [
        if (_s(a['tf']).isNotEmpty) {'edition': 'ar.muyassar', 'name': 'Tafsir al-Muyassar', 'text': a['tf']},
      ],
  };

  Future<dynamic> _surah(int n, Map<String, String> q) async {
    if (n < 1 || n > 114) return null;
    final d = await _json('quran/$n') as Map?;
    if (d == null) return null;
    final want = [for (final e in (q['translations'] ?? 'en.saheeh').split(',')) if (e.trim().isNotEmpty) e.trim()];
    if (want.any((e) => !_names.containsKey(e)) || !const {'', 'ar.muyassar'}.contains(q['tafsir'] ?? '')) return null;
    final t = _s(q['tafsir']).isEmpty ? null : q['tafsir'];
    return {...d, 'ayahs': [for (final a in d['ayahs'] as List) _verse(a as Map, want, tafsir: t)]};
  }

  Future<dynamic> _ayah(int s, int n) async {
    final d = s < 1 || s > 114 ? null : await _json('quran/$s') as Map?;
    final a = (d?['ayahs'] as List?)?.cast<Map>().where((a) => a['number'] == n).firstOrNull;
    return a == null ? null : _verse(a, _names.keys, tafsir: 'ar.muyassar');
  }

  /// The same as `strip_arabic` on the site: letters only, with one form of alif.
  static String bare(String s) => s
      .replaceAll(RegExp('[\u0610-\u061a\u064b-\u065f\u0670\u06d6-\u06ed\u0640]'), '')
      .replaceAll(RegExp('[\u0622\u0623\u0625\u0671]'), '\u0627')
      .replaceAll('\u0649', '\u064a')
      .replaceAll('\u0629', '\u0647');

  Future<dynamic> _quranSearch(String q, int limit, int offset) async {
    final all = await _json('quran/search') as List?;
    final surahs = ((await _json(nameOf('/islam/quran/surahs'))) as Map?)?['results'] as List?;
    if (all == null || surahs == null) return null;
    if (q.length < 2) return {'count': 0, 'results': []};
    final low = q.toLowerCase(), ar = RegExp('[\u0600-\u06ff]').hasMatch(q) ? bare(q) : '';
    final hit = [
      for (final a in all)
        if (ar.isNotEmpty ? bare(a[2] as String).contains(ar) : (a[3] as String).toLowerCase().contains(low)) a,
    ];
    return {
      'count': hit.length,
      'results': [
        for (final a in hit.skip(offset).take(limit.clamp(1, 50))) {'surah': a[0], 'surah_name': surahs[(a[0] as int) - 1]['name_en'], 'number': a[1], 'text_uthmani': a[2]},
      ],
    };
  }

  /// Which ayah a recitation address is, when it is the reciter inside the app.
  Future<int?> ayahOf(Uri u) async {
    final one = RegExp(r'/ar\.alafasy/(\d+)\.mp3$').firstMatch(u.path);
    if (one != null) return int.parse(one[1]!);
    final two = RegExp(r'/Alafasy_\d+kbps/(\d{3})(\d{3})\.mp3$').firstMatch(u.path);
    if (two == null) return null;
    final surahs = ((await _json(nameOf('/islam/quran/surahs'))) as Map?)?['results'] as List?;
    final s = int.parse(two[1]!), a = int.parse(two[2]!);
    if (surahs == null || s < 1 || s > 114 || a < 1) return null;
    return surahs.take(s - 1).fold<int>(0, (n, x) => n + _i(x['verses_count'])) + a;
  }

  // ------------------------------------------------------------- hadith
  Future<Map?> _book(String slug) async => ((await _json('hadith/index')) as List?)?.cast<Map>().where((c) => c['slug'] == slug).firstOrNull;
  Future<List> _rows(Map c, int part) async => (await _json('hadith/${c['key']}_$part')) as List? ?? const [];

  Map _one(Map c, Map h) {
    final chapter = (c['chapters'] as List).where((x) => x[0] == h['c']).firstOrNull as List?, p = h['p'] as List? ?? const ['', '', '', '', '', ''];
    return {
      'id': h['n'], 'collection': c['slug'], 'collection_name': c['name_en'], 'number': h['n'], 'chapter': chapter?[1] ?? '', 'chapter_number': h['c'], 'chapter_title_ar': chapter?[2] ?? '', //
      'arabic': h['a'], 'translation': h['e'], 'grade': h['g'], 'graded_by': '', 'is_publishable': h['x'] != 1, 'source_url': '', 'narrator': h['b'], //
      'isnad_ar': p[0], 'matn_ar': p[1], 'post_ar': p[2], 'isnad_en': p[3], 'matn_en': p[4], 'post_en': p[5],
    };
  }

  Future<dynamic> _hadith(String slug, String more, Map<String, String> q) async {
    final c = await _book(slug);
    if (c == null) return null;
    final count = c['count'] as int, parts = (count + 199) ~/ 200;
    if (more == 'chapters') {
      return {
        'results': [for (final x in c['chapters'] as List) {'number': x[0], 'title_en': x[1], 'title_ar': x[2]}],
      };
    }
    if (more.isNotEmpty) {
      final n = int.tryParse(more);
      if (n == null) return null;
      Map? was;
      // Numbers climb but may skip, so start near where the number should be.
      for (var i = 0; i < parts; i++) {
        final rows = await _rows(c, i);
        if (rows.isEmpty || (rows.last['n'] as int) < n) {
          was = rows.isEmpty ? was : rows.last as Map;
          continue;
        }
        final at = rows.indexWhere((h) => h['n'] == n);
        if (at < 0) return null;
        final next = at + 1 < rows.length ? rows[at + 1] : (i + 1 < parts ? (await _rows(c, i + 1)).firstOrNull : null);
        return {..._one(c, rows[at] as Map), 'prev_number': (at > 0 ? rows[at - 1] : was)?['n'], 'next_number': next?['n']};
      }
      return null;
    }
    final size = _i(q['per_page'], 25).clamp(1, 50), page = _i(q['page'], 1).clamp(1, 1 << 20), chapter = _i(q['chapter']), word = _s(q['q']);
    final from = (page - 1) * size;
    Map answer(int total, Iterable rows) => {
      'count': total, 'page': page, 'per_page': size, 'pages': (total + size - 1) ~/ size, //
      'results': [for (final h in rows) _one(c, h as Map)],
    };
    if (chapter == 0 && word.isEmpty) {
      final rows = [for (var i = from ~/ 200; i <= (from + size) ~/ 200 && i < parts; i++) ...await _rows(c, i)];
      return answer(count, rows.skip(from % 200).take(size));
    }
    final low = word.toLowerCase(), hit = <dynamic>[];
    for (var i = 0; i < parts; i++) {
      // Reading a whole collection must not fill the memory with it.
      final b = _kept['hadith/${c['key']}_$i'] ?? jsonDecode(utf8.decode(await _load('assets/pack/hadith/${c['key']}_$i.json') ?? _none));
      hit.addAll((b as List).where((h) => (chapter == 0 || h['c'] == chapter) && (word.isEmpty || _s(h['e']).toLowerCase().contains(low) || _s(h['a']).contains(word))));
    }
    return answer(hit.length, hit.skip(from).take(size));
  }

  static final _none = Uint8List.fromList(const [91, 93]);

  // ------------------------------------------------------------- duas
  Future<dynamic> _duas(Map<String, String> q) async {
    final all = await _json('duas') as List?;
    if (all == null) return null;
    final kind = _s(q['category']), word = _s(q['q']).trim().toLowerCase();
    final hit = [
      for (final d in all)
        if ((kind.isEmpty || d['category'] == kind) && (word.isEmpty || ['title', 'translation', 'arabic'].any((k) => _s(d[k]).toLowerCase().contains(word)))) d,
    ];
    return {'count': hit.length, 'results': hit.skip(_i(q['offset'])).take(_i(q['limit'], 50).clamp(1, 200)).toList()};
  }
}
