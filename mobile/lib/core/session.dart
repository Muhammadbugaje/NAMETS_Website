import 'dart:convert';

import 'package:flutter/foundation.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

import 'api.dart';
import 'data.dart';

/// Where the sign-in is kept. Tests put a plain map here.
class Vault {
  const Vault();
  static const _box = FlutterSecureStorage(aOptions: AndroidOptions(encryptedSharedPreferences: true));
  Future<String?> read(String k) => _box.read(key: k);
  Future<void> write(String k, String? v) => v == null ? _box.delete(key: k) : _box.write(key: k, value: v);
}

/// Who is signed in. The website accepts two kinds of sign-in, and so does this.
class Session extends ChangeNotifier {
  Session([this.vault = const Vault()]);
  final Vault vault;

  String token = '';
  String _renew = '';
  Map me = const {};

  bool get on => token.isNotEmpty;
  Map get rights => me.m('rights');

  Future<void> open() async {
    try {
      token = await vault.read('token') ?? '';
      _renew = await vault.read('renew') ?? '';
      me = jsonDecode(await vault.read('me') ?? '{}') as Map;
    } catch (_) {
      token = _renew = '';
      me = const {};
    }
  }

  Future<void> _keep() async {
    try {
      await vault.write('token', token.isEmpty ? null : token);
      await vault.write('renew', _renew.isEmpty ? null : _renew);
      await vault.write('me', on ? jsonEncode(me) : null);
    } catch (e) {
      debugPrint('The sign-in could not be kept on this phone: $e');
    }
  }

  /// The public settings the website itself sends to every visitor.
  Future<(String, String)?> _supabase() async {
    try {
      final page = await api.text('$site/app/');
      String? pick(String k) => RegExp('$k: "([^"]+)"').firstMatch(page)?[1];
      final url = pick('supabaseUrl'), key = pick('supabaseAnonKey');
      return url == null || key == null ? null : (url, key);
    } catch (_) {
      return null;
    }
  }

  Future<bool> _ask((String, String) at, String kind, Map body) async {
    final r = await api.raw('${at.$1}/auth/v1/token?grant_type=$kind', headers: {'apikey': at.$2, 'Content-Type': 'application/json'}, body: jsonEncode(body));
    if (r.statusCode != 200) return false;
    final d = jsonDecode(r.body) as Map;
    if (d.s('access_token').isEmpty) return false;
    token = d.s('access_token');
    _renew = d.s('refresh_token');
    return true;
  }

  Future<void> signIn(String email, String password) async {
    final at = await _supabase();
    var ok = false;
    if (at != null) {
      try {
        ok = await _ask(at, 'password', {'email': email, 'password': password});
      } catch (_) {}
    }
    if (!ok) {
      final d = await api.post('/auth/login', {'email': email, 'password': password}) as Map;
      token = d.s('token');
      _renew = '';
    }
    try {
      await refresh();
    } catch (_) {
      await signOut();
      rethrow;
    }
  }

  Future<void> register(String name, String email, String password) async {
    final d = await api.post('/auth/register', {'name': name, 'email': email, 'password': password, 'terms': true}) as Map;
    token = d.s('token');
    _renew = '';
    await refresh();
  }

  /// Reads the member again, with what they are allowed to do.
  Future<void> refresh() async {
    final who = await api.fresh('/me', mine: true) as Map;
    Map rights = const {};
    try {
      rights = (await api.fresh('/workspace/profile', mine: true) as Map).m('profile');
    } catch (_) {}
    me = {...who, 'rights': rights};
    await _keep();
    notifyListeners();
  }

  Future<bool>? _busy;
  Future<bool> renew() => _busy ??= _renewNow().whenComplete(() => _busy = null);
  Future<bool> _renewNow() async {
    if (_renew.isEmpty) return false;
    final at = await _supabase();
    if (at == null) return false;
    try {
      if (!await _ask(at, 'refresh_token', {'refresh_token': _renew})) return false;
      await _keep();
      return true;
    } catch (_) {
      return false;
    }
  }

  Future<void> signOut() async {
    token = _renew = '';
    me = const {};
    await api.forget();
    await _keep();
    notifyListeners();
  }
}

Session session = Session();
