import 'dart:async';
import 'dart:convert';
import 'dart:io';

import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:path_provider/path_provider.dart';
import 'package:record/record.dart';
import 'package:share_plus/share_plus.dart';
import 'package:url_launcher/url_launcher.dart';
import 'package:webview_flutter/webview_flutter.dart';
import 'package:webview_flutter_android/webview_flutter_android.dart';
import 'package:webview_flutter_wkwebview/webview_flutter_wkwebview.dart';

import '../core/news.dart';
import '../core/phone.dart';
import '../core/site.dart';
import '../main.dart';
import 'outside.dart';
import 'pdf.dart';

/// The website, opened from inside the phone.
class WebHome extends StatefulWidget {
  const WebHome(this.site, {super.key});
  final AppSite site;
  @override
  State<WebHome> createState() => _WebHomeState();
}

class _WebHomeState extends State<WebHome> with WidgetsBindingObserver {
  late final WebViewController _web;
  String _root = '';
  bool _ready = false, _dark = false, _secondTry = false;
  Timer? _patience;
  Widget? _film;
  VoidCallback? _filmOver;
  News? _news;
  final _ears = <StreamSubscription<dynamic>>[];

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    // On an iPhone, sounds start without a second touch and films play inside the page.
    final kind = WebViewPlatform.instance is WebKitWebViewPlatform
        ? WebKitWebViewControllerCreationParams(allowsInlineMediaPlayback: true, mediaTypesRequiringUserAction: const <PlaybackMediaTypes>{})
        : const PlatformWebViewControllerCreationParams();
    _web = WebViewController.fromPlatformCreationParams(kind, onPermissionRequest: _permission)
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..addJavaScriptChannel('NametsApp', onMessageReceived: (m) => _hear(m.message))
      ..setOnJavaScriptAlertDialog((r) => _ask(r.message, false))
      ..setOnJavaScriptConfirmDialog((r) => _ask(r.message, true))
      ..setNavigationDelegate(NavigationDelegate(onNavigationRequest: _mayGo));
    final a = _web.platform;
    if (a is AndroidWebViewController) {
      a
        ..setMediaPlaybackRequiresUserGesture(false)
        ..setVerticalScrollBarEnabled(false)
        ..setHorizontalScrollBarEnabled(false)
        ..setOverScrollMode(WebViewOverScrollMode.never)
        ..setInsetsForWebContentToIgnore(const [AndroidWebViewInsets.systemBars, AndroidWebViewInsets.displayCutout, AndroidWebViewInsets.ime])
        ..setOnShowFileSelector(_pick)
        ..setCustomWidgetCallbacks(onShowCustomWidget: _filmOn, onHideCustomWidget: _filmOff);
    }
    // There is no back button on an iPhone: a swipe from the edge goes back.
    if (a is WebKitWebViewController) a.setAllowsBackForwardNavigationGestures(true);
    WidgetsBinding.instance.addPostFrameCallback((_) => _start());
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    if (state == AppLifecycleState.resumed && _root.isNotEmpty) widget.site.wake().ignore();
  }

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _patience?.cancel();
    for (final e in _ears) {
      e.cancel();
    }
    widget.site.close();
    super.dispose();
  }

  Future<void> _start() async {
    _edges();
    _news = await News.start();
    if (_news != null) widget.site.news = await _news!.allowed().catchError((_) => 'default');
    _root = await widget.site.open();
    await _web.setBackgroundColor(green);
    await _web.loadRequest(Uri.parse('$_root/app/'));
    _wait();
  }

  /// A newer website is fetched in the background. If one ever fails to open, the
  /// copy that came with the app is used again.
  void _wait() {
    _patience?.cancel();
    _patience = Timer(const Duration(seconds: 25), () async {
      if (_ready || _secondTry || !mounted) return;
      _secondTry = true;
      await widget.site.goBack();
      await _web.loadRequest(Uri.parse('$_root/app/'));
    });
  }

  // ------------------------------------------------------------- the edges of the screen
  @override
  void didChangeMetrics() => WidgetsBinding.instance.addPostFrameCallback((_) => mounted ? _edges() : null);

  void _edges() {
    final v = View.of(context), k = v.devicePixelRatio;
    final top = v.viewPadding.top / k, bottom = v.viewInsets.bottom > 0 ? 0.0 : v.viewPadding.bottom / k;
    if (top == widget.site.top && bottom == widget.site.bottom) return;
    widget.site
      ..top = top
      ..bottom = bottom;
    if (_root.isNotEmpty) _run("document.documentElement.style.setProperty('--app-top','${top}px');document.documentElement.style.setProperty('--app-bottom','${bottom}px')");
  }

  Future<void> _run(String js) async {
    try {
      await _web.runJavaScript(js);
    } catch (_) {
      // The page is between two addresses. The next one gets these from the start.
    }
  }

  // ------------------------------------------------------------- what the page says
  Future<void> _hear(String message) async {
    final Map m;
    try {
      m = jsonDecode(message) as Map;
    } catch (_) {
      return;
    }
    switch (m['t']) {
      case 'ready':
        if (_ready) return;
        _patience?.cancel();
        setState(() => _ready = true);
        // Later, when the reader is settled, see whether the website has changed.
        Timer(const Duration(seconds: 20), () => widget.site.renew().ignore());
        _listen();
      case 'news-ask':
        final said = await _news?.ask().catchError((_) => 'default') ?? 'denied';
        widget.site.news = said;
        await _run('window.nametsNews&&window.nametsNews(${jsonEncode(said)})');
      case 'news-follow':
        await _news?.follow(m['topics'] is List ? m['topics'] as List : const []);
      case 'feel':
        await feel('${m['k']}');
      case 'ink':
        setState(() => _dark = m['dark'] == true);
      case 'share':
        final text = {for (final k in ['text', 'url']) '${m[k] ?? ''}'.trim()}.where((s) => s.isNotEmpty).join('\n');
        if (text.isNotEmpty) await Share.share(text, subject: '${m['title'] ?? ''}');
      case 'file':
        await _file('${m['name']}', '${m['mime']}', '${m['data']}');
      case 'open':
        final u = Uri.tryParse('${m['url']}');
        if (u == null) return;
        whereTo(u, _root) == Where.ours ? await _web.loadRequest(home(u, _root)) : await _phone(u);
    }
  }

  void _listen() {
    final n = _news;
    if (n == null || _ears.isNotEmpty) return;
    void open(String path) => _web.loadRequest(Uri.parse('$_root$path')).ignore();
    _ears
      ..add(n.touched().listen(open, onError: (_) {}))
      ..add(
        n.arriving.listen((a) {
          if (!mounted) return;
          ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(a.title), action: a.path == null ? null : SnackBarAction(label: 'Open', onPressed: () => open(a.path!))));
        }, onError: (_) {}),
      );
  }

  Future<void> _phone(Uri u) async {
    if (!const {'https', 'http', 'mailto', 'tel', 'sms', 'geo', 'whatsapp', 'tg'}.contains(u.scheme)) return;
    var done = false;
    try {
      done = await launchUrl(u, mode: LaunchMode.externalApplication);
    } catch (_) {}
    if (!done && mounted) ScaffoldMessenger.of(context).showSnackBar(const SnackBar(content: Text('There is no app on this phone for that link.')));
  }

  Future<void> _file(String name, String mime, String data) async {
    final f = File('${(await getTemporaryDirectory()).path}/${fileName(name, mime)}');
    await f.writeAsBytes(base64Decode(data), flush: true);
    if (!mounted) return;
    if (f.path.toLowerCase().endsWith('.pdf')) {
      await Navigator.of(context).push(MaterialPageRoute<void>(builder: (_) => PdfPage(f)));
    } else {
      await Share.shareXFiles([XFile(f.path, mimeType: mime.isEmpty ? null : mime)]);
    }
  }

  // ------------------------------------------------------------- where the page goes
  Future<NavigationDecision> _mayGo(NavigationRequest r) async {
    final u = Uri.tryParse(r.url);
    if (u == null) return NavigationDecision.prevent;
    switch (whereTo(u, _root)) {
      case Where.here:
        return NavigationDecision.navigate;
      case Where.ours:
        if (!r.isMainFrame) return NavigationDecision.navigate;
        unawaited(_web.loadRequest(home(u, _root)));
      case Where.outside:
        // Films shown inside a page stay there. A payment page gets a window of its own.
        if (!r.isMainFrame) return NavigationDecision.navigate;
        unawaited(_outside(u));
      case Where.phone:
        unawaited(_phone(u));
    }
    return NavigationDecision.prevent;
  }

  Future<void> _outside(Uri u) async {
    final back = await Navigator.of(context).push(MaterialPageRoute<Uri>(fullscreenDialog: true, builder: (_) => OutsidePage(u, _root)));
    if (back != null) await _web.loadRequest(back);
  }

  Future<void> _back() async {
    if (_film != null) return _filmOver?.call();
    Object? moved = false;
    try {
      moved = await _web.runJavaScriptReturningResult('!!(window.nametsBack&&window.nametsBack())');
    } catch (_) {}
    if ('$moved' == 'true') return;
    // The older pages of the site have their own addresses, outside the app's pages.
    final at = Uri.tryParse(await _web.currentUrl() ?? '');
    if (at != null && !at.path.startsWith('/app')) {
      await _web.canGoBack() ? await _web.goBack() : await _web.loadRequest(Uri.parse('$_root/app/'));
      return;
    }
    await SystemNavigator.pop();
  }

  // ------------------------------------------------------------- what the page asks the phone for
  Future<void> _permission(WebViewPermissionRequest r) async {
    final wants = r.types.length == 1 && r.types.contains(WebViewPermissionResourceType.microphone);
    final ear = AudioRecorder();
    final ok = wants && await ear.hasPermission();
    unawaited(ear.dispose());
    ok ? await r.grant() : await r.deny();
  }

  Future<List<String>> _pick(FileSelectorParams p) async {
    final kinds = p.acceptTypes.expand((t) => t.split(',')).map((t) => t.trim().toLowerCase()).where((t) => t.isNotEmpty).toList();
    final pictures = kinds.isNotEmpty && kinds.every((k) => k.startsWith('image/') || const {'.png', '.jpg', '.jpeg', '.webp'}.contains(k));
    try {
      final got = await FilePicker.platform.pickFiles(type: pictures ? FileType.image : FileType.any, allowMultiple: p.mode == FileSelectorMode.openMultiple);
      return [for (final f in got?.files ?? const <PlatformFile>[]) if (f.path != null) Uri.file(f.path!).toString()];
    } catch (_) {
      return const [];
    }
  }

  Future<bool> _ask(String message, bool choice) async =>
      await showDialog<bool>(
        context: context,
        builder: (c) => AlertDialog(
          content: Text(message),
          actions: [
            if (choice) TextButton(onPressed: () => Navigator.pop(c, false), child: const Text('Cancel')),
            FilledButton(onPressed: () => Navigator.pop(c, true), child: Text(choice ? 'Yes' : 'OK')),
          ],
        ),
      ) ??
      false;

  void _filmOn(Widget film, OnHideCustomWidgetCallback over) {
    SystemChrome.setEnabledSystemUIMode(SystemUiMode.immersiveSticky);
    SystemChrome.setPreferredOrientations(const [DeviceOrientation.landscapeLeft, DeviceOrientation.landscapeRight]);
    setState(() {
      _film = film;
      _filmOver = over;
    });
  }

  void _filmOff() {
    SystemChrome.setEnabledSystemUIMode(SystemUiMode.edgeToEdge);
    SystemChrome.setPreferredOrientations(const []);
    setState(() => _film = _filmOver = null);
  }

  @override
  Widget build(BuildContext context) {
    final ink = _dark || !_ready ? Brightness.light : Brightness.dark;
    return PopScope(
      canPop: false,
      onPopInvokedWithResult: (did, _) => did ? null : _back(),
      child: AnnotatedRegion<SystemUiOverlayStyle>(
        value: SystemUiOverlayStyle(
          statusBarColor: Colors.transparent,
          systemNavigationBarColor: Colors.transparent,
          systemNavigationBarContrastEnforced: false,
          statusBarIconBrightness: ink,
          systemNavigationBarIconBrightness: ink,
          statusBarBrightness: ink == Brightness.light ? Brightness.dark : Brightness.light,
        ),
        child: Scaffold(
          backgroundColor: green,
          body: Stack(
            fit: StackFit.expand,
            children: [
              if (_film == null) WebViewWidget.fromPlatformCreationParams(params: _view()) else _film!,
              IgnorePointer(
                ignoring: _ready,
                child: AnimatedOpacity(opacity: _ready ? 0 : 1, duration: const Duration(milliseconds: 420), curve: Curves.easeOut, child: const Opening()),
              ),
            ],
          ),
        ),
      ),
    );
  }

  PlatformWebViewWidgetCreationParams _view() {
    final p = PlatformWebViewWidgetCreationParams(controller: _web.platform);
    // Drawn by the phone itself, so scrolling and glass run at the full speed of the screen.
    return _web.platform is AndroidWebViewController ? AndroidWebViewWidgetCreationParams.fromPlatformWebViewWidgetCreationParams(p, displayWithHybridComposition: true) : p;
  }
}

/// The same picture the phone shows while it starts the app, so nothing jumps.
class Opening extends StatefulWidget {
  const Opening({super.key});
  @override
  State<Opening> createState() => _OpeningState();
}

class _OpeningState extends State<Opening> with SingleTickerProviderStateMixin {
  late final _turn = AnimationController(vsync: this, duration: const Duration(seconds: 6));

  @override
  void didChangeDependencies() {
    super.didChangeDependencies();
    MediaQuery.disableAnimationsOf(context) ? _turn.stop() : _turn.repeat();
  }

  @override
  void dispose() {
    _turn.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => ColoredBox(
    color: green,
    child: Center(
      child: SizedBox.square(
        dimension: 190,
        child: Stack(
          alignment: Alignment.center,
          children: [
            RotationTransition(turns: _turn, child: const CustomPaint(size: Size.square(190), painter: _Star())),
            Image.asset('assets/images/mark.png', width: 84, semanticLabel: 'NAMETS'),
          ],
        ),
      ),
    ),
  );
}

class _Star extends CustomPainter {
  const _Star();
  @override
  void paint(Canvas canvas, Size size) {
    final line = Paint()
      ..style = PaintingStyle.stroke
      ..strokeWidth = 1.4
      ..color = gold.withValues(alpha: .75);
    canvas.translate(size.width / 2, size.height / 2);
    for (var i = 0; i < 2; i++) {
      canvas.drawRect(Rect.fromCenter(center: Offset.zero, width: size.width * .66, height: size.width * .66), line);
      canvas.rotate(.7853981633974483);
    }
  }

  @override
  bool shouldRepaint(_Star old) => false;
}
