import 'package:flutter/material.dart';
import 'package:webview_flutter/webview_flutter.dart';

import '../core/phone.dart';

/// A page that is not ours, such as the payment page. It says whose page it is, and
/// when it sends the reader back to NAMETS this closes and hands over the address.
class OutsidePage extends StatefulWidget {
  const OutsidePage(this.url, this.root, {super.key});
  final Uri url;
  final String root;
  @override
  State<OutsidePage> createState() => _OutsidePageState();
}

class _OutsidePageState extends State<OutsidePage> {
  late final WebViewController _web;
  late String _host = widget.url.host;
  int _share = 0;
  bool _over = false;

  @override
  void initState() {
    super.initState();
    _web = WebViewController()
      ..setJavaScriptMode(JavaScriptMode.unrestricted)
      ..setNavigationDelegate(
        NavigationDelegate(
          onProgress: (p) => setState(() => _share = p),
          onUrlChange: (c) => setState(() => _host = Uri.tryParse(c.url ?? '')?.host ?? _host),
          onNavigationRequest: (r) {
            final u = Uri.tryParse(r.url);
            if (!r.isMainFrame || u == null) return NavigationDecision.navigate;
            final w = whereTo(u, widget.root);
            if (u.scheme == 'about' || w == Where.outside) return NavigationDecision.navigate;
            if (w != Where.phone && !_over) {
              _over = true;
              Navigator.pop(context, w == Where.ours ? home(u, widget.root) : u);
            }
            return NavigationDecision.prevent;
          },
        ),
      )
      ..loadRequest(widget.url);
  }

  @override
  Widget build(BuildContext context) => PopScope(
    canPop: false,
    onPopInvokedWithResult: (did, _) async {
      if (did) return;
      final nav = Navigator.of(context);
      await _web.canGoBack() ? await _web.goBack() : nav.pop();
    },
    child: Scaffold(
      appBar: AppBar(
        leading: IconButton(tooltip: 'Close', onPressed: () => Navigator.of(context).pop(), icon: const Icon(Icons.close_rounded)),
        title: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            const Icon(Icons.lock_outline_rounded, size: 16),
            const SizedBox(width: 6),
            Flexible(child: Text(_host, style: Theme.of(context).textTheme.titleSmall, overflow: TextOverflow.ellipsis)),
          ],
        ),
        bottom: PreferredSize(preferredSize: const Size.fromHeight(2), child: _share < 100 ? LinearProgressIndicator(value: _share / 100, minHeight: 2) : const SizedBox(height: 2)),
      ),
      body: SafeArea(top: false, child: WebViewWidget(controller: _web)),
    ),
  );
}
