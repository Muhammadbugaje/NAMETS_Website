import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:path_provider/path_provider.dart';

import 'core/site.dart';
import 'pages/web.dart';

const green = Color(0xff0f3d2e), gold = Color(0xffc8a951);

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  SystemChrome.setEnabledSystemUIMode(SystemUiMode.edgeToEdge);
  final site = AppSite(load: packed, folder: await getApplicationSupportDirectory(), version: '3.1.0');
  runApp(NametsApp(site));
}

/// A file that came with the app, or null when there is none with that name.
Future<Uint8List?> packed(String name) async {
  try {
    final b = await rootBundle.load(name);
    return b.buffer.asUint8List(b.offsetInBytes, b.lengthInBytes);
  } catch (_) {
    return null;
  }
}

class NametsApp extends StatelessWidget {
  const NametsApp(this.site, {super.key});
  final AppSite site;

  static ThemeData _look(Brightness b) => ThemeData(
    colorScheme: ColorScheme.fromSeed(seedColor: green, brightness: b),
    scaffoldBackgroundColor: b == Brightness.dark ? const Color(0xff0d1210) : const Color(0xfff5f7f5),
  );

  @override
  Widget build(BuildContext context) => MaterialApp(title: 'NAMETS', debugShowCheckedModeBanner: false, theme: _look(Brightness.light), darkTheme: _look(Brightness.dark), home: WebHome(site));
}
