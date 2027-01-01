import 'dart:convert';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:http/http.dart' as http;
import 'package:http/testing.dart';
import 'package:namets/core/api.dart';
import 'package:namets/core/audio.dart';
import 'package:namets/core/data.dart';
import 'package:namets/core/session.dart';
import 'package:namets/core/store.dart';
import 'package:namets/main.dart';
import 'package:namets/ui/theme.dart';
import 'package:shared_preferences/shared_preferences.dart';

/// Remembers what it was asked to play and stays quiet.
class Silent extends Voice {
  final asked = <String>[];
  @override
  Future<void> run(String name, Future<void> Function() load) async {
    asked.add(name);
    on = name;
    notifyListeners();
  }

  @override
  void hush() {
    on = '';
    surah = ayah = 0;
  }
}

class Box extends Vault {
  final kept = <String, String>{};
  @override
  Future<String?> read(String k) async => kept[k];
  @override
  Future<void> write(String k, String? v) async => v == null ? kept.remove(k) : kept[k] = v;
}

/// What the site answers in a test. Without an entry the phone is offline.
final answers = <String, Object>{};
final posted = <(String, dynamic)>[];
late Directory folder;

/// A phone with the real packed content, and no connection unless [answers] has one.
void stage() {
  setUpAll(() async {
    TestWidgetsFlutterBinding.ensureInitialized();
    for (final (family, files) in const [
      ('Inter', ['Inter-400', 'Inter-500', 'Inter-600', 'Inter-700']),
      ('Merriweather', ['Merriweather-700', 'Merriweather-900']),
      ('Hafs', ['Hafs_20']),
      ('Amiri', ['Amiri-Regular']),
    ]) {
      final l = FontLoader(family);
      for (final f in files) {
        l.addFont(rootBundle.load('assets/fonts/$f.ttf'));
      }
      await l.load();
    }
    final icons = File('${Platform.environment['FLUTTER_ROOT']}/bin/cache/artifacts/material_fonts/MaterialIcons-Regular.otf');
    if (icons.existsSync()) await (FontLoader('MaterialIcons')..addFont(Future.value(ByteData.sublistView(icons.readAsBytesSync())))).load();
    await Pack.open();
  });
  setUp(() async {
    SharedPreferences.setMockInitialValues({});
    await store.open();
    session = Session(Box());
    voice = Silent();
    answers.clear();
    posted.clear();
    folder = Directory.systemTemp.createTempSync('namets');
    api = Api(
      folder: folder,
      client: MockClient((r) async {
        final key = r.url.toString().split('/api/v1').last;
        if (r.method == 'POST') posted.add((key, r.body.isEmpty ? null : jsonDecode(r.body)));
        final a = answers['${r.method} $key'] ?? answers[key];
        if (a == null) throw const SocketException('offline');
        return a is int ? http.Response('{"detail":"no"}', a) : http.Response.bytes(utf8.encode(jsonEncode(a)), 200);
      }),
    );
  });
  tearDown(() => folder.deleteSync(recursive: true));
}

/// Files and the packed content are real, so let them finish before looking.
Future<void> settle(WidgetTester t, [int rounds = 14]) async {
  for (var i = 0; i < rounds; i++) {
    await t.runAsync(() => Future.delayed(const Duration(milliseconds: 12)));
    await t.pump(const Duration(milliseconds: 90));
  }
}

Future<void> show(WidgetTester t, Widget w, {Size size = const Size(320, 640), double text = 1, double dense = 1, Brightness mode = Brightness.light}) async {
  t.view.physicalSize = size * dense;
  t.view.devicePixelRatio = dense;
  t.platformDispatcher.textScaleFactorTestValue = text;
  t.platformDispatcher.platformBrightnessTestValue = mode;
  addTearDown(t.view.reset);
  addTearDown(t.platformDispatcher.clearAllTestValues);
  await t.pumpWidget(
    w is NametsApp
        ? w
        : RepaintBoundary(
            child: MaterialApp(
              debugShowCheckedModeBanner: false,
              theme: look(mode),
              home: w is Scaffold ? w : Material(child: w),
            ),
          ),
  );
  await settle(t);
}

/// Leaves the page, so nothing of it is still ticking when the test ends.
Future<void> leave(WidgetTester t) async {
  await t.pumpWidget(const SizedBox());
  await settle(t, 4);
}
