import 'package:flutter/material.dart';

const green = Color(0xFF14634C), gold = Color(0xFFE3B04A), ink = Color(0xFF14231C);

ThemeData look(Brightness b) {
  final dark = b == Brightness.dark;
  final c = ColorScheme.fromSeed(seedColor: green, brightness: b).copyWith(
    primary: dark ? const Color(0xFF7FD1B4) : green,
    onPrimary: dark ? const Color(0xFF05261B) : Colors.white,
    secondary: gold,
    onSecondary: const Color(0xFF33240A),
    surface: dark ? Colors.black : const Color(0xFFF5F7F4),
    onSurface: dark ? const Color(0xFFF0F4F1) : ink,
    onSurfaceVariant: dark ? const Color(0xFFAEBAB3) : const Color(0xFF55645B),
    surfaceContainer: dark ? const Color(0xFF14201A) : const Color(0xFFE9EFEA),
    surfaceContainerHigh: dark ? const Color(0xFF1B2A23) : Colors.white,
    outlineVariant: dark ? const Color(0xFF26362E) : const Color(0xFFD6DFD8),
  );
  final t = ThemeData(colorScheme: c, scaffoldBackgroundColor: c.surface);
  TextStyle head(double size) => TextStyle(fontFamily: 'Lora', fontWeight: FontWeight.w700, fontSize: size, height: 1.2, color: c.onSurface);
  return t.copyWith(
    textTheme: t.textTheme.copyWith(
      headlineMedium: head(30),
      titleLarge: head(22),
      titleMedium: TextStyle(fontSize: 17, height: 1.35, fontWeight: FontWeight.w600, color: c.onSurface),
      bodyLarge: TextStyle(fontSize: 17, height: 1.5, color: c.onSurface),
      bodyMedium: TextStyle(fontSize: 15.5, height: 1.5, color: c.onSurfaceVariant),
      bodySmall: TextStyle(fontSize: 14, height: 1.4, color: c.onSurfaceVariant),
    ),
    appBarTheme: AppBarTheme(backgroundColor: c.surface, surfaceTintColor: Colors.transparent, scrolledUnderElevation: 0, centerTitle: false, titleTextStyle: head(22), foregroundColor: c.onSurface),
    navigationBarTheme: NavigationBarThemeData(
      height: 68,
      backgroundColor: c.surfaceContainerHigh,
      surfaceTintColor: Colors.transparent,
      indicatorColor: dark ? const Color(0xFF1F4637) : const Color(0xFFD3E7DD),
      labelTextStyle: WidgetStatePropertyAll(TextStyle(fontSize: 12.5, fontWeight: FontWeight.w600, color: c.onSurface)),
    ),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(
        minimumSize: const Size(48, 50),
        textStyle: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
      ),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        minimumSize: const Size(48, 50),
        foregroundColor: c.onSurface,
        side: BorderSide(color: c.outlineVariant, width: 2),
        textStyle: const TextStyle(fontSize: 16, fontWeight: FontWeight.w700),
        shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
      ),
    ),
    dividerTheme: DividerThemeData(color: c.outlineVariant, space: 1, thickness: 1),
    listTileTheme: ListTileThemeData(
      contentPadding: const EdgeInsets.symmetric(horizontal: 20, vertical: 3),
      titleTextStyle: TextStyle(fontSize: 17, fontWeight: FontWeight.w600, color: c.onSurface),
      subtitleTextStyle: TextStyle(fontSize: 14.5, height: 1.4, color: c.onSurfaceVariant),
    ),
  );
}

extension Looks on BuildContext {
  TextTheme get type => Theme.of(this).textTheme;
  ColorScheme get ink => Theme.of(this).colorScheme;
}
