import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

/// The pigments of an illuminated manuscript. Each part of the app keeps one.
abstract final class Pigment {
  static const night = Color(0xFF06281E);
  static const green = Color(0xFF0F3D2E);
  static const emerald = Color(0xFF14634C);
  static const gold = Color(0xFFE3B04A);
  static const lapis = Color(0xFF1B4C93);
  static const vermilion = Color(0xFFB4412A);
  static const plum = Color(0xFF6B2D5C);
  static const verdigris = Color(0xFF1F7A78);
  static const umber = Color(0xFF7A4A22);
}

ThemeData look(Brightness b) {
  final dark = b == Brightness.dark;
  final c = ColorScheme.fromSeed(seedColor: Pigment.emerald, brightness: b).copyWith(
    primary: dark ? const Color(0xFF7FD3B0) : const Color(0xFF11573F),
    onPrimary: dark ? Pigment.night : Colors.white,
    secondary: dark ? Pigment.gold : const Color(0xFF8A6010),
    onSecondary: dark ? Pigment.night : Colors.white,
    surface: dark ? const Color(0xFF071C15) : const Color(0xFFEFF4F0),
    surfaceContainerLowest: dark ? const Color(0xFF0D281E) : Colors.white,
    surfaceContainerLow: dark ? const Color(0xFF0D281E) : Colors.white,
    surfaceContainer: dark ? const Color(0xFF133328) : const Color(0xFFE0EAE3),
    surfaceContainerHigh: dark ? const Color(0xFF1A3D31) : const Color(0xFFD3E1D8),
    onSurface: dark ? const Color(0xFFEAF3EC) : const Color(0xFF0C2018),
    onSurfaceVariant: dark ? const Color(0xFFA9C2B5) : const Color(0xFF47594F),
    outline: dark ? const Color(0xFF55766A) : const Color(0xFF7C9086),
    outlineVariant: dark ? const Color(0xFF224639) : const Color(0xFFCAD8CF),
    error: dark ? const Color(0xFFFFA48F) : const Color(0xFFA8331D),
  );
  TextStyle head(double size, double height) =>
      TextStyle(fontFamily: 'Merriweather', fontWeight: FontWeight.w900, fontSize: size, height: height, letterSpacing: -.2, fontFamilyFallback: const ['Amiri'], color: c.onSurface);
  TextStyle body(double size, FontWeight w, [double height = 1.5, Color? k]) =>
      TextStyle(fontFamily: 'Inter', fontWeight: w, fontSize: size, height: height, letterSpacing: 0, fontFamilyFallback: const ['Amiri'], color: k ?? c.onSurface);
  final type = TextTheme(
    displayLarge: head(44, 1.1),
    displayMedium: head(36, 1.15),
    displaySmall: head(30, 1.2),
    headlineMedium: head(26, 1.25),
    headlineSmall: head(22, 1.3),
    titleLarge: head(19, 1.35),
    titleMedium: body(16, FontWeight.w600, 1.35),
    titleSmall: body(14.5, FontWeight.w600, 1.35),
    bodyLarge: body(16.5, FontWeight.w400, 1.6),
    bodyMedium: body(15, FontWeight.w400, 1.5),
    bodySmall: body(13.5, FontWeight.w400, 1.45, c.onSurfaceVariant),
    labelLarge: body(15, FontWeight.w600, 1.2),
    labelMedium: body(13, FontWeight.w600, 1.2),
    labelSmall: body(12, FontWeight.w500, 1.2),
  );
  return ThemeData(
    useMaterial3: true,
    brightness: b,
    colorScheme: c,
    fontFamily: 'Inter',
    fontFamilyFallback: const ['Amiri'],
    textTheme: type,
    scaffoldBackgroundColor: c.surface,
    splashFactory: InkSparkle.splashFactory,
    pageTransitionsTheme: const PageTransitionsTheme(builders: {TargetPlatform.android: _Rise(), TargetPlatform.iOS: CupertinoPageTransitionsBuilder()}),
    appBarTheme: AppBarTheme(
      backgroundColor: c.surface,
      surfaceTintColor: Colors.transparent,
      foregroundColor: c.onSurface,
      titleTextStyle: type.titleLarge,
      scrolledUnderElevation: 0,
      systemOverlayStyle: dark ? SystemUiOverlayStyle.light : SystemUiOverlayStyle.dark,
    ),
    dividerTheme: DividerThemeData(color: c.outlineVariant, space: 1, thickness: 1),
    filledButtonTheme: FilledButtonThemeData(
      style: FilledButton.styleFrom(minimumSize: const Size(64, 50), padding: const EdgeInsets.symmetric(horizontal: 22), textStyle: type.labelLarge, shape: const StadiumBorder()),
    ),
    outlinedButtonTheme: OutlinedButtonThemeData(
      style: OutlinedButton.styleFrom(
        minimumSize: const Size(64, 50),
        padding: const EdgeInsets.symmetric(horizontal: 20),
        textStyle: type.labelLarge,
        foregroundColor: c.onSurface,
        side: BorderSide(color: c.outline),
        shape: const StadiumBorder(),
      ),
    ),
    textButtonTheme: TextButtonThemeData(
      style: TextButton.styleFrom(minimumSize: const Size(48, 44), textStyle: type.labelLarge, foregroundColor: c.primary),
    ),
    inputDecorationTheme: InputDecorationTheme(
      filled: true,
      fillColor: c.surfaceContainerLowest,
      contentPadding: const EdgeInsets.symmetric(horizontal: 16, vertical: 15),
      border: OutlineInputBorder(
        borderRadius: BorderRadius.circular(14),
        borderSide: BorderSide(color: c.outlineVariant),
      ),
      enabledBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(14),
        borderSide: BorderSide(color: c.outlineVariant),
      ),
      focusedBorder: OutlineInputBorder(
        borderRadius: BorderRadius.circular(14),
        borderSide: BorderSide(color: c.primary, width: 2),
      ),
      labelStyle: body(15, FontWeight.w400, 1.3, c.onSurfaceVariant),
      hintStyle: body(15, FontWeight.w400, 1.3, c.onSurfaceVariant),
    ),
    bottomSheetTheme: BottomSheetThemeData(
      backgroundColor: c.surface,
      surfaceTintColor: Colors.transparent,
      showDragHandle: true,
      shape: const RoundedRectangleBorder(borderRadius: BorderRadius.vertical(top: Radius.circular(28))),
    ),
    snackBarTheme: SnackBarThemeData(
      behavior: SnackBarBehavior.floating,
      backgroundColor: dark ? const Color(0xFFDCEBE2) : Pigment.green,
      contentTextStyle: body(15, FontWeight.w500, 1.4, dark ? Pigment.night : Colors.white),
      shape: RoundedRectangleBorder(borderRadius: BorderRadius.circular(14)),
    ),
    progressIndicatorTheme: ProgressIndicatorThemeData(color: c.secondary, linearTrackColor: c.surfaceContainer, linearMinHeight: 6),
  );
}

/// A new page lifts into place over the one below. With animations off it just appears.
class _Rise extends PageTransitionsBuilder {
  const _Rise();
  @override
  Duration get transitionDuration => const Duration(milliseconds: 320);
  @override
  Widget buildTransitions<T>(PageRoute<T> route, BuildContext context, Animation<double> a, Animation<double> b, Widget child) {
    if (MediaQuery.disableAnimationsOf(context)) return child;
    final on = CurvedAnimation(parent: a, curve: Curves.easeOutCubic, reverseCurve: Curves.easeInCubic);
    return FadeTransition(
      opacity: CurvedAnimation(parent: a, curve: const Interval(0, .6), reverseCurve: const Interval(.3, 1)),
      child: SlideTransition(
        position: Tween(begin: const Offset(0, .07), end: Offset.zero).animate(on),
        child: ScaleTransition(
          scale: Tween(begin: 1.0, end: .97).animate(CurvedAnimation(parent: b, curve: Curves.easeOut)),
          child: child,
        ),
      ),
    );
  }
}

extension Looks on BuildContext {
  TextTheme get type => Theme.of(this).textTheme;
  ColorScheme get ink => Theme.of(this).colorScheme;
  bool get dark => Theme.of(this).brightness == Brightness.dark;
  bool get still => MediaQuery.disableAnimationsOf(this);
  Future<T?> open<T>(Widget page) => Navigator.of(this).push<T>(MaterialPageRoute(builder: (_) => page));
  void say(String text) => ScaffoldMessenger.of(this)
    ..hideCurrentSnackBar()
    ..showSnackBar(SnackBar(content: Text(text)));
}

/// A pigment made light enough to read as text on the dark ground.
Color onGround(BuildContext context, Color p) => context.dark ? Color.lerp(p, Colors.white, .52)! : p;
