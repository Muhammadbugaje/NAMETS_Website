import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:just_audio/just_audio.dart';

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

  /// A word, cut out of Shaykh al-Husary's teaching recitation of its ayah.
  Future<void> word(List c) {
    surah = 0;
    String pad(Object n) => '$n'.padLeft(3, '0');
    final from = (c[2] as num).toInt() - 40, to = (c[3] as num).toInt() + 70;
    return run(
      'w${c.join('-')}',
      () => player.setAudioSource(
        ClippingAudioSource(
          child: AudioSource.uri(Uri.parse('https://everyayah.com/data/Husary_Muallim_128kbps/${pad(c[0])}${pad(c[1])}.mp3')),
          start: Duration(milliseconds: from < 0 ? 0 : from),
          end: Duration(milliseconds: to),
        ),
      ),
    );
  }

  /// Recites a surah from one ayah to its end, without a gap between them.
  Future<void> recite(int number, List ayahs, int from, String reciter) {
    final rest = ayahs.where((a) => (a['number'] as int) >= from).toList();
    _numbers = [for (final a in rest) a['number'] as int];
    surah = number;
    ayah = from;
    return run(
      'quran',
      () => player.setAudioSource(ConcatenatingAudioSource(useLazyPreparation: true, children: [for (final a in rest) AudioSource.uri(Uri.parse('https://cdn.islamic.network/quran/audio/128/$reciter/${a['global']}.mp3'))])),
    );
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
