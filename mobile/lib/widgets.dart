import 'package:flutter/material.dart';
import 'package:url_launcher/url_launcher.dart';

import 'api.dart';
import 'audio.dart';
import 'theme.dart';

/// Shows a saved answer at once, then the fresh one when it arrives.
class Load extends StatefulWidget {
  const Load(this.path, this.build, {super.key, this.quiet = false});
  final String path;
  final Widget Function(BuildContext, dynamic) build;

  /// For a small part of a bigger page: shows nothing until there is something to show.
  final bool quiet;

  @override
  State<Load> createState() => LoadState();
}

class LoadState extends State<Load> {
  dynamic _data;
  bool _failed = false;

  @override
  void initState() {
    super.initState();
    _start();
  }

  @override
  void didUpdateWidget(Load oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.path != widget.path) {
      _data = null;
      _start();
    }
  }

  Future<void> _start() async {
    final path = widget.path;
    final old = await api.saved(path);
    if (!mounted || path != widget.path) return;
    if (old != null) setState(() => _data = old);
    await refresh();
  }

  Future<void> refresh() async {
    final path = widget.path;
    if (_failed) setState(() => _failed = false);
    try {
      final d = await api.fresh(path);
      if (mounted && path == widget.path) setState(() => _data = d);
    } catch (_) {
      if (mounted && path == widget.path) setState(() => _failed = true);
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_data != null) return widget.build(context, _data);
    if (widget.quiet) return const SizedBox.shrink();
    return Center(
      child: Padding(
        padding: const EdgeInsets.all(32),
        child: _failed
            ? Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Text('This did not load. Check your connection.', style: context.type.bodyLarge, textAlign: TextAlign.center),
                  const SizedBox(height: 16),
                  FilledButton(onPressed: refresh, child: const Text('Try again')),
                ],
              )
            : const CircularProgressIndicator(),
      ),
    );
  }
}

/// Arabic text. Qur'an text uses the Madinah mushaf font; everything else uses Amiri.
class Arabic extends StatelessWidget {
  const Arabic(this.text, {super.key, this.size = 28, this.quran = false, this.color, this.align, this.mark, this.height});
  final String text;
  final double size;
  final bool quran;
  final Color? color;
  final TextAlign? align;
  final double? height;

  /// The part to colour, as [from, to].
  final List? mark;

  @override
  Widget build(BuildContext context) {
    final style = TextStyle(fontFamily: quran ? 'Hafs' : 'Amiri', fontSize: size, height: height ?? 1.9, color: color ?? context.ink.onSurface);
    final a = mark == null ? 0 : (mark![0] as int), b = mark == null ? 0 : (mark![1] as int);
    final whole = b <= a || b > text.length;
    return Text.rich(
      TextSpan(
        text: whole ? text : text.substring(0, a),
        children: whole
            ? null
            : [
                TextSpan(
                  text: text.substring(a, b),
                  style: TextStyle(color: Theme.of(context).brightness == Brightness.dark ? const Color(0xFFFF9A7A) : const Color(0xFFC0452A)),
                ),
                TextSpan(text: text.substring(b)),
              ],
      ),
      style: style,
      textDirection: TextDirection.rtl,
      textAlign: align,
      locale: const Locale('ar'),
    );
  }
}

/// A round button that plays one sound and shows that it is playing.
class Say extends StatelessWidget {
  const Say({super.key, required this.name, required this.label, required this.play, this.size = 48, this.text});
  final String name, label;
  final VoidCallback play;
  final double size;
  final String? text;

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: voice,
    builder: (context, _) {
      final on = voice.on == name, c = context.ink, big = size > 60 && text == null;
      final fore = on || big ? Colors.white : c.primary;
      return Semantics(
        button: true,
        label: label,
        excludeSemantics: true,
        child: AnimatedScale(
          scale: on ? 1.08 : 1,
          duration: const Duration(milliseconds: 220),
          curve: Curves.easeOutBack,
          child: Material(
            color: on ? const Color(0xFFB98214) : (big ? green : c.surfaceContainer),
            shape: text == null ? const CircleBorder() : RoundedRectangleBorder(borderRadius: BorderRadius.circular(size * .27)),
            clipBehavior: Clip.antiAlias,
            child: InkWell(
              onTap: play,
              child: SizedBox.square(
                dimension: size,
                child: Center(
                  child: text == null
                      ? Icon(Icons.volume_up_rounded, size: size * .46, color: fore)
                      : MediaQuery.withNoTextScaling(
                          child: Arabic(text!, size: size * .46, height: 1.6, color: fore),
                        ),
                ),
              ),
            ),
          ),
        ),
      );
    },
  );
}

class Heading extends StatelessWidget {
  const Heading(this.text, {super.key, this.more, this.onMore});
  final String text;
  final String? more;
  final VoidCallback? onMore;

  @override
  Widget build(BuildContext context) => Padding(
    padding: EdgeInsets.fromLTRB(20, 30, onMore == null ? 20 : 8, onMore == null ? 10 : 2),
    child: Row(
      children: [
        Expanded(
          child: Semantics(header: true, child: Text(text, style: context.type.titleLarge)),
        ),
        if (onMore != null) TextButton(onPressed: onMore, child: Text(more ?? 'See all')),
      ],
    ),
  );
}

/// Opens a page of the website.
Future<void> openSite(BuildContext context, String path) => openLink(context, '$site/app$path');
Future<void> openLink(BuildContext context, String url) async {
  final bar = ScaffoldMessenger.of(context);
  var ok = false;
  try {
    ok = await launchUrl(Uri.parse(url), mode: LaunchMode.inAppBrowserView);
  } catch (_) {
    // Said below.
  }
  if (!ok) bar.showSnackBar(const SnackBar(content: Text('The page could not be opened on this phone.')));
}

/// A picture from the site that leaves no broken box when it fails.
class Photo extends StatelessWidget {
  const Photo(this.url, {super.key, this.ratio = 16 / 9, this.radius = 18});
  final String? url;
  final double ratio, radius;

  @override
  Widget build(BuildContext context) {
    final u = picture(url);
    if (u.isEmpty) return const SizedBox.shrink();
    return ClipRRect(
      borderRadius: BorderRadius.circular(radius),
      child: AspectRatio(
        aspectRatio: ratio,
        child: ColoredBox(
          color: context.ink.surfaceContainer,
          child: Image.network(
            u,
            fit: BoxFit.cover,
            cacheWidth: 900,
            excludeFromSemantics: true,
            errorBuilder: (_, _, _) => Center(child: Opacity(opacity: .4, child: Image.asset('assets/images/mark.png', width: 64))),
          ),
        ),
      ),
    );
  }
}
