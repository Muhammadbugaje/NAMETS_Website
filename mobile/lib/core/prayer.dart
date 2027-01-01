/// Prayer times as the site gives them: "05:05", in Nigerian time.
class Prayer {
  const Prayer(this.name, this.minutes, this.iqama);
  final String name;
  final int minutes;
  final String iqama;

  String get time => clock(minutes);

  static const order = ['Fajr', 'Dhuhr', 'Asr', 'Maghrib', 'Isha'];

  static int? _parse(Object? v) {
    final m = RegExp(r'^(\d{1,2}):(\d{2})').firstMatch('${v ?? ''}');
    return m == null ? null : int.parse(m[1]!) * 60 + int.parse(m[2]!);
  }

  /// Leaves out any prayer whose time is missing, rather than guess it.
  static List<Prayer> read(Map? schedule) => [
    for (final n in order)
      if (_parse(schedule?[n] is Map ? schedule![n]['adhan'] : schedule?[n]) case final int m) Prayer(n, m, schedule![n] is Map && _parse(schedule[n]['iqama']) != null ? clock(_parse(schedule[n]['iqama'])!) : ''),
  ];
}

/// The clock in Zaria, whatever the phone is set to. Nigeria keeps UTC+1 all year.
DateTime zaria([DateTime? now]) => (now ?? DateTime.now()).toUtc().add(const Duration(hours: 1));

String clock(int minutes) {
  final h = minutes ~/ 60 % 24, m = minutes % 60;
  return '${h % 12 == 0 ? 12 : h % 12}:${m.toString().padLeft(2, '0')} ${h < 12 ? 'am' : 'pm'}';
}

/// The next prayer and how many minutes until it. After Isha that is tomorrow's Fajr.
(Prayer, int)? next(List<Prayer> all, DateTime now) {
  if (all.isEmpty) return null;
  final m = now.hour * 60 + now.minute;
  for (final p in all) {
    if (p.minutes > m) return (p, p.minutes - m);
  }
  return (all.first, all.first.minutes + 1440 - m);
}

String wait(int minutes) {
  final h = minutes ~/ 60, m = minutes % 60;
  return [if (h > 0) '$h hr', if (m > 0 || h == 0) '$m min'].join(' ');
}

const _months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
const _days = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];

String day(DateTime d, {bool week = false}) => '${week ? '${_days[d.weekday - 1]} ' : ''}${d.day} ${_months[d.month - 1]}${d.year == zaria().year ? '' : ' ${d.year}'}';
String? dayOf(Object? iso, {bool week = false, bool time = false}) {
  final d = DateTime.tryParse('${iso ?? ''}');
  if (d == null) return null;
  final z = d.isUtc ? zaria(d) : d;
  return day(z, week: week) + (time ? ', ${clock(z.hour * 60 + z.minute)}' : '');
}
