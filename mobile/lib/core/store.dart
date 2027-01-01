import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// What the reader has chosen and where they stopped. Kept on the phone only.
class Store extends ChangeNotifier {
  late SharedPreferences _p;

  Future<void> open() async => _p = await SharedPreferences.getInstance();

  void _save(Future<bool> write) {
    write.ignore();
    notifyListeners();
  }

  ThemeMode get theme => ThemeMode.values.asNameMap()[_p.getString('theme')] ?? ThemeMode.system;
  set theme(ThemeMode v) => _save(_p.setString('theme', v.name));

  bool flag(String k, [bool or = false]) => _p.getBool(k) ?? or;
  void setFlag(String k, bool v) => _save(_p.setBool(k, v));
  String word(String k, [String or = '']) => _p.getString(k) ?? or;
  void setWord(String k, String v) => _save(_p.setString(k, v));
  double number(String k, double or) => _p.getDouble(k) ?? or;
  void setNumber(String k, double v) => _save(_p.setDouble(k, v));

  /// A list of names that go in and out: bookmarks, kept duas, letters known.
  List<String> list(String k) => _p.getStringList(k) ?? const [];
  bool has(String k, Object v) => list(k).contains('$v');
  void flip(String k, Object v) => _save(_p.setStringList(k, has(k, v) ? (list(k).toList()..remove('$v')) : [...list(k), '$v']));
  void add(String k, Object v) => has(k, v) ? null : flip(k, v);

  Map<String, dynamic> map(String k) {
    try {
      return jsonDecode(_p.getString(k) ?? '{}') as Map<String, dynamic>;
    } catch (_) {
      return {};
    }
  }

  void put(String k, String field, Object? v) => _save(_p.setString(k, jsonEncode(map(k)..[field] = v)));

  /// Surah and ayah last read, or null.
  (int, int)? get place {
    final v = word('place').split(':').map(int.tryParse).toList();
    return v.length == 2 && v[0] != null && v[1] != null ? (v[0]!, v[1]!) : null;
  }

  set place((int, int)? v) => setWord('place', '${v!.$1}:${v.$2}');

  /// Stars for each tajweed lesson done on this phone without an account.
  Map<String, int> get tajweed => {for (final e in map('tajweed').entries) e.key: (e.value as num).toInt()};
  void tajweedDone(String key, int stars) => put('tajweed', key, stars > (tajweed[key] ?? 0) ? stars : tajweed[key] ?? stars);
}

final store = Store();
