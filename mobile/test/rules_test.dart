// What may and may not be inside the app, and where its links lead.
import 'dart:convert';
import 'dart:io';

import 'package:flutter_test/flutter_test.dart';
import 'package:namets/core/phone.dart';

void main() {
  const root = 'http://127.0.0.1:47615';
  Iterable<File> under(String d) => Directory(d).listSync(recursive: true).whereType<File>();

  test('links go where they should', () {
    Where w(String u) => whereTo(Uri.parse(u), root);
    expect(w('$root/app/events'), Where.here);
    expect(w('blob:$root/abc'), Where.here);
    expect(w('https://namets-website.onrender.com/app/events'), Where.ours);
    expect(w('https://checkout.paystack.com/abc'), Where.outside);
    expect(w('mailto:a@b.c'), Where.phone);
    expect(w('intent://x#Intent;end'), Where.phone);
    expect(w('http://127.0.0.1:47616/'), Where.outside);
    expect(w('https://namets-website.onrender.com.evil.example/'), Where.outside);
    expect('${home(Uri.parse('https://namets-website.onrender.com/business/paystack/callback/?reference=a%2Bb'), root)}', '$root/business/paystack/callback/?reference=a%2Bb');
    expect('${home(Uri.parse('https://nametsabu.com.ng'), root)}', '$root/app/');
  });

  test('a file name cannot leave its folder', () {
    expect(fileName('../../etc/passwd', ''), 'passwd');
    expect(fileName('..\\x', ''), 'x');
    expect(fileName('.hidden', 'application/pdf'), 'hidden.pdf');
    expect(fileName('', 'text/csv; charset=utf-8'), 'NAMETS.csv');
    expect(fileName('Result.PDF', 'application/pdf'), 'Result.PDF');
    expect(fileName('a' * 300, 'application/pdf'), endsWith('.pdf'));
  });

  // The contact page is left out: its numbers are the ones the executives publish there.
  test('no answer keys, marks, or people’s records are packed', () {
    final bad = RegExp(r'"(is_correct|correct_option|correct_answer|reg_number|reg_no|matric\w*|phone_number|password|claimer\w*|student_name)"');
    for (final f in under('assets/pack').where((f) => f.path.endsWith('.json') && !f.path.contains('/hadith/') && !f.path.endsWith('/api/contact.json'))) {
      expect(bad.firstMatch(f.readAsStringSync())?[0], isNull, reason: f.path);
    }
  });

  test('no secret is packed; the only key is the public one every visitor gets', () {
    final page = File('assets/site/index.html').readAsStringSync();
    for (final m in RegExp(r'eyJ[\w-]+\.(eyJ[\w-]+)\.[\w-]+').allMatches(page)) {
      expect((jsonDecode(utf8.decode(base64Url.decode(base64Url.normalize(m[1]!)))) as Map)['role'], 'anon');
    }
    final secret = RegExp(r'sk_(live|test)_\w+|service_role|sb_secret_\w+|postgres(ql)?://\w+:|-----BEGIN [A-Z ]*PRIVATE KEY|CLOUDINARY_URL|SECRET_KEY\s*=');
    for (final f in under('assets/site').followedBy(under('lib')).where((f) => RegExp(r'\.(html|js|json|dart|css)$').hasMatch(f.path))) {
      expect(secret.firstMatch(f.readAsStringSync())?[0], isNull, reason: f.path);
    }
  });

  test('every packed folder is listed, so nothing is left out of the app', () {
    final listed = RegExp(r'- (assets/\S+/)').allMatches(File('pubspec.yaml').readAsStringSync()).map((m) => m[1]).toSet();
    final have = {for (final f in under('assets').where((f) => !f.path.endsWith('.DS_Store'))) '${f.parent.path}/'};
    expect(have.difference(listed), isEmpty);
    expect(listed.difference(have), isEmpty);
  });

  test('the app is packed with the same build as the website', () {
    String entry(String s) => RegExp(r'chunk-app-[\w-]+\.js').firstMatch(s)![0]!;
    final e = entry(File('assets/site/index.html').readAsStringSync());
    expect(File('assets/site/spa/$e').existsSync(), isTrue);
    expect(entry(File('../static/spa/index.html').readAsStringSync()), e);
  });
}
