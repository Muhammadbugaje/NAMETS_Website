import 'dart:async';
import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../core/api.dart';
import '../core/audio.dart';
import '../core/data.dart';
import 'art.dart';
import 'theme.dart';

const _art = 'assets/site/spa/art/', _posters = 'assets/site/spa/world/posters/';
String art(String name) => '$_art$name.webp';
String poster(String id) => '$_posters$id.webp';

/// Any picture: one packed in the app, one of the site's that was packed, or one
/// from the site, which is then kept on the phone.
class Pic extends StatefulWidget {
  const Pic(this.src, {super.key, this.fit = BoxFit.cover, this.align = Alignment.center, this.wide = 1000, this.empty, this.label});
  final String src;
  final BoxFit fit;
  final Alignment align;
  final int wide;
  final Widget? empty;
  final String? label;
  @override
  State<Pic> createState() => _PicState();
}

class _PicState extends State<Pic> {
  Future<File?>? _file;

  String? get _asset => widget.src.startsWith('assets/')
      ? widget.src
      : Pack.images[widget.src] != null
      ? 'assets/pack/img/${Pack.images[widget.src]}'
      : null;

  @override
  void initState() {
    super.initState();
    _start();
  }

  @override
  void didUpdateWidget(Pic oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.src != widget.src) _start();
  }

  void _start() {
    _file = _asset != null || widget.src.isEmpty ? null : api.file(widget.src, folder: 'pictures').then<File?>((f) => f, onError: (_) => null);
  }

  Widget get _none => widget.empty ?? Center(child: Opacity(opacity: .35, child: Image.asset('assets/images/mark.png', width: 56)));

  @override
  Widget build(BuildContext context) {
    Widget show(ImageProvider p) => Image(
      image: ResizeImage.resizeIfNeeded(widget.wide, null, p),
      fit: widget.fit,
      alignment: widget.align,
      width: double.infinity,
      height: double.infinity,
      excludeFromSemantics: widget.label == null,
      semanticLabel: widget.label,
      gaplessPlayback: true,
      errorBuilder: (_, _, _) => _none,
    );
    if (_asset case final a?) return show(AssetImage(a));
    if (_file == null) return _none;
    return FutureBuilder(
      future: _file,
      builder: (context, f) => AnimatedSwitcher(
        duration: const Duration(milliseconds: 260),
        child: f.data != null ? SizedBox.expand(key: const ValueKey(1), child: show(FileImage(f.data!))) : (f.connectionState == ConnectionState.done ? _none : const SizedBox.expand()),
      ),
    );
  }
}

/// A picture with soft corners.
class Photo extends StatelessWidget {
  const Photo(this.src, {super.key, this.ratio = 16 / 10, this.radius = 20, this.align = Alignment.center, this.label});
  final String src;
  final double ratio, radius;
  final Alignment align;
  final String? label;
  @override
  Widget build(BuildContext context) => ClipRRect(
    borderRadius: BorderRadius.circular(radius),
    child: AspectRatio(
      aspectRatio: ratio,
      child: ColoredBox(
        color: context.ink.surfaceContainer,
        child: Pic(src, align: align, label: label),
      ),
    ),
  );
}

/// A face, or initials when there is no picture.
class Face extends StatelessWidget {
  const Face(this.src, this.name, {super.key, this.size = 52});
  final String src, name;
  final double size;
  @override
  Widget build(BuildContext context) {
    final letters = name.split(' ').where((w) => w.isNotEmpty).take(2).map((w) => w[0]).join().toUpperCase();
    final blank = ColoredBox(
      color: Pigment.emerald,
      child: Center(
        child: MediaQuery.withNoTextScaling(
          child: Text(
            letters,
            style: TextStyle(color: Colors.white, fontWeight: FontWeight.w600, fontSize: size * .36),
          ),
        ),
      ),
    );
    return ClipOval(
      child: SizedBox.square(
        dimension: size,
        child: src.isEmpty ? blank : Pic(src, wide: (size * 3).round(), align: Alignment.topCenter, empty: blank),
      ),
    );
  }
}

/// Presses in under the finger.
class Tap extends StatefulWidget {
  const Tap({super.key, required this.onTap, required this.child, this.label});
  final VoidCallback? onTap;
  final Widget child;
  final String? label;
  @override
  State<Tap> createState() => _TapState();
}

class _TapState extends State<Tap> {
  bool _in = false;
  @override
  Widget build(BuildContext context) => MergeSemantics(
    child: Semantics(
      button: widget.onTap != null,
      label: widget.label,
      excludeSemantics: widget.label != null,
      child: GestureDetector(
        behavior: HitTestBehavior.opaque,
        onTapDown: (_) => setState(() => _in = widget.onTap != null),
        onTapCancel: () => setState(() => _in = false),
        onTapUp: (_) => setState(() => _in = false),
        onTap: widget.onTap,
        child: AnimatedScale(scale: _in && !context.still ? .965 : 1, duration: const Duration(milliseconds: 130), curve: Curves.easeOut, child: widget.child),
      ),
    ),
  );
}

/// A plain raised panel.
class Panel extends StatelessWidget {
  const Panel({super.key, required this.child, this.onTap, this.padding = const EdgeInsets.all(18), this.color, this.radius = 20});
  final Widget child;
  final VoidCallback? onTap;
  final EdgeInsets padding;
  final Color? color;
  final double radius;
  @override
  Widget build(BuildContext context) => Material(
    color: color ?? context.ink.surfaceContainerLowest,
    borderRadius: BorderRadius.circular(radius),
    clipBehavior: Clip.antiAlias,
    child: InkWell(
      onTap: onTap,
      child: Padding(
        padding: padding,
        child: SizedBox(width: double.infinity, child: child),
      ),
    ),
  );
}

/// Rows that belong together on one panel.
class Group extends StatelessWidget {
  const Group(this.children, {super.key});
  final List<Widget> children;
  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.symmetric(horizontal: 16),
    child: Material(
      color: context.ink.surfaceContainerLowest,
      borderRadius: BorderRadius.circular(20),
      clipBehavior: Clip.antiAlias,
      child: Column(
        children: [
          for (final (i, w) in children.indexed) ...[if (i > 0) const Divider(indent: 66), w],
        ],
      ),
    ),
  );
}

class Line extends StatelessWidget {
  const Line(this.title, {super.key, this.note, this.icon, this.tint, this.onTap, this.lead, this.tail, this.badge = 0});
  final String title;
  final String? note;
  final IconData? icon;
  final Color? tint;
  final VoidCallback? onTap;
  final Widget? lead, tail;
  final int badge;
  @override
  Widget build(BuildContext context) {
    final t = tint ?? Pigment.emerald;
    return InkWell(
      onTap: onTap,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(14, 12, 12, 12),
        child: Row(
          children: [
            if (lead != null || icon != null) ...[
              lead ??
                  Container(
                    width: 40,
                    height: 40,
                    decoration: BoxDecoration(
                      color: t.withValues(alpha: context.dark ? .42 : .12),
                      borderRadius: BorderRadius.circular(12),
                    ),
                    child: Icon(icon, size: 21, color: onGround(context, t)),
                  ),
              const SizedBox(width: 13),
            ],
            Expanded(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(title, style: context.type.titleMedium),
                  if (note != null && note!.isNotEmpty)
                    Padding(
                      padding: const EdgeInsets.only(top: 2),
                      child: Text(note!, style: context.type.bodySmall),
                    ),
                ],
              ),
            ),
            if (badge > 0)
              Container(
                padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 3),
                decoration: BoxDecoration(color: Pigment.vermilion, borderRadius: BorderRadius.circular(20)),
                child: Text('$badge', style: context.type.labelMedium!.copyWith(color: Colors.white)),
              ),
            if (tail != null) ...[const SizedBox(width: 8), tail!] else if (onTap != null) Icon(Icons.chevron_right_rounded, color: context.ink.outline),
          ],
        ),
      ),
    );
  }
}

class Heading extends StatelessWidget {
  const Heading(this.text, {super.key, this.note, this.more, this.onMore, this.top = 30});
  final String text;
  final String? note, more;
  final VoidCallback? onMore;
  final double top;
  @override
  Widget build(BuildContext context) => Padding(
    padding: EdgeInsets.fromLTRB(20, top, onMore == null ? 20 : 8, 12),
    child: Row(
      crossAxisAlignment: CrossAxisAlignment.end,
      children: [
        Expanded(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Semantics(header: true, child: Text(text, style: context.type.headlineSmall)),
              if (note != null && note!.isNotEmpty)
                Padding(
                  padding: const EdgeInsets.only(top: 3),
                  child: Text(note!, style: context.type.bodySmall),
                ),
            ],
          ),
        ),
        if (onMore != null) TextButton(onPressed: onMore, child: Text(more ?? 'See all')),
      ],
    ),
  );
}

/// Words with room at the sides.
class Say extends StatelessWidget {
  const Say(this.text, {super.key, this.style, this.pad = const EdgeInsets.fromLTRB(20, 0, 20, 14), this.select = true});
  final String text;
  final TextStyle? style;
  final EdgeInsets pad;
  final bool select;
  @override
  Widget build(BuildContext context) {
    final s = style ?? context.type.bodyLarge;
    return text.isEmpty
        ? const SizedBox.shrink()
        : Padding(
            padding: pad,
            child: select ? SelectableText(text, style: s) : Text(text, style: s),
          );
  }
}

class Empty extends StatelessWidget {
  const Empty(this.text, {super.key, this.icon = Icons.inbox_outlined, this.action, this.onAction});
  final String text;
  final IconData icon;
  final String? action;
  final VoidCallback? onAction;
  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.fromLTRB(32, 44, 32, 44),
    child: Column(
      children: [
        SizedBox(
          width: 92,
          height: 112,
          child: CustomPaint(
            painter: ArchLine(context.ink.secondary, 2, 2),
            child: Padding(
              padding: const EdgeInsets.only(top: 22),
              child: Icon(icon, size: 34, color: context.ink.secondary),
            ),
          ),
        ),
        const SizedBox(height: 18),
        Text(text, textAlign: TextAlign.center, style: context.type.bodyLarge),
        if (onAction != null) ...[const SizedBox(height: 18), FilledButton(onPressed: onAction, child: Text(action!))],
      ],
    ),
  );
}

class Chip2 extends StatelessWidget {
  const Chip2(this.text, {super.key, this.tint, this.icon});
  final String text;
  final Color? tint;
  final IconData? icon;
  @override
  Widget build(BuildContext context) {
    final t = tint ?? Pigment.emerald, f = onGround(context, t);
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 11, vertical: 5),
      decoration: BoxDecoration(
        color: t.withValues(alpha: context.dark ? .4 : .12),
        borderRadius: BorderRadius.circular(20),
      ),
      child: Row(
        mainAxisSize: MainAxisSize.min,
        children: [
          if (icon != null) ...[Icon(icon, size: 15, color: f), const SizedBox(width: 5)],
          Flexible(
            child: Text(text, style: context.type.labelMedium!.copyWith(color: f)),
          ),
        ],
      ),
    );
  }
}

/// A few choices side by side.
class Picks<T> extends StatelessWidget {
  const Picks(this.all, this.at, this.onPick, {super.key, this.tint, this.pad = const EdgeInsets.symmetric(horizontal: 16)});
  final List<(T, String)> all;
  final T at;
  final ValueChanged<T> onPick;
  final Color? tint;
  final EdgeInsets pad;
  @override
  Widget build(BuildContext context) => SingleChildScrollView(
    scrollDirection: Axis.horizontal,
    padding: pad,
    child: Row(
      children: [
        for (final (v, name) in all)
          Padding(
            padding: const EdgeInsets.only(right: 8),
            child: Semantics(
              selected: v == at,
              button: true,
              child: GestureDetector(
                onTap: () {
                  HapticFeedback.selectionClick();
                  onPick(v);
                },
                child: AnimatedContainer(
                  duration: const Duration(milliseconds: 200),
                  constraints: const BoxConstraints(minHeight: 44),
                  padding: const EdgeInsets.symmetric(horizontal: 17, vertical: 11),
                  decoration: BoxDecoration(color: v == at ? (tint ?? Pigment.green) : context.ink.surfaceContainerLowest, borderRadius: BorderRadius.circular(24)),
                  child: Text(name, style: context.type.titleSmall!.copyWith(color: v == at ? Colors.white : context.ink.onSurface)),
                ),
              ),
            ),
          ),
      ],
    ),
  );
}

/// The picture at the top of a page. It folds into a bar as the page moves up.
class Cover extends StatelessWidget {
  const Cover({super.key, required this.title, this.note, this.src = '', this.tint = Pigment.green, this.actions = const [], this.tall = 290, this.extra, this.align = Alignment.center, this.leading});
  final String title, src;
  final String? note;
  final Color tint;
  final List<Widget> actions;
  final double tall;
  final Widget? extra, leading;
  final Alignment align;

  @override
  Widget build(BuildContext context) {
    final scale = MediaQuery.textScalerOf(context).scale(1).clamp(1.0, 2.0);
    final back = Navigator.of(context).canPop();
    return SliverAppBar(
      pinned: true,
      stretch: true,
      expandedHeight: tall + (scale - 1) * 130 + (extra == null ? 0 : 40),
      backgroundColor: Color.lerp(tint, Colors.black, .22),
      foregroundColor: Colors.white,
      systemOverlayStyle: SystemUiOverlayStyle.light,
      automaticallyImplyLeading: false,
      leading: leading ?? (back ? const _Round() : null),
      actions: [...actions, const SizedBox(width: 6)],
      flexibleSpace: LayoutBuilder(
        builder: (context, box) {
          final top = MediaQuery.paddingOf(context).top, shut = kToolbarHeight + top;
          final open = ((box.maxHeight - shut) / (tall - 90)).clamp(0.0, 1.0);
          return Stack(
            fit: StackFit.expand,
            children: [
              if (src.isNotEmpty)
                Opacity(
                  opacity: open,
                  child: Pic(src, align: align, empty: src.startsWith('assets/') ? const SizedBox.shrink() : Pic(art('study-hub/path-hero'))),
                ),
              DecoratedBox(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topCenter,
                    end: Alignment.bottomCenter,
                    stops: const [0, .36, .86],
                    colors: [
                      Color.lerp(tint, Colors.black, .5)!.withValues(alpha: .58),
                      tint.withValues(alpha: src.isEmpty ? 1 : .22),
                      Color.lerp(tint, Colors.black, .46)!.withValues(alpha: .97),
                    ],
                  ),
                ),
              ),
              if (src.isEmpty)
                Opacity(
                  opacity: open,
                  child: CustomPaint(painter: Lattice(Colors.white.withValues(alpha: .13))),
                ),
              Positioned(
                left: 20,
                right: 20,
                bottom: 36,
                child: Opacity(
                  opacity: Curves.easeIn.transform(open),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Semantics(
                        header: true,
                        child: Text(
                          title,
                          maxLines: 4,
                          overflow: TextOverflow.ellipsis,
                          style: context.type.displaySmall!.copyWith(color: Colors.white),
                        ),
                      ),
                      if (note != null && note!.isNotEmpty)
                        Padding(
                          padding: const EdgeInsets.only(top: 8),
                          child: Text(
                            note!,
                            maxLines: 3,
                            overflow: TextOverflow.ellipsis,
                            style: context.type.bodyMedium!.copyWith(color: Colors.white.withValues(alpha: .88)),
                          ),
                        ),
                      if (extra != null) Padding(padding: const EdgeInsets.only(top: 14), child: extra),
                    ],
                  ),
                ),
              ),
              if (open < .5)
                Positioned(
                  left: back || leading != null ? 62 : 20,
                  right: 20.0 + actions.length * 48,
                  top: top,
                  height: kToolbarHeight,
                  child: ExcludeSemantics(
                    child: Opacity(
                      opacity: 1 - open * 2,
                      child: Align(
                        alignment: Alignment.centerLeft,
                        child: Text(
                          title,
                          maxLines: 1,
                          overflow: TextOverflow.ellipsis,
                          style: context.type.titleLarge!.copyWith(color: Colors.white),
                        ),
                      ),
                    ),
                  ),
                ),
              if (open > .05) Positioned(left: 0, right: 0, bottom: -1, child: Arcade(color: context.ink.surface)),
            ],
          );
        },
      ),
    );
  }
}

class _Round extends StatelessWidget {
  const _Round();
  @override
  Widget build(BuildContext context) => IconButton(
    tooltip: 'Back',
    onPressed: () => Navigator.of(context).maybePop(),
    icon: const Icon(Icons.arrow_back_rounded),
    style: IconButton.styleFrom(foregroundColor: Colors.white, backgroundColor: Colors.black.withValues(alpha: .25)),
  );
}

/// A long list that is built as it is scrolled.
class Many extends StatelessWidget {
  const Many(this.length, this.each, {super.key});
  final int length;
  final Widget Function(BuildContext, int) each;
  @override
  Widget build(BuildContext context) => SliverList.builder(itemCount: length, itemBuilder: each);
}

/// A grid of things, two across on a phone and more on a tablet.
class Tiles extends StatelessWidget {
  const Tiles(this.children, {super.key, this.ratio = .78, this.width = 230, this.gap = 14});
  final List<Widget> children;
  final double ratio, width, gap;
  @override
  Widget build(BuildContext context) => SliverPadding(
    padding: const EdgeInsets.symmetric(horizontal: 16),
    sliver: SliverGrid.builder(
      gridDelegate: SliverGridDelegateWithMaxCrossAxisExtent(maxCrossAxisExtent: width, childAspectRatio: ratio, crossAxisSpacing: gap, mainAxisSpacing: gap),
      itemCount: children.length,
      itemBuilder: (_, i) => children[i],
    ),
  );
}

/// A page with a picture on top. With a [path] it shows what the phone has at
/// once and refreshes it from the site; pulling down asks again.
class Leaf extends StatefulWidget {
  const Leaf({
    super.key,
    required this.title,
    required this.build,
    this.note,
    this.src = '',
    this.tint = Pigment.green,
    this.path,
    this.mine = false,
    this.actions = const [],
    this.tall = 290,
    this.cover,
    this.bottom,
    this.controller,
    this.align = Alignment.center,
    this.pack,
  });
  final String title, src;
  final String? note, path;

  /// A packed file to read instead of a page of the site.
  final String? pack;
  final Color tint;
  final bool mine;
  final List<Widget> actions;
  final double tall;
  final Alignment align;
  final Widget Function(BuildContext, dynamic)? cover;
  final Widget? bottom;
  final ScrollController? controller;

  /// Plain widgets, [Many] and [Tiles] can be mixed.
  final List<Widget> Function(BuildContext, dynamic) build;
  @override
  State<Leaf> createState() => LeafState();
}

class LeafState extends State<Leaf> {
  dynamic data;
  Object? _error;

  @override
  void initState() {
    super.initState();
    _start();
  }

  @override
  void didUpdateWidget(Leaf oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.path != widget.path || oldWidget.pack != widget.pack) {
      data = null;
      _start();
    }
  }

  Future<void> _start() async {
    if (widget.pack != null) {
      final d = await Pack.find(widget.pack!);
      if (mounted) setState(() => d == null ? _error = ApiError('This part is missing from the app.') : data = d);
      return;
    }
    final path = widget.path;
    if (path == null) return;
    final old = await api.saved(path, mine: widget.mine);
    if (!mounted || path != widget.path) return;
    if (old != null) setState(() => data = old);
    if (old == null || widget.mine || !api.isFresh(path)) await refresh();
  }

  Future<void> refresh() async {
    final path = widget.path;
    if (path == null) return;
    if (_error != null) setState(() => _error = null);
    try {
      final d = await api.fresh(path, mine: widget.mine);
      if (mounted && path == widget.path) setState(() => data = d);
    } catch (e) {
      if (mounted && path == widget.path) setState(() => _error = e);
    }
  }

  @override
  Widget build(BuildContext context) {
    final ready = data != null || (widget.path == null && widget.pack == null);
    final out = <Widget>[];
    var run = <Widget>[];
    void flush() {
      if (run.isEmpty) return;
      out.add(SliverList.list(children: run));
      run = [];
    }

    if (ready) {
      for (final w in widget.build(context, data)) {
        if (w is Many || w is Tiles) {
          flush();
          out.add(w);
        } else {
          run.add(w);
        }
      }
      flush();
    }
    final view = CustomScrollView(
      controller: widget.controller,
      physics: const AlwaysScrollableScrollPhysics(parent: BouncingScrollPhysics()),
      slivers: [
        widget.cover?.call(context, data) ?? Cover(title: widget.title, note: widget.note, src: widget.src, tint: widget.tint, actions: widget.actions, tall: widget.tall, align: widget.align),
        if (ready)
          ...out
        else
          SliverToBoxAdapter(
            child: _error == null ? const _Waiting() : Empty(why(_error!), icon: Icons.cloud_off_outlined, action: 'Try again', onAction: refresh),
          ),
        SliverToBoxAdapter(child: SizedBox(height: 40 + MediaQuery.paddingOf(context).bottom)),
      ],
    );
    return Scaffold(
      bottomNavigationBar: widget.bottom,
      body: widget.path == null ? view : RefreshIndicator(onRefresh: refresh, edgeOffset: 120, child: view),
    );
  }
}

/// Quiet grey shapes while the first answer is on its way.
class _Waiting extends StatelessWidget {
  const _Waiting();
  @override
  Widget build(BuildContext context) => Semantics(
    label: 'Loading',
    child: Padding(
      padding: const EdgeInsets.fromLTRB(20, 20, 20, 0),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          for (final w in [.5, 1.0, .9, .7, 1.0, .8])
            FractionallySizedBox(
              widthFactor: w,
              child: Container(
                height: 20,
                margin: const EdgeInsets.only(bottom: 14),
                decoration: BoxDecoration(color: context.ink.surfaceContainer, borderRadius: BorderRadius.circular(8)),
              ),
            ),
        ],
      ),
    ),
  );
}

/// One part of a bigger page that comes from the site by itself.
class Bit extends StatefulWidget {
  const Bit(this.path, this.build, {super.key, this.mine = false, this.pack});
  final String path;
  final String? pack;
  final bool mine;
  final Widget Function(BuildContext, dynamic) build;
  @override
  State<Bit> createState() => _BitState();
}

class _BitState extends State<Bit> {
  dynamic _data;
  @override
  void initState() {
    super.initState();
    _start();
  }

  @override
  void didUpdateWidget(Bit oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (oldWidget.path != widget.path || oldWidget.pack != widget.pack) _start();
  }

  Future<void> _start() async {
    final old = widget.pack != null ? await Pack.find(widget.pack!) : await api.saved(widget.path, mine: widget.mine);
    if (mounted && old != null) setState(() => _data = old);
    if (widget.pack != null || api.isFresh(widget.path)) return;
    try {
      final d = await api.fresh(widget.path, mine: widget.mine);
      if (mounted) setState(() => _data = d);
    } catch (_) {
      // The rest of the page does not depend on this.
    }
  }

  @override
  Widget build(BuildContext context) => _data == null ? const SizedBox.shrink() : widget.build(context, _data);
}

/// Arabic text. Qur'an text uses the Madinah mushaf font; everything else uses Amiri.
class Arabic extends StatelessWidget {
  const Arabic(this.text, {super.key, this.size = 28, this.quran = false, this.color, this.align, this.mark, this.height, this.lines});
  final String text;
  final double size;
  final bool quran;
  final Color? color;
  final TextAlign? align;
  final double? height;
  final int? lines;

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
                  style: TextStyle(color: context.dark ? const Color(0xFFFF9A7A) : const Color(0xFFC0452A)),
                ),
                TextSpan(text: text.substring(b)),
              ],
      ),
      style: style,
      textDirection: TextDirection.rtl,
      textAlign: align,
      maxLines: lines,
      overflow: lines == null ? null : TextOverflow.ellipsis,
      locale: const Locale('ar'),
    );
  }
}

/// A round button that plays one sound and shows that it is playing.
class Hear extends StatelessWidget {
  const Hear({super.key, required this.name, required this.label, required this.play, this.size = 48, this.text, this.tint = Pigment.green});
  final String name, label;
  final VoidCallback play;
  final double size;
  final String? text;
  final Color tint;

  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: voice,
    builder: (context, _) {
      final on = voice.on == name, big = size > 60 && text == null;
      final fore = on || big ? Colors.white : onGround(context, tint);
      return Semantics(
        button: true,
        label: label,
        excludeSemantics: true,
        child: AnimatedScale(
          scale: on ? 1.08 : 1,
          duration: const Duration(milliseconds: 220),
          curve: Curves.easeOutBack,
          child: Material(
            color: on ? const Color(0xFFB98214) : (big ? tint : context.ink.surfaceContainer),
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

/// A button that does something on the site and says so while it works.
class Doing extends StatefulWidget {
  const Doing(this.label, this.run, {super.key, this.plain = false, this.icon, this.tint});
  final String label;
  final Future<void> Function() run;
  final bool plain;
  final IconData? icon;
  final Color? tint;
  @override
  State<Doing> createState() => _DoingState();
}

class _DoingState extends State<Doing> {
  bool _busy = false;
  Future<void> _go() async {
    setState(() => _busy = true);
    try {
      await widget.run();
    } catch (e) {
      if (mounted) context.say(why(e));
    }
    if (mounted) setState(() => _busy = false);
  }

  @override
  Widget build(BuildContext context) {
    final inside = Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        if (_busy)
          const Padding(
            padding: EdgeInsets.only(right: 10),
            child: SizedBox.square(dimension: 18, child: CircularProgressIndicator(strokeWidth: 2.4)),
          )
        else if (widget.icon != null)
          Padding(padding: const EdgeInsets.only(right: 8), child: Icon(widget.icon, size: 20)),
        Flexible(child: Text(widget.label)),
      ],
    );
    return widget.plain
        ? OutlinedButton(onPressed: _busy ? null : _go, child: inside)
        : FilledButton(
            onPressed: _busy ? null : _go,
            style: widget.tint == null ? null : FilledButton.styleFrom(backgroundColor: widget.tint, foregroundColor: Colors.white),
            child: inside,
          );
  }
}

/// A search box that waits for the typing to stop.
class Find extends StatefulWidget {
  const Find(this.hint, this.onWords, {super.key, this.auto = false, this.start = ''});
  final String hint, start;
  final ValueChanged<String> onWords;
  final bool auto;
  @override
  State<Find> createState() => _FindState();
}

class _FindState extends State<Find> {
  Timer? _wait;
  late final _t = TextEditingController(text: widget.start);
  @override
  void dispose() {
    _wait?.cancel();
    _t.dispose();
    super.dispose();
  }

  void _typed(String v) {
    _wait?.cancel();
    _wait = Timer(const Duration(milliseconds: 280), () => widget.onWords(v.trim()));
    setState(() {});
  }

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.fromLTRB(16, 6, 16, 12),
    child: TextField(
      controller: _t,
      autofocus: widget.auto,
      textInputAction: TextInputAction.search,
      onChanged: _typed,
      decoration: InputDecoration(
        hintText: widget.hint,
        prefixIcon: const Icon(Icons.search_rounded),
        suffixIcon: _t.text.isEmpty
            ? null
            : IconButton(
                tooltip: 'Clear',
                icon: const Icon(Icons.close_rounded),
                onPressed: () {
                  _t.clear();
                  _typed('');
                },
              ),
      ),
    ),
  );
}

Future<T?> sheet<T>(BuildContext context, Widget Function(BuildContext) build) => showModalBottomSheet<T>(
  context: context,
  isScrollControlled: true,
  useSafeArea: true,
  constraints: const BoxConstraints(maxWidth: 640),
  builder: (c) => Padding(
    padding: EdgeInsets.only(bottom: MediaQuery.viewInsetsOf(c).bottom),
    child: SingleChildScrollView(
      child: Padding(padding: EdgeInsets.fromLTRB(0, 0, 0, 24 + MediaQuery.paddingOf(c).bottom), child: build(c)),
    ),
  ),
);

/// Small marks in lesson text: headings, lists, quotes, bold and links.
class Prose extends StatelessWidget {
  const Prose(this.text, {super.key, this.tint, this.onLink});
  final String text;
  final Color? tint;
  final ValueChanged<String>? onLink;

  static final _mark = RegExp(r'\*\*(.+?)\*\*|\*([^*\n]+?)\*|`([^`]+)`|\[([^\]]+)\]\(([^)]+)\)');
  static final _arabic = RegExp(r'[\u0600-\u06FF]');

  List<InlineSpan> _spans(BuildContext context, String t) {
    final out = <InlineSpan>[];
    var at = 0;
    for (final m in _mark.allMatches(t)) {
      if (m.start > at) out.add(TextSpan(text: t.substring(at, m.start)));
      if (m[1] != null) {
        out.add(
          TextSpan(
            text: m[1],
            style: const TextStyle(fontWeight: FontWeight.w700),
          ),
        );
      } else if (m[4] != null) {
        out.add(
          WidgetSpan(
            alignment: PlaceholderAlignment.baseline,
            baseline: TextBaseline.alphabetic,
            child: GestureDetector(
              onTap: () => onLink?.call(m[5]!),
              child: Text(
                m[4]!,
                style: context.type.bodyLarge!.copyWith(color: context.ink.primary, decoration: TextDecoration.underline),
              ),
            ),
          ),
        );
      } else {
        out.add(
          TextSpan(
            text: m[2] ?? m[3],
            style: m[2] != null ? const TextStyle(fontStyle: FontStyle.italic) : null,
          ),
        );
      }
      at = m.end;
    }
    if (at < t.length) out.add(TextSpan(text: t.substring(at)));
    return out;
  }

  @override
  Widget build(BuildContext context) {
    final t = onGround(context, tint ?? Pigment.emerald), body = context.type.bodyLarge!.copyWith(height: 1.7);
    final out = <Widget>[];
    final lines = text.replaceAll('\r', '').split('\n');
    var para = <String>[];
    void flush() {
      if (para.isEmpty) return;
      final s = para.join(' ');
      para = [];
      final ar = _arabic.allMatches(s).length > s.replaceAll(' ', '').length * .55;
      out.add(
        Padding(
          padding: const EdgeInsets.only(bottom: 16),
          child: ar
              ? SizedBox(
                  width: double.infinity,
                  child: Arabic(s.replaceAll('*', ''), size: 25, align: TextAlign.center),
                )
              : Text.rich(TextSpan(children: _spans(context, s)), style: body),
        ),
      );
    }

    for (var i = 0; i < lines.length; i++) {
      final l = lines[i].trim();
      if (l.isEmpty) {
        flush();
      } else if (l.startsWith('#')) {
        flush();
        final n = l.indexOf(' ');
        out.add(
          Padding(
            padding: const EdgeInsets.only(top: 16, bottom: 10),
            child: Semantics(header: true, child: Text(l.substring(n < 0 ? 0 : n + 1).replaceAll('**', ''), style: n <= 2 ? context.type.headlineSmall : context.type.titleLarge)),
          ),
        );
      } else if (l.startsWith('>')) {
        flush();
        final q = <String>[];
        while (i < lines.length && lines[i].trim().startsWith('>')) {
          q.add(lines[i++].trim().replaceFirst(RegExp(r'^>\s?'), ''));
        }
        i--;
        out.add(
          Container(
            width: double.infinity,
            margin: const EdgeInsets.only(bottom: 16),
            padding: const EdgeInsets.fromLTRB(18, 14, 18, 14),
            decoration: BoxDecoration(color: t.withValues(alpha: .1), borderRadius: BorderRadius.circular(16)),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.stretch,
              children: [
                for (final x in q.where((x) => x.isNotEmpty))
                  _arabic.allMatches(x).length > x.length * .5 ? Arabic(x.replaceAll('*', ''), size: 25, align: TextAlign.center) : Text.rich(TextSpan(children: _spans(context, x)), style: body),
              ],
            ),
          ),
        );
      } else if (RegExp(r'^\|').hasMatch(l)) {
        flush();
        final cells = <List<String>>[];
        while (i < lines.length && lines[i].trim().startsWith('|')) {
          final r = lines[i++].trim();
          if (!RegExp(r'^[|\s:\-]+$').hasMatch(r)) cells.add(r.replaceAll(RegExp(r'^\||\|$'), '').split('|').map((c) => c.trim()).toList());
        }
        i--;
        if (cells.length > 1) {
          for (final r in cells.skip(1)) {
            out.add(
              Padding(
                padding: const EdgeInsets.only(bottom: 10),
                child: Panel(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      for (final (k, c) in r.indexed)
                        if (c.isNotEmpty)
                          k == 0
                              ? Text.rich(TextSpan(children: _spans(context, c)), style: context.type.titleMedium)
                              : Padding(
                                  padding: const EdgeInsets.only(top: 4),
                                  child: Text.rich(
                                    TextSpan(
                                      children: [
                                        if (k < cells[0].length && cells[0][k].isNotEmpty)
                                          TextSpan(
                                            text: '${cells[0][k]}: ',
                                            style: TextStyle(color: t, fontWeight: FontWeight.w600),
                                          ),
                                        ..._spans(context, c),
                                      ],
                                    ),
                                    style: context.type.bodyMedium,
                                  ),
                                ),
                    ],
                  ),
                ),
              ),
            );
          }
        }
      } else if (RegExp(r'^([-*•]|\d+[.)])\s').hasMatch(l)) {
        flush();
        final n = RegExp(r'^(\d+)[.)]').firstMatch(l)?[1];
        out.add(
          Padding(
            padding: const EdgeInsets.only(bottom: 9),
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                SizedBox(
                  width: 28,
                  child: n == null
                      ? Align(
                          alignment: Alignment.topLeft,
                          child: Padding(
                            padding: const EdgeInsets.only(top: 10, left: 4),
                            child: Transform.rotate(
                              angle: .785,
                              child: SizedBox.square(dimension: 7, child: ColoredBox(color: t)),
                            ),
                          ),
                        )
                      : Text(
                          '$n.',
                          style: body.copyWith(color: t, fontWeight: FontWeight.w700),
                        ),
                ),
                Expanded(
                  child: Text.rich(TextSpan(children: _spans(context, l.replaceFirst(RegExp(r'^([-*•]|\d+[.)])\s+'), ''))), style: body),
                ),
              ],
            ),
          ),
        );
      } else if (RegExp(r'^(-{3,}|\*{3,})$').hasMatch(l)) {
        flush();
      } else {
        para.add(l);
      }
    }
    flush();
    return Padding(
      padding: const EdgeInsets.symmetric(horizontal: 20),
      child: Column(crossAxisAlignment: CrossAxisAlignment.stretch, children: out),
    );
  }
}
