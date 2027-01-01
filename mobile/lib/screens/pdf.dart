import 'dart:io';

import 'package:flutter/material.dart';
import 'package:flutter/services.dart';
import 'package:share_plus/share_plus.dart';

import '../core/api.dart';
import '../ui/kit.dart';
import '../ui/theme.dart';

/// Reads a PDF inside the app. Android draws the pages itself, so nothing else is needed.
class PdfPage extends StatefulWidget {
  const PdfPage(this.title, this.url, {super.key, this.private = false});
  final String title, url;

  /// A member's own paper goes in the folder that is emptied at sign-out.
  final bool private;
  @override
  State<PdfPage> createState() => _PdfPageState();
}

class _PdfPageState extends State<PdfPage> {
  static const _pages = MethodChannel('namets/pdf');
  File? _file;
  int _count = 0;
  double _share = 0;
  Object? _error;
  final _kept = <int, Future<Uint8List?>>{};

  @override
  void initState() {
    super.initState();
    _open();
  }

  Future<void> _open() async {
    setState(() => _error = null);
    try {
      final f = await api.file(widget.url, folder: widget.private ? 'private' : 'files', progress: (p) => mounted ? setState(() => _share = p) : null);
      final n = await _pages.invokeMethod<int>('open', f!.path) ?? 0;
      if (!mounted) return;
      setState(() {
        _file = f;
        _count = n;
      });
    } on PlatformException {
      if (mounted) setState(() => _error = ApiError('This file is not a PDF that can be shown here.'));
    } catch (e) {
      if (mounted) setState(() => _error = e);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(
      title: Text(widget.title),
      actions: [
        if (_file != null)
          IconButton(
            tooltip: 'Save or share',
            onPressed: () => Share.shareXFiles([XFile(_file!.path, mimeType: 'application/pdf', name: '${widget.title}.pdf')]),
            icon: const Icon(Icons.ios_share_rounded),
          ),
      ],
    ),
    body: _error != null
        ? Empty(why(_error!), icon: Icons.description_outlined, action: 'Try again', onAction: _open)
        : _file == null
        ? Center(
            child: SizedBox(
              width: 180,
              child: LinearProgressIndicator(value: _share == 0 ? null : _share, borderRadius: BorderRadius.circular(4)),
            ),
          )
        : LayoutBuilder(
            builder: (context, box) {
              final wide = (box.maxWidth * MediaQuery.devicePixelRatioOf(context)).clamp(600, 1600).round();
              return InteractiveViewer(
                maxScale: 4,
                child: ListView.separated(
                  padding: const EdgeInsets.all(10),
                  itemCount: _count,
                  separatorBuilder: (_, _) => const SizedBox(height: 10),
                  itemBuilder: (context, i) => FutureBuilder(
                    future: _kept[i] ??= _pages.invokeMethod<Uint8List>('page', {'path': _file!.path, 'page': i, 'width': wide}),
                    builder: (context, s) => s.data == null
                        ? AspectRatio(aspectRatio: .707, child: ColoredBox(color: context.type.bodySmall!.color!.withValues(alpha: .08)))
                        : Image.memory(s.data!, semanticLabel: 'Page ${i + 1}', gaplessPlayback: true),
                  ),
                ),
              );
            },
          ),
  );
}
