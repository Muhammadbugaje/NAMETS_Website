import 'dart:async';
import 'dart:io';

import 'package:firebase_core/firebase_core.dart';
import 'package:firebase_messaging/firebase_messaging.dart';

/// Notices from NAMETS on the phone's own notification list, through Firebase.
///
/// The phone joins a topic ("announcements", "events") and the server speaks to the
/// topic, so nobody keeps a list of phones. The four values below name the Firebase
/// project. They are given at build time; without them the app has no notices and
/// says nothing about them.
class News {
  News._(this._fm);
  final FirebaseMessaging _fm;

  static const topics = {'announcements', 'events'};
  static const _key = String.fromEnvironment('FIREBASE_API_KEY'),
      _project = String.fromEnvironment('FIREBASE_PROJECT_ID'),
      _sender = String.fromEnvironment('FIREBASE_SENDER_ID'),
      _android = String.fromEnvironment('FIREBASE_ANDROID_APP_ID'),
      _ios = String.fromEnvironment('FIREBASE_IOS_APP_ID');

  static String get _app => Platform.isIOS ? _ios : _android;
  static bool get set => _key != '' && _project != '' && _sender != '' && _app != '';

  static Future<News?> start() async {
    if (!set) return null;
    try {
      await Firebase.initializeApp(
        options: FirebaseOptions(apiKey: _key, appId: _app, messagingSenderId: _sender, projectId: _project, iosBundleId: 'org.namets.app'),
      );
      return News._(FirebaseMessaging.instance);
    } catch (_) {
      // A phone without Google's services still opens the app.
      return null;
    }
  }

  static String _word(AuthorizationStatus s) => switch (s) {
    AuthorizationStatus.authorized || AuthorizationStatus.provisional => 'granted',
    AuthorizationStatus.denied => 'denied',
    _ => 'default',
  };

  /// In the words the web page already knows: granted, denied or default.
  Future<String> allowed() async => _word((await _fm.getNotificationSettings()).authorizationStatus);
  Future<String> ask() async => _word((await _fm.requestPermission()).authorizationStatus);

  /// Joins the topics that are wanted and leaves the rest.
  Future<void> follow(Iterable<dynamic> wanted) async {
    for (final t in topics) {
      try {
        wanted.contains(t) ? await _fm.subscribeToTopic(t) : await _fm.unsubscribeFromTopic(t);
      } catch (_) {
        // No connection. The page says what it wants again at the next start.
      }
    }
  }

  /// Pages to open because a notice was touched, the one that started the app included.
  Stream<String> touched() async* {
    final first = pathOf((await _fm.getInitialMessage())?.data);
    if (first != null) yield first;
    await for (final m in FirebaseMessaging.onMessageOpenedApp) {
      final p = pathOf(m.data);
      if (p != null) yield p;
    }
  }

  /// Notices that arrive while the app is open, which the phone does not show by itself.
  Stream<({String title, String? path})> get arriving => FirebaseMessaging.onMessage.where((m) => (m.notification?.title ?? '') != '').map((m) => (title: m.notification!.title!, path: pathOf(m.data)));
}

/// Only a page of our own may be opened by a notice.
String? pathOf(Map<String, dynamic>? data) {
  final p = data?['path'];
  return p is String && RegExp(r'^/app/[\w\-/]*$').hasMatch(p) ? p : null;
}
