import 'package:flutter/material.dart';

import '../core/api.dart';
import '../core/data.dart';
import '../core/prayer.dart';
import '../core/session.dart';
import '../core/store.dart';
import '../ui/form.dart';
import '../ui/kit.dart';
import '../ui/theme.dart';
import 'links.dart';
import 'me.dart';
import 'pdf.dart';
import 'web.dart';

/// "16:00:00" as people say it.
String hours(Object? t) {
  final p = '$t'.split(':').map(int.tryParse).toList();
  return p.length < 2 || p[0] == null || p[1] == null ? '' : clock(p[0]! * 60 + p[1]!);
}

/// Opens a file here when it is a PDF or a picture, and hands anything else to the phone.
void openFile(BuildContext context, String title, String url) {
  if (url.isEmpty) return context.say('There is no file for this yet.');
  final path = (Uri.tryParse(url)?.path ?? url).toLowerCase();
  if (RegExp(r'\.(png|jpe?g|webp|gif)$').hasMatch(path)) {
    context.open(
      Scaffold(
        appBar: AppBar(title: Text(title)),
        body: InteractiveViewer(
          maxScale: 5,
          child: Center(child: Pic(url, fit: BoxFit.contain, wide: 1600)),
        ),
      ),
    );
  } else if (RegExp(r'\.(docx?|pptx?|xlsx?|zip|rar|txt|epub)$').hasMatch(path)) {
    openLink(context, url);
  } else {
    context.open(PdfPage(title, url));
  }
}

class CoursesPage extends StatelessWidget {
  const CoursesPage({super.key});
  @override
  Widget build(BuildContext context) => Leaf(
    title: 'Courses and tutorials',
    note: 'Free classes by students, for students',
    tint: Pigment.verdigris,
    src: art('study-hub/path-hero'),
    path: '/courses',
    build: (context, d) {
      Widget part(Iterable<Map> l) => Group([
        for (final c in l)
          Line(
            c.s('name'),
            note: c.s('description'),
            icon: c['course_type'] == 'islamiyya' ? Icons.menu_book_outlined : Icons.functions_rounded,
            tint: c['course_type'] == 'islamiyya' ? Pigment.emerald : Pigment.lapis,
            onTap: () => context.open(CoursePage(c.s('slug'))),
          ),
      ]);
      final all = rows(d), isl = all.where((c) => c['course_type'] == 'islamiyya'), other = all.where((c) => c['course_type'] != 'islamiyya');
      return [
        const SizedBox(height: 14),
        Group([
          Line('This week’s timetable', icon: Icons.calendar_month_outlined, tint: Pigment.verdigris, onTap: () => context.open(const TimetablePage())),
          Line('CGPA calculator', icon: Icons.calculate_outlined, tint: Pigment.umber, onTap: () => context.open(const GpaPage())),
        ]),
        if (other.isNotEmpty) ...[const Heading('Tutorials'), part(other)],
        if (isl.isNotEmpty) ...[const Heading('Islamiyya'), part(isl)],
      ];
    },
  );
}

class CoursePage extends StatelessWidget {
  const CoursePage(this.slug, {super.key});
  final String slug;
  @override
  Widget build(BuildContext context) => Leaf(
    title: '',
    path: '/courses/$slug',
    tint: Pigment.verdigris,
    cover: (context, d) => Cover(title: d is Map ? d.s('name') : 'Course', note: d is Map ? d.s('description') : null, tint: Pigment.verdigris, src: art('study-hub/path-hero'), tall: 250),
    build: (context, d) {
      d as Map;
      final tutors = d.l('tutors').cast<Map>(), now = DateTime.now().subtract(const Duration(days: 1));
      final next = d.l('sessions').cast<Map>().where((s) => DateTime.tryParse(s.s('date'))?.isAfter(now) ?? false).toList()..sort((a, b) => a.s('date').compareTo(b.s('date')));
      return [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 0),
          child: Doing('Register for this course', () async {
            if (!session.on) return context.open(const SignIn());
            await api.post('/tutorials/$slug/enroll');
            if (context.mounted) context.say('You are registered. Classes will show on your dashboard.');
          }),
        ),
        if (next.isNotEmpty) ...[
          const Heading('Coming classes'),
          Group([for (final s in next) Line('${dayOf(s['date'], week: true)}, ${hours(s['start_time'])}', note: '${s['title']}\n${s['location']}', icon: Icons.schedule_rounded, tint: Pigment.verdigris)]),
        ],
        if (d.l('materials').isNotEmpty) ...[
          const Heading('Materials'),
          Group([
            for (final m in d.l('materials').cast<Map>())
              Line(m.s('title'), note: m.s('description'), icon: Icons.picture_as_pdf_outlined, tint: Pigment.vermilion, onTap: () => openFile(context, m.s('title'), m.s('file'))),
          ]),
        ],
        if (tutors.isNotEmpty) ...[
          const Heading('Tutors'),
          Group([for (final t in tutors) Line(t.s('name'), note: t.s('bio'), lead: Face(t.s('photo'), t.s('name'), size: 46))]),
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 0),
            child: OutlinedButton(
              onPressed: () => needSignIn(
                context,
                () => FormPage(
                  title: 'Rate a tutor',
                  note: 'Only students registered for ${d['name']} can do this.',
                  asks: [
                    Ask('tutor_id', 'Tutor', sort: Sort.choice, options: choices(tutors), start: '${tutors.first['id']}'),
                    const Ask('rating', 'How were the classes?', sort: Sort.choice, options: [('5', 'Excellent'), ('4', 'Good'), ('3', 'Fair'), ('2', 'Poor'), ('1', 'Very poor')]),
                    const Ask('comments', 'Anything to add?', sort: Sort.long, need: false),
                  ],
                  button: 'Send my rating',
                  done: 'Thank you. Your rating was sent.',
                  send: (v) => api.post('/courses/$slug/evaluate', {'tutor_id': int.parse('${v['tutor_id']}'), 'rating': int.parse('${v['rating']}'), 'comments': v['comments'] ?? ''}),
                ),
              ),
              child: const Text('Rate a tutor'),
            ),
          ),
        ],
        if (d.l('evaluations').isNotEmpty) ...[
          const Heading('Tests and exams'),
          Group([for (final e in d.l('evaluations').cast<Map>()) Line(e.s('title'), note: '${dayOf(e['date'])}, out of ${e['total_marks']}', icon: Icons.fact_check_outlined, tint: Pigment.umber)]),
        ],
      ];
    },
  );
}

class TimetablePage extends StatefulWidget {
  const TimetablePage({super.key});
  @override
  State<TimetablePage> createState() => _TimetablePageState();
}

class _TimetablePageState extends State<TimetablePage> {
  late String _at = store.word('timetable', 'level1');
  @override
  Widget build(BuildContext context) => Leaf(
    title: 'Timetable',
    tint: Pigment.verdigris,
    tall: 220,
    path: '/timetables',
    build: (context, d) {
      final all = (_at == 'islamiyya' ? (d as Map).l('islamiyya') : (d as Map).m('tutorial').l(_at)).cast<Map>().toList(), today = zaria().weekday;
      final days = {for (final r in all) r.i('day')}.toList()..sort((a, b) => (a - today) % 7 - (b - today) % 7);
      return [
        const SizedBox(height: 16),
        Picks(const [('level1', 'Level 100'), ('level2', 'Level 200'), ('islamiyya', 'Islamiyya')], _at, (v) => setState(() => store.setWord('timetable', _at = v)), tint: Pigment.verdigris),
        if (all.isEmpty) const Empty('Nothing on this timetable yet.', icon: Icons.calendar_month_outlined),
        for (final day in days) ...[
          Heading(day == today ? 'Today' : all.firstWhere((r) => r['day'] == day).s('day_display')),
          Group([
            for (final r in all.where((r) => r['day'] == day))
              Line(
                r.s('course_name'),
                note: r.s('venue'),
                icon: Icons.schedule_rounded,
                tint: day == today ? Pigment.vermilion : Pigment.verdigris,
                tail: Text('${r['time_start']}\n${r['time_end']}', textAlign: TextAlign.right, style: context.type.labelMedium),
              ),
          ]),
        ],
      ];
    },
  );
}

class ExamsPage extends StatelessWidget {
  const ExamsPage({super.key});
  @override
  Widget build(BuildContext context) => Leaf(
    title: 'Exams and results',
    note: 'Your own results show on your dashboard',
    tint: Pigment.umber,
    path: '/exams',
    build: (context, d) => [
      Padding(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 16),
        child: FilledButton(onPressed: () => context.open(const DashboardPage()), child: const Text('See my results')),
      ),
      Group([
        for (final e in rows(d))
          Line(e.s('title'), note: '${e['description']}\n${dayOf(e['date']) ?? ''}', icon: Icons.fact_check_outlined, tint: Pigment.umber, onTap: () => context.open(ExamPage(e.i('id'), e.s('title')))),
      ]),
    ],
  );
}

/// Marks are read from the site each time and looked up by the student's own number.
class ExamPage extends StatefulWidget {
  const ExamPage(this.id, this.title, {super.key});
  final int id;
  final String title;
  @override
  State<ExamPage> createState() => _ExamPageState();
}

class _ExamPageState extends State<ExamPage> {
  List<Map>? _found;
  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: Text(widget.title)),
    body: ListView(
      padding: const EdgeInsets.fromLTRB(20, 10, 20, 40),
      children: [
        Questions(
          asks: [Ask('student', 'Your registration number', start: session.me.s('matric_number'), least: 4)],
          button: 'Find my result',
          send: (v) async {
            final no = '${v['student']}'.toLowerCase();
            final d = await api.fresh('/exams/${widget.id}?student=${Uri.encodeQueryComponent('${v['student']}')}') as Map;
            setState(() => _found = d.l('results').cast<Map>().where((r) => r.s('registration_number').toLowerCase() == no).toList());
          },
        ),
        const SizedBox(height: 22),
        if (_found?.isEmpty ?? false) const Empty('No result has that number. Check it, or ask your tutor.', icon: Icons.search_off_rounded),
        for (final r in _found ?? const <Map>[])
          Panel(
            child: Column(
              children: [
                Text(r.s('student_name'), textAlign: TextAlign.center, style: context.type.titleMedium),
                Text('${r['marks_obtained']}  ${r['grade']}', style: context.type.displaySmall),
                if (r.s('remarks').isNotEmpty) Text(r.s('remarks'), textAlign: TextAlign.center, style: context.type.bodyMedium),
              ],
            ),
          ),
      ],
    ),
  );
}

class LibraryPage extends StatefulWidget {
  const LibraryPage({super.key});
  @override
  State<LibraryPage> createState() => _LibraryPageState();
}

class _LibraryPageState extends State<LibraryPage> {
  String _q = '';
  @override
  Widget build(BuildContext context) => Leaf(
    title: 'Library',
    tint: Pigment.umber,
    src: art('study-hub/lib-hadith'),
    path: '/library',
    build: (context, d) {
      final all = rows(d), hit = all.where((b) => '${b['title']} ${b['author']} ${b['category']}'.toLowerCase().contains(_q.toLowerCase())).toList();
      return [
        if (all.isNotEmpty) Find('A title or an author', (v) => setState(() => _q = v)) else const SizedBox(height: 14),
        if (hit.isEmpty)
          Empty(
            all.isEmpty ? 'The library has no books yet. Notes and past questions are under Resources.' : 'No book has that name.',
            icon: Icons.local_library_outlined,
            action: all.isEmpty ? 'Open resources' : null,
            onAction: () => context.open(const ResourcesPage()),
          )
        else
          Tiles([
            for (final b in hit)
              Panel(
                padding: EdgeInsets.zero,
                onTap: () => openFile(context, b.s('title'), b.s('file')),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Expanded(child: Pic(b.s('cover'), wide: 500)),
                    Padding(
                      padding: const EdgeInsets.all(12),
                      child: Text('${b['title']}\n${b['author']}', maxLines: 3, overflow: TextOverflow.ellipsis, style: context.type.labelLarge),
                    ),
                  ],
                ),
              ),
          ]),
      ];
    },
  );
}

class ResourcesPage extends StatefulWidget {
  const ResourcesPage({super.key});
  @override
  State<ResourcesPage> createState() => _ResourcesPageState();
}

class _ResourcesPageState extends State<ResourcesPage> {
  String _q = '';
  @override
  Widget build(BuildContext context) => Leaf(
    title: 'Resources',
    note: 'Notes, past questions and guides shared by members',
    tint: Pigment.lapis,
    path: '/resources',
    build: (context, d) {
      final hit = rows(d).where((r) => '${r['title']} ${r['description']}'.toLowerCase().contains(_q.toLowerCase())).toList();
      return [
        Find('Search the resources', (v) => setState(() => _q = v)),
        if (hit.isEmpty)
          const Empty('Nothing matches yet.', icon: Icons.folder_off_outlined)
        else
          Group([for (final r in hit) Line(r.s('title'), note: r.s('description'), icon: Icons.description_outlined, tint: Pigment.lapis, onTap: () => openFile(context, r.s('title'), r.s('file')))]),
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 20, 16, 0),
          child: OutlinedButton(
            onPressed: () => context.open(
              FormPage(
                title: 'Share a resource',
                note: 'It shows once an admin has looked at it.',
                asks: [
                  const Ask('title', 'Title'),
                  const Ask('description', 'What is in it?', sort: Sort.long),
                  Ask('submitted_by', 'Your name', start: session.me.s('full_name')),
                  Ask('email', 'Your email', sort: Sort.email, start: session.me.s('email')),
                  const Ask('file', 'Choose the file', sort: Sort.file, help: 'PDF, Word, PowerPoint or a picture, up to 10 MB'),
                ],
                button: 'Send it',
                done: 'Jazakallahu khayran. It will show once it is approved.',
                send: (v) => api.form('/academics/submit-resource/', {...v}..remove('file'), fileField: 'file', filePath: '${v['file']}'),
              ),
            ),
            child: const Text('Share a resource'),
          ),
        ),
      ];
    },
  );
}

class IslamiyyaPage extends StatelessWidget {
  const IslamiyyaPage({super.key});
  @override
  Widget build(BuildContext context) => Leaf(
    title: 'Islamiyya',
    note: 'Qur’an, Arabic and the basics, at the mosque',
    tint: Pigment.emerald,
    src: art('study-hub/level-4-quran'),
    path: '/islamiyya',
    build: (context, d) {
      final set = (d as Map).m('settings'), fee = double.tryParse(set.s('registration_fee')) ?? 0;
      return [
        const SizedBox(height: 16),
        if (d.b('open')) ...[
          Say('Registration for ${set['academic_session']} is open. ${fee > 0 ? 'The fee is ${money(fee)}.' : 'It is free.'}\n${set['instructions']}'.trim(), pad: const EdgeInsets.fromLTRB(20, 0, 20, 14)),
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: FilledButton(
              onPressed: () => context.open(
                FormPage(
                  title: 'Register for Islamiyya',
                  asks: [
                    Ask('name', 'Full name', start: session.me.s('full_name')),
                    Ask('email', 'Email', sort: Sort.email, start: session.me.s('email')),
                    Ask('gender', 'Gender', sort: Sort.choice, options: choices(d.l('genders'))),
                    const Ask('phone', 'Phone number', sort: Sort.phone),
                    Ask('department', 'Department', start: session.me.s('department')),
                    Ask('registration_number', 'Registration number', start: session.me.s('matric_number')),
                    Ask('level', 'Level', sort: Sort.choice, options: choices(d.l('levels'))),
                    Ask('courses', 'Courses you want', sort: Sort.many, options: choices(d.l('courses'))),
                    const Ask('other_course', 'Another course', need: false),
                    const Ask('photo', 'Add a passport photo', sort: Sort.file, need: false, types: ['jpg', 'jpeg', 'png']),
                  ],
                  button: 'Register',
                  done: 'You are registered. Your application number is on your dashboard and in your email.',
                  send: (v) => api.form('/academics/islamiyya/register/', {...v}..remove('photo'), fileField: v['photo'] == null ? null : 'photo', filePath: v['photo'] as String?),
                ),
              ),
              child: const Text('Register'),
            ),
          ),
        ] else
          const Empty('Registration is closed now. We will announce when it opens.', icon: Icons.event_busy_outlined),
        const Heading('Already registered?'),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: OutlinedButton(onPressed: () => openOnSite(context, 'Application status', '/app/academics/islamiyya/status'), child: const Text('Check my application')),
        ),
        Bit('/courses', (context, c) {
          final l = rows(c).where((x) => x['course_type'] == 'islamiyya');
          return Column(
            children: [
              if (l.isNotEmpty) const Heading('Classes'),
              Group([for (final x in l) Line(x.s('name'), note: x.s('description'), icon: Icons.menu_book_outlined, tint: Pigment.emerald, onTap: () => context.open(CoursePage(x.s('slug'))))]),
            ],
          );
        }),
      ];
    },
  );
}

const _scales = {
  '5.0': {'A': 5.0, 'B': 4.0, 'C': 3.0, 'D': 2.0, 'E': 1.0, 'F': 0.0},
  '4.0': {'A': 4.0, 'B': 3.0, 'C': 2.0, 'D': 1.0, 'E': 0.0, 'F': 0.0},
};

double? cgpa(List<Map> rows, {String scale = '5.0', double before = 0, double beforeUnits = 0}) {
  var points = before * beforeUnits, units = beforeUnits;
  for (final r in rows) {
    final u = double.tryParse(r.s('units')) ?? 0, p = _scales[scale]![r['grade']];
    if (u <= 0 || p == null) continue;
    points += u * p;
    units += u;
  }
  return units == 0 ? null : points / units;
}

String degree(double g) => g >= 4.5
    ? 'First class'
    : g >= 3.5
    ? 'Second class, upper division'
    : g >= 2.4
    ? 'Second class, lower division'
    : g >= 1.5
    ? 'Third class'
    : 'Below 1.50, which is probation';

class GpaPage extends StatefulWidget {
  const GpaPage({super.key});
  @override
  State<GpaPage> createState() => _GpaPageState();
}

class _GpaPageState extends State<GpaPage> {
  late final List<Map> _rows = (store.map('gpa')['rows'] as List? ?? const []).map((r) => {...r as Map}).toList();
  late final _gpa = TextEditingController(text: '${store.map('gpa')['before'] ?? ''}'), _units = TextEditingController(text: '${store.map('gpa')['units'] ?? ''}');
  String _scale = '5.0';

  @override
  void dispose() {
    _gpa.dispose();
    _units.dispose();
    super.dispose();
  }

  void _keep([VoidCallback? f]) {
    setState(f ?? () {});
    store.put('gpa', 'rows', _rows);
    store.put('gpa', 'before', _gpa.text);
    store.put('gpa', 'units', _units.text);
  }

  Future<void> _load() async {
    final all = (await Pack.find('content/level_12_courses') as List? ?? const []).cast<Map>();
    if (!mounted) return;
    final at = await sheet<(int, int)>(
      context,
      (c) => Column(
        mainAxisSize: MainAxisSize.min,
        children: [
          for (final (l, s) in const [(100, 1), (100, 2), (200, 1), (200, 2)]) Line('Level $l, ${s == 1 ? 'first' : 'second'} semester', onTap: () => Navigator.pop(c, (l, s))),
        ],
      ),
    );
    if (at == null) return;
    _keep(() {
      _rows
        ..clear()
        ..addAll([
          for (final c in all)
            if (c['level'] == at.$1 && c['semester'] == at.$2) {'name': c.s('code'), 'units': c.s('units'), 'grade': 'A'},
        ]);
    });
  }

  @override
  Widget build(BuildContext context) {
    final g = cgpa(_rows, scale: _scale, before: double.tryParse(_gpa.text) ?? 0, beforeUnits: double.tryParse(_units.text) ?? 0);
    return Scaffold(
      appBar: AppBar(title: const Text('CGPA calculator')),
      body: ListView(
        padding: const EdgeInsets.fromLTRB(16, 4, 16, 40),
        children: [
          Panel(
            color: Pigment.green,
            child: Column(
              children: [
                Text(g == null ? '0.00' : g.toStringAsFixed(2), style: context.type.displayLarge!.copyWith(color: Colors.white)),
                Text(
                  g == null ? 'Add your courses below' : (_scale == '5.0' ? degree(g) : 'On a 4-point scale'),
                  textAlign: TextAlign.center,
                  style: context.type.titleMedium!.copyWith(color: Pigment.gold),
                ),
              ],
            ),
          ),
          const SizedBox(height: 14),
          Picks(const [('5.0', '5-point scale'), ('4.0', '4-point scale')], _scale, (v) => setState(() => _scale = v), pad: EdgeInsets.zero),
          const SizedBox(height: 14),
          for (final (i, r) in _rows.indexed)
            Padding(
              key: ObjectKey(r),
              padding: const EdgeInsets.only(bottom: 10),
              child: Row(
                children: [
                  Expanded(
                    flex: 5,
                    child: TextFormField(
                      initialValue: r.s('name'),
                      decoration: const InputDecoration(labelText: 'Course'),
                      onChanged: (v) => _keep(() => r['name'] = v),
                    ),
                  ),
                  const SizedBox(width: 8),
                  Expanded(
                    flex: 3,
                    child: TextFormField(
                      initialValue: r.s('units'),
                      keyboardType: TextInputType.number,
                      decoration: const InputDecoration(labelText: 'Units'),
                      onChanged: (v) => _keep(() => r['units'] = v),
                    ),
                  ),
                  const SizedBox(width: 8),
                  DropdownButton<String>(
                    value: r.s('grade'),
                    items: [
                      for (final x in const ['A', 'B', 'C', 'D', 'E', 'F']) DropdownMenuItem(value: x, child: Text(x)),
                    ],
                    onChanged: (v) => _keep(() => r['grade'] = v),
                  ),
                  IconButton(tooltip: 'Remove', onPressed: () => _keep(() => _rows.removeAt(i)), icon: const Icon(Icons.close_rounded)),
                ],
              ),
            ),
          Wrap(
            spacing: 10,
            runSpacing: 8,
            children: [
              OutlinedButton.icon(onPressed: () => _keep(() => _rows.add({'name': '', 'units': '3', 'grade': 'A'})), icon: const Icon(Icons.add_rounded), label: const Text('Add a course')),
              OutlinedButton(onPressed: _load, child: const Text('Fill in a semester')),
            ],
          ),
          const SizedBox(height: 22),
          Text('What you had before', style: context.type.titleMedium),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: TextField(
                  controller: _gpa,
                  keyboardType: const TextInputType.numberWithOptions(decimal: true),
                  decoration: const InputDecoration(labelText: 'CGPA'),
                  onChanged: (_) => _keep(),
                ),
              ),
              const SizedBox(width: 10),
              Expanded(
                child: TextField(
                  controller: _units,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(labelText: 'Units'),
                  onChanged: (_) => _keep(),
                ),
              ),
            ],
          ),
        ],
      ),
    );
  }
}
