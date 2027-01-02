// Runs the app's own copy of the website on a computer, to look at it in a browser:
//     dart run tool/serve.dart [port] [folder to keep things in] [other site]
import 'dart:io';

import 'package:namets/core/site.dart';

Future<void> main(List<String> a) async {
  final s = AppSite(
    load: (n) async {
      final f = File(n);
      return f.existsSync() ? f.readAsBytes() : null;
    },
    folder: Directory(a.length > 1 ? a[1] : Directory.systemTemp.createTempSync('namets').path),
    home: a.length > 2 ? a[2] : live,
    version: 'computer',
  )..top = 30..bottom = 16;
  stdout.writeln(await s.open(port: a.isEmpty ? 8790 : int.parse(a[0])));
}
