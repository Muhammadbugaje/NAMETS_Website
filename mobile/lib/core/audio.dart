import 'dart:async';
import 'dart:io';

import 'package:flutter/foundation.dart';
import 'package:just_audio/just_audio.dart';

import 'api.dart';
import 'data.dart';

/// Where one ayah by one reciter is kept on the internet. Most are on one server,
/// some only in the larger size; the others carry their own address.
String recitation(String reciter, Map a) {
  final own = Pack.reciters[reciter] ?? '';
  if (own.isNotEmpty) return own.replaceAll('{surah}', '${a['surah']}'.padLeft(3, '0')).replaceAll('{ayah}', '${a['number']}'.padLeft(3, '0'));
  return 'https://cdn.islamic.network/quran/audio/${const {'ar.minshawi', 'ar.muhammadayyoub'}.contains(reciter) ? 128 : 64}/$reciter/${a['global']}.mp3';
}

/// One voice for the whole app: starting a sound stops the one before it.
class Voice extends ChangeNotifier {
  AudioPlayer? _player;
  AudioPlayer get player => _player ??= _make();

  /// What is playing now, as a name the screen chose. Empty when silent.
  String on = '';
  bool failed = false;
  bool paused = false;

  /// The ayah being recited, when a surah is playing.
  int surah = 0, ayah = 0;
  List<int> _numbers = const [];
  int _turn = 0;

  AudioPlayer _make() {
    final p = AudioPlayer();
    p.currentIndexStream.listen((i) {
      if (i != null && surah > 0 && i < _numbers.length && _numbers[i] != ayah) {
        ayah = _numbers[i];
        notifyListeners();
      }
    });
    return p;
  }

  /// Every sound goes through here, so tests can stand in for the speaker.
  @protected
  Future<void> run(String name, Future<void> Function() load) async {
    final mine = ++_turn;
    on = name;
    failed = paused = false;
    notifyListeners();
    try {
      await player.stop();
      await _listening?.cancel();
      await player.setSpeed(1);
      await load();
      if (mine != _turn) return;
      await player.play();
    } catch (_) {
      if (mine == _turn) failed = true;
    }
    if (mine == _turn && !paused) {
      on = '';
      surah = ayah = 0;
      notifyListeners();
    }
  }

  /// The name of a letter ('n') or the letter with a short vowel ('a', 'i', 'u').
  Future<void> letter(String code, String kind) {
    surah = 0;
    return run('$code-$kind', () => player.setAsset('assets/letters/$code-$kind.mp3'));
  }

  /// A word from Shaykh al-Husary's teaching recitation. Every one is in the app.
  Future<void> word(List c, {double speed = 1}) {
    surah = 0;
    return run('w${c.join('-')}', () async {
      await player.setSpeed(speed);
      await player.setAsset('assets/audio/words/${c.join('-')}.m4a');
    });
  }

  /// A sound recorded on this phone.
  Future<void> own(String path) {
    surah = 0;
    return run('own', () => player.setFilePath(path));
  }

  /// Where one ayah is heard from: inside the app, a download, or the internet.
  static Future<AudioSource> _ayah(Map a, int surah, String reciter, Directory? kept) async {
    final g = a['global'];
    if (reciter == 'ar.alafasy' && Pack.recited.contains(surah)) return AudioSource.asset('assets/audio/quran/$g.m4a');
    final f = kept == null ? null : File('${kept.path}/$g.mp3');
    return f != null && f.existsSync() ? AudioSource.file(f.path) : AudioSource.uri(Uri.parse(recitation(reciter, a)));
  }

  /// Recites a surah from one ayah to its end, without a gap between them.
  Future<void> recite(int number, List ayahs, int from, String reciter, {bool only = false, int repeat = 1}) async {
    var rest = ayahs.where((a) => only ? a['number'] == from : (a['number'] as int) >= from).toList();
    if (repeat > 1) rest = [for (var i = 0; i < repeat; i++) ...rest];
    _numbers = [for (final a in rest) a['number'] as int];
    final kept = await api.dir('quran/$reciter');
    final all = [for (final a in rest) await _ayah(a as Map, number, reciter, kept)];
    surah = number;
    ayah = from;
    return run('quran', () => player.setAudioSource(ConcatenatingAudioSource(useLazyPreparation: true, children: all)));
  }

  /// Reads English or Arabic aloud, a few sentences at a time. [step] says which piece is on.
  Future<void> read(String name, List<(String, String)> pieces, {void Function(int)? step, double speed = 1}) {
    surah = 0;
    final parts = <AudioSource>[], owner = <int>[];
    for (final (i, p) in pieces.indexed) {
      for (final bit in breaths(p.$2)) {
        final arabic = p.$1 == 'ar';
        parts.add(AudioSource.uri(Uri.parse('$site/api/tts?lang=${p.$1}&voice=${arabic ? 'ar-google' : 'en-google-uk'}&text=${Uri.encodeQueryComponent(bit)}')));
        owner.add(i);
      }
    }
    return run(name, () async {
      await player.setSpeed(speed);
      final sub = player.currentIndexStream.listen((i) => i != null && i < owner.length ? step?.call(owner[i]) : null);
      try {
        await player.setAudioSource(ConcatenatingAudioSource(useLazyPreparation: true, children: parts));
      } catch (_) {
        await sub.cancel();
        rethrow;
      }
      _listening = sub;
    });
  }

  StreamSubscription? _listening;

  /// Pieces short enough for the reading voice, cut at the end of a sentence or a comma.
  static List<String> breaths(String text, [int most = 185]) {
    final out = <String>[];
    var now = '';
    for (final w in text.replaceAll(RegExp(r'\s+'), ' ').trim().split(' ')) {
      if (now.length + w.length + 1 > most) {
        final cut = now.lastIndexOf(RegExp(r'[.!?;:,،۔]\s'));
        if (cut > most * .35) {
          out.add(now.substring(0, cut + 1).trim());
          now = now.substring(cut + 1).trim();
        } else {
          out.add(now);
          now = '';
        }
      }
      now = now.isEmpty ? w : '$now $w';
    }
    if (now.isNotEmpty) out.add(now);
    return out;
  }

  void pause() {
    paused = true;
    player.pause();
    notifyListeners();
  }

  Future<void> resume() async {
    final mine = _turn;
    paused = false;
    notifyListeners();
    await player.play();
    if (mine == _turn && !paused) hush();
  }

  void hush() {
    _turn++;
    on = '';
    paused = false;
    surah = ayah = 0;
    _player?.stop();
    notifyListeners();
  }
}

Voice voice = Voice();
