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

  /// Size of the Qur'an text. 1 is the normal size.
  double get arabic => _p.getDouble('arabic') ?? 1;
  set arabic(double v) => _save(_p.setDouble('arabic', v));

  bool get translation => _p.getBool('translation') ?? true;
  set translation(bool v) => _save(_p.setBool('translation', v));

  String get reciter => _p.getString('reciter') ?? 'ar.alafasy';
  set reciter(String v) => _save(_p.setString('reciter', v));

  /// Surah and ayah last read, or null.
  (int, int)? get place {
    final v = _p.getString('place')?.split(':').map(int.tryParse).toList();
    return v != null && v.length == 2 && v[0] != null && v[1] != null ? (v[0]!, v[1]!) : null;
  }

  set place((int, int)? v) => _save(_p.setString('place', '${v!.$1}:${v.$2}'));

  List<String> get known => _p.getStringList('letters') ?? const [];
  void know(String letter) => _flip('letters', known, letter);

  List<String> get kept => _p.getStringList('duas') ?? const [];
  void keep(int dua) => _flip('duas', kept, '$dua');

  void _flip(String key, List<String> now, String v) => _save(_p.setStringList(key, now.contains(v) ? (now.toList()..remove(v)) : [...now, v]));
}

final store = Store();
