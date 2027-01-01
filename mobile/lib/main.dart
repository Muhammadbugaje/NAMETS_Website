import 'package:flutter/material.dart';

import 'screens/duas.dart';
import 'screens/letters.dart';
import 'screens/more.dart';
import 'screens/quran.dart';
import 'screens/today.dart';
import 'store.dart';
import 'theme.dart';

Future<void> main() async {
  WidgetsFlutterBinding.ensureInitialized();
  await store.open();
  runApp(const NametsApp());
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
    final pages = [Today(onTab: _go), const SurahList(), const LettersPage(), const DuasPage(), const MorePage()];
    return PopScope(
      canPop: _at == 0,
      onPopInvokedWithResult: (did, _) {
        if (!did) _go(0);
      },
      child: Scaffold(
        // A section is built the first time it is opened, then kept where it was left.
        body: IndexedStack(index: _at, children: [for (final (i, p) in pages.indexed) _opened.contains(i) ? p : const SizedBox.shrink()]),
        bottomNavigationBar: MediaQuery.withClampedTextScaling(
          maxScaleFactor: 1.25,
          child: NavigationBar(
            selectedIndex: _at,
            onDestinationSelected: _go,
            destinations: const [
              NavigationDestination(icon: Icon(Icons.wb_twilight_outlined), selectedIcon: Icon(Icons.wb_twilight), label: 'Today'),
              NavigationDestination(icon: Icon(Icons.menu_book_outlined), selectedIcon: Icon(Icons.menu_book), label: 'Qur’an'),
              NavigationDestination(icon: Icon(Icons.draw_outlined), selectedIcon: Icon(Icons.draw), label: 'Letters'),
              NavigationDestination(icon: Icon(Icons.front_hand_outlined), selectedIcon: Icon(Icons.front_hand), label: 'Duas'),
              NavigationDestination(icon: Icon(Icons.more_horiz), label: 'More'),
            ],
          ),
        ),
      ),
    );
  }
}
