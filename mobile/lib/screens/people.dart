import 'package:flutter/material.dart';

import '../core/api.dart';
import '../core/data.dart';
import '../core/prayer.dart';
import '../core/session.dart';
import '../ui/art.dart';
import '../ui/form.dart';
import '../ui/kit.dart';
import '../ui/theme.dart';
import 'academics.dart' show openFile;
import 'links.dart';
import 'web.dart';

class PersonPage extends StatelessWidget {
  const PersonPage(this.p, {super.key});
  final Map p;
  @override
  Widget build(BuildContext context) {
    final photo = p.s('photo').isEmpty ? p.s('image') : p.s('photo'), role = p.s('role').isEmpty ? p.s('designation') : p.s('role');
    return Scaffold(
      appBar: AppBar(),
      body: ListView(
        padding: const EdgeInsets.only(bottom: 40),
        children: [
          Center(
            child: SizedBox(
              width: 220,
              height: 270,
              child: ClipPath(
                clipper: const ArchClip(),
                child: photo.isEmpty
                    ? ColoredBox(
                        color: Pigment.green,
                        child: Center(
                          child: Text(p.s('name').isEmpty ? '' : p.s('name')[0], style: context.type.displayLarge!.copyWith(color: Colors.white)),
                        ),
                      )
                    : Pic(photo, wide: 900, align: Alignment.topCenter, label: 'Photo of ${p['name']}'),
              ),
            ),
          ),
          const SizedBox(height: 18),
          Text(p.s('name'), textAlign: TextAlign.center, style: context.type.headlineMedium),
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 4, 20, 20),
            child: Text(
              [role, p.s('year')].where((s) => s.isNotEmpty).join(', '),
              textAlign: TextAlign.center,
              style: context.type.titleMedium!.copyWith(color: context.ink.secondary),
            ),
          ),
          for (final (k, t) in const [('bio', ''), ('contribution', 'What they did'), ('manifesto', 'Manifesto'), ('contributions', 'Contributions')])
            if (p.s(k).isNotEmpty) ...[if (t.isNotEmpty) Heading(t), Say(plain(p[k]))],
          Padding(
            padding: const EdgeInsets.symmetric(horizontal: 16),
            child: Wrap(
              alignment: WrapAlignment.center,
              spacing: 10,
              children: [
                for (final (k, t) in const [('github_link', 'GitHub'), ('linkedin_link', 'LinkedIn')])
                  if (p.s(k).isNotEmpty) OutlinedButton(onPressed: () => openLink(context, p.s(k)), child: Text(t)),
              ],
            ),
          ),
        ],
      ),
    );
  }
}

/// A person as an arch with their name under it.
class PersonCard extends StatelessWidget {
  const PersonCard(this.p, {super.key});
  final Map p;
  @override
  Widget build(BuildContext context) {
    final photo = p.s('photo').isEmpty ? p.s('image') : p.s('photo'), role = p.s('role').isEmpty ? p.s('designation') : p.s('role');
    return Tap(
      label: '${p['name']}, $role',
      onTap: () => context.open(PersonPage(p)),
      child: Column(
        children: [
          Expanded(
            child: ClipPath(
              clipper: const ArchClip(),
              child: SizedBox.expand(
                child: photo.isEmpty
                    ? ColoredBox(
                        color: Pigment.green,
                        child: Center(
                          child: Text(p.s('name').isEmpty ? '' : p.s('name')[0], style: context.type.displayMedium!.copyWith(color: Colors.white)),
                        ),
                      )
                    : Pic(photo, wide: 500, align: Alignment.topCenter),
              ),
            ),
          ),
          const SizedBox(height: 8),
          Text(p.s('name'), textAlign: TextAlign.center, maxLines: 1, overflow: TextOverflow.ellipsis, style: context.type.titleSmall),
          Text(role, textAlign: TextAlign.center, maxLines: 1, overflow: TextOverflow.ellipsis, style: context.type.bodySmall),
        ],
      ),
    );
  }
}

class ExecutivesPage extends StatefulWidget {
  const ExecutivesPage({super.key});
  @override
  State<ExecutivesPage> createState() => _ExecutivesPageState();
}

class _ExecutivesPageState extends State<ExecutivesPage> {
  String? _year;
  @override
  Widget build(BuildContext context) => Leaf(
    title: 'Executives',
    note: 'The students who serve this session',
    tint: Pigment.green,
    tall: 230,
    path: '/executives',
    build: (context, d) {
      final y = _year ?? (d as Map).s('default_year');
      return [
        const SizedBox(height: 14),
        if ((d as Map).l('years').length > 1) Picks([for (final x in d.l('years')) ('$x', '$x')], y, (v) => setState(() => _year = v)),
        const SizedBox(height: 14),
        Tiles([for (final p in rows(d).where((p) => p['year'] == y)) PersonCard(p)], ratio: .66, width: 190),
      ];
    },
  );
}

class PatronsPage extends StatelessWidget {
  const PatronsPage({super.key});
  @override
  Widget build(BuildContext context) => Leaf(
    title: 'Patrons',
    note: 'People who stand behind the association',
    tint: Pigment.umber,
    tall: 230,
    path: '/patrons',
    build: (context, d) => [
      const SizedBox(height: 16),
      Tiles([for (final p in rows(d)) PersonCard(p)], ratio: .66, width: 190),
    ],
  );
}

class TeamPage extends StatelessWidget {
  const TeamPage({super.key});
  @override
  Widget build(BuildContext context) => Leaf(
    title: 'Who built this',
    tint: Pigment.lapis,
    tall: 220,
    path: '/developers',
    build: (context, d) => [
      const Heading('Developers', top: 18),
      Tiles([for (final p in rows(d)) PersonCard(p)], ratio: .66, width: 190),
      const Heading('Contributors'),
      Bit('/contributors', (context, c) => Group([for (final p in rows(c)) Line(p.s('name'), note: p.s('role'), lead: Face(p.s('photo'), p.s('name'), size: 46), onTap: () => context.open(PersonPage(p)))])),
    ],
  );
}

class AboutPage extends StatelessWidget {
  const AboutPage({super.key});
  @override
  Widget build(BuildContext context) => Leaf(
    title: 'About NAMETS',
    note: 'Muslim engineering students at ABU Zaria',
    tint: Pigment.green,
    src: art('study-hub/tree-mosque'),
    path: '/about',
    build: (context, d) {
      d as Map;
      return [
        for (final (k, t) in const [('mission_statement', 'Our mission'), ('vision_statement', 'Our vision'), ('history', 'Our history')])
          if (d.s(k).isNotEmpty) ...[Heading(t), Say(plain(d[k]))],
        if (d.l('documents').isNotEmpty) ...[
          const Heading('Documents'),
          Group([
            for (final f in d.l('documents').cast<Map>()) Line(f.s('title'), note: f.s('description'), icon: Icons.description_outlined, tint: Pigment.umber, onTap: () => openFile(context, f.s('title'), f.s('file'))),
          ]),
        ],
        const Heading('People'),
        Group([
          Line('Executives', icon: Icons.groups_outlined, tint: Pigment.emerald, onTap: () => context.open(const ExecutivesPage())),
          Line('Patrons', icon: Icons.handshake_outlined, tint: Pigment.umber, onTap: () => context.open(const PatronsPage())),
          Line('Who built this', icon: Icons.code_rounded, tint: Pigment.lapis, onTap: () => context.open(const TeamPage())),
        ]),
      ];
    },
  );
}

class ContactPage extends StatelessWidget {
  const ContactPage({super.key});
  @override
  Widget build(BuildContext context) => Leaf(
    title: 'Contact',
    tint: Pigment.lapis,
    tall: 200,
    path: '/contact',
    build: (context, d) {
      d as Map;
      final m = d.m('mosque');
      return [
        const SizedBox(height: 14),
        Group([
          for (final e in {...d.l('general_emails')}) Line('$e', icon: Icons.mail_outline_rounded, tint: Pigment.vermilion, onTap: () => openLink(context, 'mailto:$e')),
          for (final p in d.l('phones').cast<Map>())
            Line(p.s('phone_number'), note: p.s('label'), icon: Icons.call_outlined, tint: Pigment.emerald, onTap: () => openLink(context, 'tel:${p.s('phone_number').replaceAll(' ', '')}')),
          if (m.s('location').isNotEmpty) Line(m.s('location'), icon: Icons.place_outlined, tint: Pigment.umber),
        ]),
        if (d.l('socials').isNotEmpty) ...[
          const Heading('Follow us'),
          Group([for (final s in d.l('socials').cast<Map>()) Line(s.s('label'), icon: Icons.public_rounded, tint: Pigment.lapis, onTap: () => openLink(context, s.s('url')))]),
        ],
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 22, 16, 0),
          child: FilledButton(onPressed: () => openLink(context, '/support'), child: const Text('Report a problem')),
        ),
      ];
    },
  );
}

class MosquePage extends StatelessWidget {
  const MosquePage({super.key});
  @override
  Widget build(BuildContext context) => Leaf(
    title: '',
    tint: Pigment.emerald,
    path: '/mosque',
    cover: (context, d) => Cover(title: 'The mosque', note: d is Map ? d.s('location') : null, src: d is Map ? d.s('cover_url') : '', tint: Pigment.emerald, tall: 360),
    build: (context, d) {
      d as Map;
      final photos = d.l('photos').cast<Map>();
      Line? who(String k, String role) => d.s('${k}_name').isEmpty
          ? null
          : Line(
              d.s('${k}_name'),
              note: [role, d.s('${k}_phone')].where((s) => s.isNotEmpty).join(', '),
              icon: Icons.person_outline_rounded,
              tint: Pigment.umber,
              onTap: d.s('${k}_phone').isEmpty ? null : () => openLink(context, 'tel:${d.s('${k}_phone')}'),
            );
      return [
        Say(plain(d['description']), pad: const EdgeInsets.fromLTRB(20, 18, 20, 14)),
        Group([
          Line('Prayer times', note: 'Adhan and iqama today', icon: Icons.schedule_rounded, tint: Pigment.emerald, onTap: () => context.open(const PrayerPage())),
          ?who('imam', 'Imam'),
          ?who('chairman', 'Chairman'),
          if (d.s('contact_email').isNotEmpty) Line(d.s('contact_email'), icon: Icons.mail_outline_rounded, tint: Pigment.vermilion, onTap: () => openLink(context, 'mailto:${d['contact_email']}')),
        ]),
        if (photos.length > 1) ...[
          const Heading('Photos'),
          Tiles([for (final (i, p) in photos.indexed) Photos.tile(context, photos, i, (p) => p.s('url'), p.s('caption'))], ratio: 1.2),
        ],
        if (d.l('rules').isNotEmpty) ...[const Heading('In the mosque'), for (final (i, r) in d.l('rules').cast<Map>().indexed) Line(r.s('title'), note: plain(r['content']), lead: StarMark('${i + 1}'))],
      ];
    },
  );
}

/// Photos to swipe through, full screen.
class Photos extends StatefulWidget {
  const Photos(this.all, this.at, {super.key});
  final List<(String, String)> all;
  final int at;

  static Widget tile(BuildContext context, List<Map> all, int i, String Function(Map) src, String label) => Tap(
    label: label.isEmpty ? 'Photo ${i + 1}' : label,
    onTap: () => context.open(Photos([for (final p in all) (src(p), p.s('caption'))], i)),
    child: ClipRRect(borderRadius: BorderRadius.circular(14), child: Pic(src(all[i]), wide: 600)),
  );

  @override
  State<Photos> createState() => _PhotosState();
}

class _PhotosState extends State<Photos> {
  late final _pages = PageController(initialPage: widget.at);
  late int _at = widget.at;

  @override
  void dispose() {
    _pages.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    backgroundColor: const Color(0xFF06110D),
    appBar: AppBar(
      backgroundColor: Colors.transparent,
      foregroundColor: Colors.white,
      title: Text('${_at + 1} of ${widget.all.length}', style: context.type.titleMedium!.copyWith(color: Colors.white)),
    ),
    body: Column(
      children: [
        Expanded(
          child: PageView.builder(
            controller: _pages,
            itemCount: widget.all.length,
            onPageChanged: (i) => setState(() => _at = i),
            itemBuilder: (_, i) => InteractiveViewer(
              maxScale: 4,
              child: Center(
                child: Pic(widget.all[i].$1, fit: BoxFit.contain, wide: 1600, label: widget.all[i].$2),
              ),
            ),
          ),
        ),
        if (widget.all[_at].$2.isNotEmpty)
          SafeArea(
            top: false,
            child: Padding(
              padding: const EdgeInsets.all(18),
              child: Text(
                widget.all[_at].$2,
                textAlign: TextAlign.center,
                style: context.type.bodyLarge!.copyWith(color: Colors.white),
              ),
            ),
          ),
      ],
    ),
  );
}

class GalleryPage extends StatefulWidget {
  const GalleryPage({super.key});
  @override
  State<GalleryPage> createState() => _GalleryPageState();
}

class _GalleryPageState extends State<GalleryPage> {
  String _at = '';
  @override
  Widget build(BuildContext context) => Leaf(
    title: 'Gallery',
    note: 'Pictures from NAMETS days',
    tint: Pigment.plum,
    path: '/gallery',
    build: (context, d) {
      final kinds = {for (final g in rows(d)) g.s('category'): g.s('category_label')};
      return [
        const SizedBox(height: 14),
        if (kinds.length > 1) Picks([('', 'All'), for (final e in kinds.entries) (e.key, e.value)], _at, (v) => setState(() => _at = v), tint: Pigment.plum),
        const SizedBox(height: 8),
        if (rows(d).isEmpty) const Empty('No pictures yet.', icon: Icons.photo_library_outlined),
        for (final g in rows(d).where((g) => _at.isEmpty || g['category'] == _at)) ...[
          Heading(g.s('title'), note: [dayOf(g['date']) ?? '', plain(g['description'])].where((s) => s.isNotEmpty).join('. ')),
          if (g.l('images').isEmpty)
            Padding(padding: const EdgeInsets.symmetric(horizontal: 16), child: Photo(g.s('cover_image')))
          else
            Tiles([for (var i = 0; i < g.l('images').length; i++) Photos.tile(context, g.l('images').cast<Map>().toList(), i, (p) => p.s('image'), g.l('images')[i]['caption'] ?? '')], ratio: 1.2),
        ],
      ];
    },
  );
}

class PrayerPage extends StatelessWidget {
  const PrayerPage({super.key});
  @override
  Widget build(BuildContext context) => Leaf(
    title: 'Prayer times',
    note: 'The engineering mosque, ABU Zaria',
    tint: Pigment.night,
    src: art('photos/night'),
    path: '/prayer-times',
    build: (context, d) {
      final s = (d as Map)['schedule'] as Map?, all = Prayer.read(s), now = zaria();
      if (all.isEmpty) return const [Empty('No times have been posted yet.', icon: Icons.schedule_rounded)];
      final minute = now.hour * 60 + now.minute, next = all.indexWhere((p) => p.minutes > minute), day = DateTime.tryParse('${s?['date']}');
      final old = day != null && now.difference(day).inDays > 10;
      return [
        const SizedBox(height: 16),
        for (final (i, p) in all.indexed)
          Container(
            margin: const EdgeInsets.fromLTRB(16, 0, 16, 8),
            padding: const EdgeInsets.fromLTRB(18, 14, 18, 14),
            decoration: BoxDecoration(
              color: i == (next < 0 ? 0 : next) ? Pigment.gold.withValues(alpha: context.dark ? .28 : .4) : context.ink.surfaceContainerLowest,
              borderRadius: BorderRadius.circular(18),
            ),
            child: Row(
              children: [
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(p.name, style: context.type.titleLarge),
                      if (p.iqama.isNotEmpty) Text('Iqama ${p.iqama}', style: context.type.bodySmall),
                    ],
                  ),
                ),
                Text(clock(p.minutes), style: context.type.headlineSmall),
              ],
            ),
          ),
        if (day != null)
          Say(old ? 'These times were last set on ${dayOf(s?['date'])}. Check with the mosque, because the sun has moved since.' : 'Set on ${dayOf(s?['date'])}.', pad: const EdgeInsets.fromLTRB(20, 14, 20, 0)),
      ];
    },
  );
}

class QuestionsPage extends StatefulWidget {
  const QuestionsPage({super.key});
  @override
  State<QuestionsPage> createState() => _QuestionsPageState();
}

class _QuestionsPageState extends State<QuestionsPage> {
  String _q = '';
  @override
  Widget build(BuildContext context) => Leaf(
    title: 'Questions',
    note: 'Ask the team, and read what others asked',
    tint: Pigment.umber,
    path: '/questions',
    build: (context, d) {
      final hit = rows(d).where((x) => '${x['question_text']} ${x['answer']}'.toLowerCase().contains(_q.toLowerCase())).toList();
      return [
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 16, 16, 4),
          child: FilledButton(
            onPressed: () => context.open(
              FormPage(
                title: 'Ask a question',
                note: 'The answer comes to your dashboard and your email. It may be shown here to help others, without your email.',
                asks: [
                  Ask('name', 'Your name', start: session.me.s('full_name')),
                  Ask('email', 'Your email', sort: Sort.email, start: session.me.s('email')),
                  const Ask('question_text', 'Your question', sort: Sort.long),
                ],
                button: 'Send my question',
                done: 'Your question was sent.',
                send: (v) => api.form('/community/ask/', v),
              ),
            ),
            child: const Text('Ask a question'),
          ),
        ),
        Find('Search the answers', (v) => setState(() => _q = v)),
        if (hit.isEmpty) const Empty('Nothing matches. Ask it, and you will be the first.', icon: Icons.help_outline_rounded),
        for (final x in hit)
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
            child: Panel(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(x.s('question_text'), style: context.type.titleMedium),
                  if (x.s('answer').isNotEmpty) ...[const SizedBox(height: 8), SelectableText(plain(x['answer']), style: context.type.bodyLarge)],
                ],
              ),
            ),
          ),
      ];
    },
  );
}

class LostPage extends StatefulWidget {
  const LostPage({super.key});
  @override
  State<LostPage> createState() => _LostPageState();
}

class _LostPageState extends State<LostPage> {
  String _at = '';
  @override
  Widget build(BuildContext context) => Leaf(
    title: 'Lost and found',
    tint: Pigment.vermilion,
    tall: 210,
    path: '/lostfound',
    build: (context, d) => [
      const SizedBox(height: 14),
      Picks(const [('', 'All'), ('lost', 'Lost'), ('found', 'Found')], _at, (v) => setState(() => _at = v), tint: Pigment.vermilion),
      const SizedBox(height: 12),
      for (final x in rows(d).where((x) => _at.isEmpty || x['status'] == _at))
        Padding(
          padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
          child: Panel(
            child: Row(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                if (x.s('image').isNotEmpty)
                  Padding(
                    padding: const EdgeInsets.only(right: 14),
                    child: ClipRRect(
                      borderRadius: BorderRadius.circular(12),
                      child: SizedBox.square(dimension: 92, child: Pic(x.s('image'), wide: 400)),
                    ),
                  ),
                Expanded(
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text(x.s('title'), style: context.type.titleMedium),
                      Text(x.s('description'), style: context.type.bodyMedium),
                      const SizedBox(height: 8),
                      Chip2('${x['status'] == 'found' ? 'Found' : 'Lost'} ${dayOf(x['reported_at']) ?? ''}', tint: x['status'] == 'found' ? Pigment.emerald : Pigment.vermilion),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      const Say('Is one of these yours, or have you found something? Write to the team from Support and say what it looks like.', pad: EdgeInsets.fromLTRB(20, 12, 20, 12)),
      Padding(
        padding: const EdgeInsets.symmetric(horizontal: 16),
        child: OutlinedButton(onPressed: () => openLink(context, '/support'), child: const Text('Write to the team')),
      ),
    ],
  );
}

class AwardsPage extends StatelessWidget {
  const AwardsPage({super.key});
  @override
  Widget build(BuildContext context) => Leaf(
    title: 'Certificates and awards',
    note: 'Members the association has thanked in public',
    tint: Pigment.umber,
    src: art('study-hub/certificate'),
    path: '/certificates/published',
    build: (context, d) => [
      const SizedBox(height: 14),
      if (rows(d).isEmpty) const Empty('None have been published yet.', icon: Icons.workspace_premium_outlined),
      Group([
        for (final c in rows(d))
          Line(c.s('name'), note: '${c['award_title']}\n${dayOf(c['published_at']) ?? ''}', icon: Icons.workspace_premium_outlined, tint: Pigment.umber, onTap: () => openFile(context, c.s('name'), c.s('preview_url'))),
      ]),
      if ((d as Map).b('has_next'))
        Padding(
          padding: const EdgeInsets.all(16),
          child: OutlinedButton(onPressed: () => openOnSite(context, 'Certificates', '/app/awards'), child: const Text('See the rest')),
        ),
    ],
  );
}

class ResultsPage extends StatefulWidget {
  const ResultsPage({super.key});
  @override
  State<ResultsPage> createState() => _ResultsPageState();
}

class _ResultsPageState extends State<ResultsPage> {
  String? _at;
  @override
  Widget build(BuildContext context) => Leaf(
    title: 'Competition results',
    tint: Pigment.umber,
    path: '/competition-results',
    build: (context, d) {
      final events = {for (final r in rows(d)) r.s('event')}.toList(), at = _at ?? events.firstOrNull, mine = rows(d).where((r) => r['event'] == at).toList();
      return [
        const SizedBox(height: 14),
        Picks([for (final e in events) (e, e)], at, (v) => setState(() => _at = v), tint: Pigment.umber),
        for (final c in {for (final r in mine) r.s('category')}) ...[
          Heading(c),
          Group([
            for (final r in mine.where((r) => r['category'] == c))
              Line(
                r.s('participant'),
                note: r.s('department'),
                lead: StarMark(r.s('position').replaceAll(RegExp('[^0-9]'), '')),
                tail: Text('${double.tryParse(r.s('points'))?.toStringAsFixed(0) ?? r['points']}', semanticsLabel: '${r['points']} points', style: context.type.titleSmall),
              ),
          ]),
        ],
      ];
    },
  );
}

class ApplyPage extends StatelessWidget {
  const ApplyPage({super.key});
  @override
  Widget build(BuildContext context) => Leaf(
    title: 'Join the work',
    note: 'Teach a course, or become a member',
    tint: Pigment.emerald,
    src: art('study-hub/tree-of-25'),
    path: '/apply',
    build: (context, d) {
      d as Map;
      final me = session.me;
      List<Ask> who(bool gender) => [
        Ask('name', 'Full name', start: me.s('full_name')),
        Ask('reg_number', 'Registration number', start: me.s('matric_number')),
        Ask('department', 'Department', start: me.s('department')),
        Ask('email', 'Email', sort: Sort.email, start: me.s('email')),
        const Ask('phone', 'Phone number', sort: Sort.phone),
        if (gender) Ask('gender', 'Gender', sort: Sort.choice, options: choices(d.l('genders'))),
      ];
      Widget card(String title, String text, bool open, Widget Function() form) => Padding(
        padding: const EdgeInsets.fromLTRB(16, 16, 16, 0),
        child: Panel(
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              Text(title, style: context.type.headlineSmall),
              const SizedBox(height: 8),
              Text(plain(text), style: context.type.bodyLarge),
              const SizedBox(height: 16),
              FilledButton(onPressed: open ? () => context.open(form()) : null, child: Text(open ? 'Apply' : 'Closed for now')),
            ],
          ),
        ),
      );
      return [
        card(
          'Be a tutor',
          d.s('tutor_intro'),
          d.b('tutor_open'),
          () => FormPage(
            title: 'Apply to be a tutor',
            asks: [
              ...who(false),
              const Ask('cgpa', 'CGPA'),
              const Ask('strong_courses', 'Courses you are strong in', sort: Sort.long),
              const Ask('preferred_course', 'The course you would like to teach'),
              Ask('comfort_level', 'How comfortable are you teaching?', sort: Sort.choice, options: choices(d.l('comfort_levels')), start: '3'),
              const Ask('past_experience', 'Have you taught before?', sort: Sort.long, need: false),
              const Ask('availability', 'When are you free?', need: false),
              const Ask('recommendations', 'Your ideas for us', sort: Sort.long, need: false),
            ],
            button: 'Send my application',
            done: 'Sent. We will contact you, in shaa Allah.',
            send: (v) => api.form('/community/apply/tutor/', v),
          ),
        ),
        card(
          'Be a member',
          d.s('membership_intro'),
          d.b('membership_open'),
          () => FormPage(
            title: 'Apply to be a member',
            asks: [
              ...who(true),
              Ask('islamic_knowledge', 'Islamic knowledge', sort: Sort.choice, options: choices(d.l('islamic_knowledge')), start: 'beginner'),
              Ask('quran_memorization', 'How much Qur’an do you know by heart?', sort: Sort.choice, options: choices(d.l('quran_memorization')), start: 'none'),
              if (d.l('skills').isNotEmpty) Ask('skills', 'What can you do?', sort: Sort.many, options: choices(d.l('skills')), need: false),
              const Ask('other_skill', 'Another skill', need: false),
              const Ask('how_work_with_people', 'How do you work with other people?', sort: Sort.long),
              const Ask('recommendations', 'Your ideas for us', sort: Sort.long, need: false),
            ],
            button: 'Send my application',
            done: 'Sent. We will contact you, in shaa Allah.',
            send: (v) => api.form('/community/apply/membership/', v),
          ),
        ),
      ];
    },
  );
}

class VideosPage extends StatelessWidget {
  const VideosPage({super.key});
  @override
  Widget build(BuildContext context) => Leaf(
    title: 'Video lessons',
    tint: Pigment.vermilion,
    path: '/islam/videos',
    build: (context, d) => [
      const SizedBox(height: 14),
      if (rows(d).isEmpty)
        Empty('No videos have been published yet. The guide shows the same steps in writing.', icon: Icons.play_circle_outline_rounded, action: 'Open the guide', onAction: () => context.open(const GuidePage()))
      else
        Group([
          for (final v in rows(d))
            Line(v.s('title'), note: v.s('description'), icon: Icons.play_circle_outline_rounded, tint: Pigment.vermilion, onTap: () => openOnSite(context, v.s('title'), '/app/tutorial-videos/${v['slug']}')),
        ]),
    ],
  );
}

class GuidePage extends StatelessWidget {
  const GuidePage({super.key});
  static const _parts = [
    (
      'Make an account and fill in your profile',
      '/profile',
      ['Open Me, then sign in or create an account.', 'In Profile, add your matric number, department, level and phone number. Your results find you by your matric number.'],
    ),
    ('Choose what we email you', '/dashboard', ['Open Me, then Dashboard.', 'At the bottom, turn on announcements, events or changes to prayer times.']),
    ('Register for a tutorial', '/courses', ['Open Campus, then Courses and tutorials.', 'Open a course and tap “Register for this course”. Its classes then show on your dashboard.']),
    ('Practise with CBT', '/cbt', ['Open Campus, then CBT practice, and choose a course.', 'Choose how many questions and how hard. Your score is kept on your dashboard until you remove it.']),
    ('Find your results', '/dashboard', ['Your own results show on your dashboard when they are published.', 'You can also look one up with your registration number under Exams and results.']),
    ('Register for Islamiyya', '/academics/islamiyya', ['Registration opens each session.', 'You can check your application at any time, even without an account.']),
    ('Apply to teach or to be a member', '/apply', ['Open Campus, then Join the work.', 'Your dashboard shows where your application has reached.']),
    (
      'Keep a recitation for when you are offline',
      '/islam/quran',
      [
        'The Qur’an text, the hadith and the lessons are already in the app.',
        'The short surahs, Al-Kahf, Ya-Sin, Ar-Rahman, Al-Waqi’ah and Al-Mulk can be heard offline by Mishary al-Afasy.',
        'For others, open the Qur’an, then “Recitations on this phone”.',
      ],
    ),
  ];
  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Guide')),
    body: ListView(
      padding: const EdgeInsets.only(bottom: 40),
      children: [
        for (final (t, to, steps) in _parts)
          ExpansionTile(
            title: Text(t, style: context.type.titleMedium),
            childrenPadding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
            shape: const Border(),
            expandedCrossAxisAlignment: CrossAxisAlignment.start,
            children: [
              for (final (i, s) in steps.indexed)
                Padding(
                  padding: const EdgeInsets.only(bottom: 8),
                  child: Text(steps.length == 1 ? s : '${i + 1}. $s', style: context.type.bodyLarge),
                ),
              OutlinedButton(onPressed: () => openLink(context, to), child: const Text('Take me there')),
            ],
          ),
        const Heading('Live guides', note: 'The site points at each button and explains it out loud. They use the website’s own pages.'),
        Padding(
          padding: const EdgeInsets.symmetric(horizontal: 16),
          child: FilledButton(onPressed: () => openOnSite(context, 'Live guides', '/app/guide'), child: const Text('Open the live guides')),
        ),
      ],
    ),
  );
}
