import 'package:flutter/material.dart';

import 'core/audio.dart';
import 'core/data.dart';
import 'core/session.dart';
import 'core/store.dart';
import 'screens/campus.dart';
import 'screens/home.dart';
import 'screens/learn.dart';
import 'screens/me.dart';
import 'screens/quran.dart';
import 'ui/theme.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await Future.wait([store.open(), session.open(), Pack.open()]);
  runApp(const NametsApp());
  if (session.on) session.refresh().ignore();
}

class NametsApp extends StatelessWidget {
  const NametsApp({super.key});
  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: store,
    builder: (context, _) => MaterialApp(title: 'NAMETS', debugShowCheckedModeBanner: false, theme: look(Brightness.light), darkTheme: look(Brightness.dark), themeMode: store.theme, home: const Shell()),
  );
}

class Shell extends StatefulWidget {
  const Shell({super.key});
  @override
  State<Shell> createState() => _ShellState();
}

class _ShellState extends State<Shell> {
  int _at = 0;
  final _opened = {0};

  void _go(int i) => setState(() {
    _at = i;
    _opened.add(i);
  });

  @override
  Widget build(BuildContext context) {
    final pages = [Home(onTab: _go), const QuranHome(), const LearnHome(), const CampusPage(), const MePage()];
    return PopScope(
      canPop: _at == 0,
      onPopInvokedWithResult: (did, _) => did ? null : _go(0),
      child: Scaffold(
        // A section is built the first time it is opened, then kept where it was left.
        body: IndexedStack(
          index: _at,
          children: [for (final (i, p) in pages.indexed) TickerMode(enabled: i == _at, child: _opened.contains(i) ? p : const SizedBox.shrink())],
        ),
        bottomNavigationBar: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Playing(),
            MediaQuery.withClampedTextScaling(
              maxScaleFactor: 1.2,
              child: NavigationBar(
                selectedIndex: _at,
                onDestinationSelected: _go,
                destinations: const [
                  NavigationDestination(icon: Icon(Icons.wb_twilight_outlined), selectedIcon: Icon(Icons.wb_twilight), label: 'Home'),
                  NavigationDestination(icon: Icon(Icons.menu_book_outlined), selectedIcon: Icon(Icons.menu_book), label: 'Qur’an'),
                  NavigationDestination(icon: Icon(Icons.local_library_outlined), selectedIcon: Icon(Icons.local_library), label: 'Learn'),
                  NavigationDestination(icon: Icon(Icons.mosque_outlined), selectedIcon: Icon(Icons.mosque), label: 'Campus'),
                  NavigationDestination(icon: Icon(Icons.person_outline_rounded), selectedIcon: Icon(Icons.person_rounded), label: 'Me'),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

/// The recitation that is still playing after its page was left.
class Playing extends StatelessWidget {
  const Playing({super.key});
  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: voice,
    builder: (context, _) => voice.surah == 0
        ? const SizedBox.shrink()
        : Material(
            color: Pigment.green,
            child: ListTile(
              dense: true,
              iconColor: Colors.white,
              textColor: Colors.white,
              leading: const Icon(Icons.graphic_eq_rounded),
              title: const Text('The recitation is still playing'),
              onTap: () => context.open(Reader(voice.surah, from: voice.ayah)),
              trailing: IconButton(tooltip: 'Stop', onPressed: voice.hush, icon: const Icon(Icons.stop_rounded)),
            ),
          ),
  );
}
