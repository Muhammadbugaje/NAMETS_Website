import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:share_plus/share_plus.dart';

/// Reads a PDF inside the app. The phone draws the pages itself, so nothing else is needed.
class PdfPage extends StatefulWidget {
  const PdfPage(this.file, {super.key});
  final File file;
  @override
  State<PdfPage> createState() => _PdfPageState();
}

class _PdfPageState extends State<PdfPage> {
  static const _pages = MethodChannel('namets/pdf');
  int? _count;
  final _kept = <int, Future<Uint8List?>>{};

  @override
  void initState() {
    super.initState();
    _pages.invokeMethod<int>('open', widget.file.path).catchError((_) => 0).then((n) => mounted ? setState(() => _count = n ?? 0) : null);
  }

  void _send() => Share.shareXFiles([XFile(widget.file.path, mimeType: 'application/pdf')]);

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      title: Text(widget.file.uri.pathSegments.last.replaceFirst(RegExp(r'\.pdf$', caseSensitive: false), ''), style: Theme.of(context).textTheme.titleMedium),
      actions: [IconButton(tooltip: 'Save or share', onPressed: _send, icon: const Icon(Icons.ios_share_rounded))],
    ),
    body: switch (_count) {
      null => const Center(child: CircularProgressIndicator()),
      0 => Center(
        child: Padding(
          padding: const EdgeInsets.all(32),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Text('This file cannot be shown here. You can open it in another app.', textAlign: TextAlign.center),
              const SizedBox(height: 16),
              FilledButton(onPressed: _send, child: const Text('Open in another app')),
            ],
          ),
        ),
      ),
      final n => LayoutBuilder(
        builder: (context, box) {
          final wide = (box.maxWidth * MediaQuery.devicePixelRatioOf(context)).clamp(600, 1600).round();
          return InteractiveViewer(
            maxScale: 4,
            child: ListView.separated(
              padding: EdgeInsets.fromLTRB(10, 10, 10, 10 + MediaQuery.viewPaddingOf(context).bottom),
              itemCount: n,
              separatorBuilder: (_, _) => const SizedBox(height: 10),
              itemBuilder: (context, i) => FutureBuilder(
                future: _kept[i] ??= _pages.invokeMethod<Uint8List>('page', {'path': widget.file.path, 'page': i, 'width': wide}),
                builder: (context, s) => s.data == null
                    ? const AspectRatio(aspectRatio: .707, child: ColoredBox(color: Color(0x14888888)))
                    : Image.memory(s.data!, semanticLabel: 'Page ${i + 1} of $n', gaplessPlayback: true),
              ),
            ),
          );
        },
      ),
    },
  );
}
