import 'dart:convert';

import 'package:flutter/material.dart';
import 'package:webview_flutter/webview_flutter.dart';

import '../core/api.dart';
import '../core/server.dart';
import '../core/session.dart';
import '../ui/kit.dart';
import '../ui/theme.dart';
import 'links.dart';

/// Opens the 3D world that is packed inside the app.
Future<void> openWorld(BuildContext context, [String prophet = '']) => context.open(WebPage('3D world', '/app/islam/prophets?world=$prophet', packed: true));

/// Opens a page of the live site inside the app, signed in as the same member.
Future<void> openOnSite(BuildContext context, String title, String path) => context.open(WebPage(title, path));

class WebPage extends StatefulWidget {
  const WebPage(this.title, this.path, {super.key, this.packed = false});
  final String title, path;
  final bool packed;
  @override
  State<WebPage> createState() => _WebPageState();
}

class _WebPageState extends State<WebPage> {
  WebViewController? _web;
  bool _ready = false, _failed = false, _left = false;
  double _share = 0;

  @override
  void initState() {
    super.initState();
    _start();
  }

  Future<void> _start() async {
    setState(() => _failed = _ready = false);
    try {
      final root = widget.packed ? await packedSite.open() : site;
      final target = widget.path.startsWith('http') ? widget.path : '$root${widget.path}';
      // The sign-in may only be handed to our own site.
      final signed = !widget.packed && session.on && target.startsWith('$site/');
      var primed = !signed;
      final web = WebViewController();
      _web = web;
      await web.setJavaScriptMode(JavaScriptMode.unrestricted);
      await web.setBackgroundColor(Pigment.night);
      await web.addJavaScriptChannel('NametsApp', onMessageReceived: (m) => m.message == 'close' && mounted ? Navigator.of(context).maybePop() : null);
      await web.setNavigationDelegate(
        NavigationDelegate(
          onProgress: (p) => mounted ? setState(() => _share = p / 100) : null,
          onPageFinished: (_) async {
            if (!primed) {
              primed = true;
              await web.runJavaScript('localStorage.setItem("namets.djangoToken", ${jsonEncode(session.token)})');
              await web.loadRequest(Uri.parse(target));
            } else if (mounted) {
              setState(() => _ready = true);
            }
          },
          // A link out of the 3D world opens the app's own page.
          onUrlChange: (c) {
            final u = Uri.tryParse(c.url ?? '');
            if (!widget.packed || _left || !mounted || u == null || !u.path.startsWith('/app/') || u.path == '/app/islam/prophets') return;
            _left = true;
            final next = screenFor('${u.path.substring(4)}${u.hasQuery ? '?${u.query}' : ''}'), nav = Navigator.of(context);
            next == null ? nav.pop() : nav.pushReplacement(MaterialPageRoute(builder: (_) => next));
          },
          onWebResourceError: (e) => e.isForMainFrame == true && mounted ? setState(() => _failed = true) : null,
        ),
      );
      await web.loadRequest(Uri.parse(signed ? '$site/api/v1/health' : target));
      if (mounted) setState(() {});
    } catch (_) {
      if (mounted) setState(() => _failed = true);
    }
  }

  Future<void> _back() async {
    if (!widget.packed && await (_web?.canGoBack() ?? Future.value(false))) {
      await _web!.goBack();
    } else if (mounted) {
      Navigator.of(context).pop();
    }
  }

  @override
  Widget build(BuildContext context) => PopScope(
    canPop: widget.packed,
    onPopInvokedWithResult: (did, _) => did ? null : _back(),
    child: Scaffold(
      backgroundColor: Pigment.night,
      appBar: widget.packed
          ? null
          : AppBar(
              title: Text(widget.title),
              actions: [IconButton(tooltip: 'Close', onPressed: () => Navigator.of(context).pop(), icon: const Icon(Icons.close_rounded))],
            ),
      body: SafeArea(
        child: Stack(
          fit: StackFit.expand,
          children: [
            if (_web != null && !_failed) WebViewWidget(controller: _web!),
            if (_failed)
              ColoredBox(
                color: context.ink.surface,
                child: Center(
                  child: Empty('This page did not open. Check your connection.', icon: Icons.cloud_off_outlined, action: 'Try again', onAction: _start),
                ),
              ),
            if (!_ready && !_failed)
              ColoredBox(
                color: Pigment.night,
                child: Center(
                  child: Column(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Text(widget.packed ? 'Opening the 3D world' : 'Opening ${widget.title.toLowerCase()}', style: context.type.titleMedium!.copyWith(color: Colors.white)),
                      const SizedBox(height: 16),
                      SizedBox(
                        width: 160,
                        child: LinearProgressIndicator(value: _share == 0 ? null : _share, color: Pigment.gold, backgroundColor: Colors.white24, borderRadius: BorderRadius.circular(4)),
                      ),
                    ],
                  ),
                ),
              ),
          ],
        ),
      ),
    ),
  );
}
