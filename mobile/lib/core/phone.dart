import 'package:flutter/services.dart';

const _phone = MethodChannel('namets/phone');

/// A knock in the hand. Android and iPhone each have their own way to say "right"
/// and "wrong"; a phone that has neither still gives a plain tap.
Future<void> feel(String kind) async {
  try {
    await _phone.invokeMethod<void>('feel', kind);
  } catch (_) {
    await switch (kind) {
      'tick' => HapticFeedback.selectionClick(),
      'light' => HapticFeedback.lightImpact(),
      'heavy' || 'wrong' => HapticFeedback.heavyImpact(),
      _ => HapticFeedback.mediumImpact(),
    };
  }
}

/// What to do with an address the page wants to go to.
enum Where { here, ours, outside, phone }

const _ourHosts = {'namets-web.muhammad-iliyasu2348.workers.dev', 'namets-website.onrender.com', 'nametsabu.com.ng', 'www.nametsabu.com.ng'};

Where whereTo(Uri u, String root) {
  if (u.toString().startsWith('$root/') || u.toString() == root || const {'about', 'blob', 'data'}.contains(u.scheme)) return Where.here;
  if (u.scheme != 'http' && u.scheme != 'https') return Where.phone;
  return _ourHosts.contains(u.host) ? Where.ours : Where.outside;
}

/// The same page of our site, opened from the phone's own copy.
Uri home(Uri u, String root) {
  final path = u.path.isEmpty || u.path == '/' ? '/app/' : u.path;
  return Uri.parse('$root$path${u.hasQuery ? '?${u.query}' : ''}${u.hasFragment ? '#${u.fragment}' : ''}');
}

/// A name that is safe to write, with its ending.
String fileName(String name, String mime) {
  var n = name.split(RegExp(r'[/\\]')).last.replaceAll(RegExp(r'[^\w .()\-]', unicode: true), ' ').replaceAll(RegExp(r'\s+'), ' ').trim();
  n = n.replaceFirst(RegExp(r'^\.+'), '');
  if (n.isEmpty) n = 'NAMETS';
  final end = const {'application/pdf': 'pdf', 'text/csv': 'csv', 'image/png': 'png', 'image/jpeg': 'jpg', 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': 'xlsx'}[mime.split(';').first];
  if (end != null && !n.toLowerCase().endsWith('.$end')) n = '$n.$end';
  return n.length > 90 ? n.substring(n.length - 90) : n;
}
