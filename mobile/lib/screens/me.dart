import 'dart:async';

import 'package:flutter/material.dart';

import '../core/api.dart';
import '../core/data.dart';
import '../core/prayer.dart';
import '../core/session.dart';
import '../core/store.dart';
import '../ui/art.dart';
import '../ui/form.dart';
import '../ui/kit.dart';
import '../ui/theme.dart';
import 'academics.dart' show hours;
import 'links.dart';
import 'quran.dart' show Downloads, showReading;
import 'reading.dart' show LegalPage;
import 'study.dart' show CertificatesPage;
import 'web.dart';

/// Shows a member's page, or the sign-in first.
class Mine extends StatelessWidget {
  const Mine(this.page, {super.key});
  final Widget Function() page;
  @override
  Widget build(BuildContext context) => ListenableBuilder(listenable: session, builder: (context, _) => session.on ? page() : const SignIn(inside: true));
}

Future<void> needSignIn(BuildContext context, Widget Function() page) => context.open(Mine(page));

class SignIn extends StatefulWidget {
  const SignIn({super.key, this.inside = false});

  /// True when the page that asked for it takes its place afterwards.
  final bool inside;
  @override
  State<SignIn> createState() => _SignInState();
}

class _SignInState extends State<SignIn> {
  int _at = 0;

  void _in() {
    context.say('Welcome, ${session.me.s('full_name').split(' ').first}');
    if (!widget.inside) Navigator.maybePop(context);
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(),
    body: ListView(
      padding: EdgeInsets.fromLTRB(20, 0, 20, 40 + MediaQuery.paddingOf(context).bottom),
      children: [
        const Center(
          child: Rosette(rings: 3, size: 96, child: Icon(Icons.person_rounded, color: Colors.white, size: 30)),
        ),
        const SizedBox(height: 16),
        Text(const ['Sign in', 'Create an account', 'Forgot your password?'][_at], textAlign: TextAlign.center, style: context.type.displaySmall),
        const SizedBox(height: 8),
        Text(
          const ['The same account as the NAMETS website.', 'It keeps your lessons, results and certificates.', 'We will email you a link to choose a new one.'][_at],
          textAlign: TextAlign.center,
          style: context.type.bodyLarge,
        ),
        const SizedBox(height: 26),
        switch (_at) {
          0 => Questions(
            key: const ValueKey(0),
            asks: const [
              Ask('email', 'Email', sort: Sort.email),
              Ask('password', 'Password', sort: Sort.secret),
            ],
            button: 'Sign in',
            send: (v) async {
              await session.signIn('${v['email']}', '${v['password']}');
              if (mounted) _in();
            },
          ),
          1 => Questions(
            key: const ValueKey(1),
            asks: const [
              Ask('name', 'Full name'),
              Ask('email', 'Email', sort: Sort.email),
              Ask('password', 'Password', sort: Sort.secret, least: 8, help: 'At least 8 characters'),
              Ask('terms', 'I agree to the terms and the privacy policy', sort: Sort.tick),
            ],
            button: 'Create my account',
            send: (v) async {
              await session.register('${v['name']}', '${v['email']}', '${v['password']}');
              if (mounted) _in();
            },
          ),
          _ => Questions(
            key: const ValueKey(2),
            asks: const [Ask('email', 'Email', sort: Sort.email)],
            button: 'Email me a link',
            done: 'If that address has an account, a link is on its way. Look in spam too.',
            send: (v) => api.post('/auth/forgot-password', {'email': v['email']!}),
          ),
        },
        const SizedBox(height: 10),
        if (_at != 0) TextButton(onPressed: () => setState(() => _at = 0), child: const Text('I have an account')),
        if (_at != 1) TextButton(onPressed: () => setState(() => _at = 1), child: const Text('Create an account')),
        if (_at == 0) TextButton(onPressed: () => setState(() => _at = 2), child: const Text('I forgot my password')),
        if (_at == 1)
          Wrap(
            alignment: WrapAlignment.center,
            children: [
              TextButton(onPressed: () => context.open(const LegalPage('terms', 'Terms of use')), child: const Text('Read the terms')),
              TextButton(onPressed: () => context.open(const LegalPage('privacy', 'Privacy')), child: const Text('Read the privacy policy')),
            ],
          ),
        if (_at == 0)
          Padding(
            padding: const EdgeInsets.only(top: 14),
            child: Text('Joined with Google? Tap “I forgot my password” once to choose a password, then sign in with it here.', textAlign: TextAlign.center, style: context.type.bodySmall),
          ),
      ],
    ),
  );
}

/// The last tab: the member, their things, and how the app behaves.
class MePage extends StatelessWidget {
  const MePage({super.key});
  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: session,
    builder: (context, _) {
      final me = session.me, r = session.rights, on = session.on, unread = me.i('unread_notifications');
      final office = r.l('offices').isEmpty ? '' : (r.l('offices').first as Map).s('name');
      Line site(String t, String n, IconData i, String path) => Line(t, note: n, icon: i, tint: Pigment.lapis, onTap: () => openOnSite(context, t, path));
      return Leaf(
        title: '',
        cover: (context, _) => Cover(
          title: on ? me.s('full_name') : 'Your NAMETS',
          note: on ? (office.isEmpty ? me.s('email') : office) : 'Sign in to keep your lessons, results and certificates',
          tint: Pigment.green,
          tall: 270,
          src: art('photos/stars'),
          leading: const SizedBox.shrink(),
        ),
        build: (context, _) => [
          const SizedBox(height: 16),
          if (!on)
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
              child: FilledButton(onPressed: () => context.open(const SignIn()), child: const Text('Sign in or create an account')),
            )
          else ...[
            Group([
              Line('Dashboard', note: 'Results, classes, orders and applications', icon: Icons.space_dashboard_outlined, tint: Pigment.emerald, onTap: () => context.open(const DashboardPage())),
              Line('Notifications', icon: Icons.notifications_none_rounded, tint: Pigment.vermilion, badge: unread, onTap: () => context.open(const NotificationsPage())),
              Line('Messages', note: 'Write to other members', icon: Icons.forum_outlined, tint: Pigment.lapis, onTap: () => context.open(const MessagesPage())),
              Line('Certificates', note: 'Yours, and how to earn one', icon: Icons.workspace_premium_outlined, tint: Pigment.umber, onTap: () => context.open(const CertificatesPage())),
              Line('Profile', note: '${me.i('profile_completion')}% filled in', icon: Icons.badge_outlined, tint: Pigment.verdigris, onTap: () => context.open(const ProfilePage())),
            ]),
            if (r.b('is_exco') || r.b('is_superuser') || r.b('can_use_memos') || r.b('can_manage_tasks') || r.b('can_manage_certificates')) ...[
              const Heading('Executive work', note: 'These open the site’s own pages here. The executive dashboard asks for your sign-in the first time.'),
              Group([
                site('Executive dashboard', 'Everything your office looks after', Icons.account_balance_outlined, '/dashboard/'),
                Line('Tasks', note: 'What you were given to do', icon: Icons.checklist_rounded, tint: Pigment.lapis, onTap: () => context.open(const TasksPage())),
                if (r.b('can_use_memos')) site('Memos', 'Write, route and sign', Icons.description_outlined, '/dashboard/memos/'),
                if (r.b('can_manage_islam')) site('Islam studio', 'Lessons, duas and stories', Icons.edit_note_rounded, '/dashboard/islam-studio/'),
                if (r.b('can_access_certificate_studio') || r.b('can_manage_certificates')) site('Certificate studio', 'Design and publish', Icons.workspace_premium_outlined, '/dashboard/certificate-studio/'),
                if (r.b('can_manage_community')) site('Members', 'Find and help a member', Icons.groups_outlined, '/app/admin/members'),
                if (r.b('can_assign_offices')) site('Offices', 'Who holds which office', Icons.assignment_ind_outlined, '/dashboard/roles/'),
                if (r.b('can_manage_support')) site('Support requests', 'Answer members', Icons.support_agent_rounded, '/ict/support/'),
                if (r.b('can_use_datahub')) site('Data', 'Import and export', Icons.storage_rounded, '/app/admin/data'),
                if (r.b('can_manage_settings')) site('Site settings', 'How the site looks and works', Icons.tune_rounded, '/dashboard/settings/'),
              ]),
            ],
            if (me.b('is_tutor') || r.b('is_superuser')) ...[
              const Heading('Teaching'),
              Group([site('Tutor CBT', 'Set a test and see the marks', Icons.quiz_outlined, '/app/tutor/cbt')]),
            ],
          ],
          const Heading('The app'),
          Group([
            Line('Settings', note: 'Light or dark, reciter, text size', icon: Icons.settings_outlined, tint: Pigment.plum, onTap: () => context.open(const SettingsPage())),
            Line('Recitations on this phone', note: 'Choose which surahs to keep', icon: Icons.download_outlined, tint: Pigment.verdigris, onTap: () => context.open(const Downloads())),
            Line('Guide', note: 'How to do things, step by step', icon: Icons.explore_outlined, tint: Pigment.emerald, onTap: () => openLink(context, '/guide')),
            Line('Support', note: 'Sign-in trouble, mistakes, complaints', icon: Icons.support_agent_rounded, tint: Pigment.vermilion, onTap: () => context.open(const SupportPage())),
            Line('Terms of use', icon: Icons.gavel_rounded, tint: Pigment.umber, onTap: () => context.open(const LegalPage('terms', 'Terms of use'))),
            Line('Privacy', icon: Icons.lock_outline_rounded, tint: Pigment.umber, onTap: () => context.open(const LegalPage('privacy', 'Privacy'))),
          ]),
          if (on)
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 22, 16, 0),
              child: OutlinedButton(
                onPressed: () async {
                  await session.signOut();
                  if (context.mounted) context.say('Signed out');
                },
                child: const Text('Sign out'),
              ),
            ),
        ],
      );
    },
  );
}

class NotificationsPage extends StatefulWidget {
  const NotificationsPage({super.key});
  @override
  State<NotificationsPage> createState() => _NotificationsPageState();
}

class _NotificationsPageState extends State<NotificationsPage> {
  final _leaf = GlobalKey<LeafState>();

  Future<void> _read(Map n) async {
    if (!n.b('is_read')) await api.post('/notifications/${n['id']}/read').catchError((_) => null);
    await _leaf.currentState?.refresh();
    session.refresh().ignore();
  }

  @override
  Widget build(BuildContext context) => Mine(
    () => Leaf(
      key: _leaf,
      title: 'Notifications',
      tint: Pigment.vermilion,
      tall: 200,
      path: '/notifications?limit=50',
      mine: true,
      actions: [
        IconButton(
          tooltip: 'Mark all as read',
          onPressed: () async {
            try {
              await api.post('/notifications/read-all');
              await _read(const {'is_read': true});
            } catch (e) {
              if (context.mounted) context.say(why(e));
            }
          },
          icon: const Icon(Icons.done_all_rounded, color: Colors.white),
        ),
      ],
      build: (context, d) => [
        const SizedBox(height: 14),
        if (rows(d).isEmpty)
          const Empty('Nothing yet. Results, class reminders and news come here.', icon: Icons.notifications_none_rounded)
        else
          Group([
            for (final n in rows(d))
              Line(
                n.s('title'),
                note: '${plain(n['message'])}\n${dayOf(n['created_at'], time: true) ?? ''}',
                icon: n.b('is_read') ? Icons.notifications_none_rounded : Icons.notifications_active_rounded,
                tint: n.b('is_read') ? Pigment.umber : Pigment.vermilion,
                onTap: () {
                  _read(n);
                  final to = n.s('url').isEmpty ? n.s('link') : n.s('url');
                  sheet(
                    context,
                    (c) => Padding(
                      padding: const EdgeInsets.fromLTRB(20, 4, 20, 24),
                      child: Column(
                        mainAxisSize: MainAxisSize.min,
                        crossAxisAlignment: CrossAxisAlignment.stretch,
                        children: [
                          Text(n.s('title'), style: c.type.headlineSmall),
                          const SizedBox(height: 8),
                          Flexible(
                            child: SingleChildScrollView(child: SelectableText(plain(n['message']), style: c.type.bodyLarge)),
                          ),
                          if (to.isNotEmpty) ...[
                            const SizedBox(height: 16),
                            FilledButton(
                              onPressed: () {
                                Navigator.pop(c);
                                openLink(context, to, n.s('title'));
                              },
                              child: const Text('Open'),
                            ),
                          ],
                        ],
                      ),
                    ),
                  );
                },
              ),
          ]),
      ],
    ),
  );
}

class ProfilePage extends StatelessWidget {
  const ProfilePage({super.key});
  @override
  Widget build(BuildContext context) => Mine(
    () => Leaf(
      title: 'Profile',
      note: 'Your matric number links your results to you',
      tint: Pigment.verdigris,
      tall: 210,
      path: '/profile',
      mine: true,
      build: (context, d) {
        final p = (d as Map).m('profile'), dep = p['department'];
        return [
          Padding(
            padding: const EdgeInsets.fromLTRB(20, 22, 20, 0),
            child: Questions(
              asks: [
                Ask('first_name', 'First name', start: p['first_name']),
                Ask('middle_name', 'Middle name', start: p['middle_name'], need: false),
                Ask('last_name', 'Last name', start: p['last_name']),
                Ask('phone_number', 'Phone number', sort: Sort.phone, start: p['phone_number'], need: false),
                Ask('matric_number', 'Matric number', start: p['matric_number'], need: false),
                Ask('department_id', 'Department', sort: Sort.choice, options: choices(d.l('departments')), start: dep is Map ? '${dep['id']}' : '${dep ?? ''}', need: false),
                Ask('level', 'Level', sort: Sort.choice, options: choices(d.l('levels')), start: p.s('level'), need: false),
                Ask('gender', 'Gender', sort: Sort.choice, options: choices(d.l('genders')), start: p.s('gender'), need: false),
                Ask('address', 'Address', start: p['address'], need: false),
              ],
              button: 'Save my profile',
              stay: true,
              send: (v) async {
                await api.post('/profile', {...v, if (v['department_id'] != null) 'department_id': int.parse('${v['department_id']}')});
                await session.refresh();
              },
            ),
          ),
        ];
      },
    ),
  );
}

class DashboardPage extends StatefulWidget {
  const DashboardPage({super.key});
  @override
  State<DashboardPage> createState() => _DashboardPageState();
}

class _DashboardPageState extends State<DashboardPage> {
  final _leaf = GlobalKey<LeafState>();

  Future<void> _do(Future<dynamic> Function() go) async {
    try {
      await go();
      await _leaf.currentState?.refresh();
    } catch (e) {
      if (mounted) context.say(why(e));
    }
  }

  @override
  Widget build(BuildContext context) => Mine(
    () => Leaf(
      key: _leaf,
      title: 'Dashboard',
      note: session.me.s('full_name'),
      tint: Pigment.emerald,
      src: art('study-hub/path-hero'),
      path: '/dashboard',
      mine: true,
      build: (context, d) {
        d as Map;
        final p = d.m('profile'), buy = d.m('purchases'), ask = d.m('applications'), sub = d.m('subscription');
        List<Widget> part(String title, String key, Widget Function(Map) row) {
          final l = d.l(key).cast<Map>();
          return l.isEmpty
              ? const []
              : [
                  Heading(title),
                  Group([for (final x in l) row(x)]),
                ];
        }

        final orders = [
          for (final o in buy.l('shop_orders').cast<Map>()) Line(o.s('item'), note: '${money(o['total'])}, ${o['status']}', icon: Icons.shopping_bag_outlined, tint: Pigment.vermilion),
          for (final o in buy.l('free_claims').cast<Map>()) Line(o.s('item'), note: o.s('status'), icon: Icons.redeem_rounded, tint: Pigment.emerald),
          for (final o in buy.l('bookings').cast<Map>()) Line(o.s('title'), note: o.s('status'), icon: Icons.confirmation_number_outlined, tint: Pigment.lapis),
          for (final o in buy.l('form_purchases').cast<Map>()) Line(o.s('form'), note: o.s('status'), icon: Icons.description_outlined, tint: Pigment.umber),
        ];
        final applied = [
          for (final a in ask.l('tutor').cast<Map>()) Line('Tutor application', note: '${a['preferred_course']}, ${a['status']}', icon: Icons.school_outlined, tint: Pigment.verdigris),
          for (final a in ask.l('membership').cast<Map>()) Line('Membership application', note: a.s('status'), icon: Icons.group_add_outlined, tint: Pigment.plum),
          for (final a in ask.l('islamiyya').cast<Map>()) Line('Islamiyya ${a['session']}', note: '${a['application_id']}, payment ${a['payment_status']}', icon: Icons.menu_book_outlined, tint: Pigment.emerald),
        ];
        return [
          const SizedBox(height: 14),
          if (p['email_verified'] == false)
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 0, 16, 14),
              child: Panel(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text('Your email is not confirmed', style: context.type.titleMedium),
                    const SizedBox(height: 8),
                    Doing('Send the email again', () async {
                      await api.post('/auth/send-verification');
                      if (context.mounted) context.say('Sent. Open the link in it.');
                    }),
                  ],
                ),
              ),
            ),
          if (!p.b('complete') && p.l('missing').isNotEmpty)
            Group([
              Line(
                'Finish your profile',
                note: 'Missing: ${p.l('missing').join(', ')}',
                icon: Icons.badge_outlined,
                tint: Pigment.umber,
                onTap: () => context.open(const ProfilePage()).then((_) => _leaf.currentState?.refresh()),
              ),
            ]),
          ...part(
            'Your next classes',
            'class_reminders',
            (c) => Line(c.s('course'), note: '${dayOf(c['date'], week: true)}, ${hours(c['start_time'])}, ${c['location']}', icon: Icons.schedule_rounded, tint: Pigment.verdigris),
          ),
          ...part(
            'Events you kept',
            'pinned_events',
            (e) => Line(e.s('title'), note: '${dayOf(e['start'], time: true)}, ${e['location']}', icon: Icons.event_outlined, tint: Pigment.emerald, onTap: () => openLink(context, '/events/${e['slug']}')),
          ),
          ...part('Your courses', 'tutorials', (t) => Line(t.s('course'), note: t.s('status'), icon: Icons.school_outlined, tint: Pigment.lapis, onTap: () => openLink(context, '/courses/${t['slug']}'))),
          ...part(
            'Exam results',
            'exam_results',
            (r) => Line(
              '${r['course']}: ${r['evaluation']}',
              note: dayOf(r['created_at']),
              icon: Icons.fact_check_outlined,
              tint: Pigment.umber,
              tail: Text('${r['marks']} ${r['grade']}', style: context.type.titleMedium),
            ),
          ),
          ...part(
            'CBT practice',
            'cbt_attempts',
            (a) => Line(
              a.s('course'),
              note: '${a['score']} of ${a['total']}, ${dayOf(a['taken_at'])}',
              icon: Icons.timer_outlined,
              tint: Pigment.lapis,
              tail: IconButton(tooltip: 'Remove', onPressed: () => _do(() => api.post('/dashboard/cbt/${a['id']}/clear')), icon: const Icon(Icons.close_rounded)),
            ),
          ),
          ...part(
            'Competitions',
            'competition_results',
            (r) => Line(
              '${r['event']}: ${r['category']}',
              note: r.s('points').isEmpty ? null : '${r['points']} points',
              icon: Icons.emoji_events_outlined,
              tint: Pigment.umber,
              tail: Text(r.s('position'), style: context.type.titleMedium),
            ),
          ),
          if (orders.isNotEmpty) ...[const Heading('Orders and bookings'), Group(orders)],
          if (applied.isNotEmpty) ...[const Heading('Applications'), Group(applied)],
          for (final (i, q) in d.l('questions').cast<Map>().indexed) ...[
            if (i == 0) const Heading('Questions you asked'),
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 0, 16, 10),
              child: Panel(
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Text(q.s('question'), style: context.type.titleMedium),
                    const SizedBox(height: 6),
                    Text(q.l('answers').isEmpty ? 'No answer yet' : q.l('answers').map((a) => '${(a as Map)['answer']}').join('\n\n'), style: context.type.bodyMedium),
                  ],
                ),
              ),
            ),
          ],
          const Heading('Emails from NAMETS'),
          Group([
            for (final (k, t) in const [('notify_announcements', 'Announcements'), ('notify_events', 'Events'), ('notify_prayer_changes', 'Changes to prayer times')])
              SwitchListTile(
                contentPadding: const EdgeInsets.symmetric(horizontal: 16),
                title: Text(t),
                value: sub.b('is_active') && sub.b(k),
                onChanged: (v) => _do(
                  () => api.post('/dashboard/subscription', {
                    'action': sub.b('is_active') ? 'update' : 'subscribe',
                    'notify_announcements': sub.b('notify_announcements'),
                    'notify_events': sub.b('notify_events'),
                    'notify_prayer_changes': sub.b('notify_prayer_changes'),
                    k: v,
                  }),
                ),
              ),
          ]),
        ];
      },
    ),
  );
}

class SettingsPage extends StatelessWidget {
  const SettingsPage({super.key});
  @override
  Widget build(BuildContext context) => ListenableBuilder(
    listenable: Listenable.merge([store, session]),
    builder: (context, _) => Scaffold(
      appBar: AppBar(title: const Text('Settings')),
      body: ListView(
        padding: const EdgeInsets.only(bottom: 40),
        children: [
          const Heading('Light or dark', top: 10),
          Picks(const [('system', 'Same as the phone'), ('light', 'Light'), ('dark', 'Dark')], store.word('theme', 'system'), (v) => store.setWord('theme', v)),
          const Heading('The Qur’an'),
          Group([
            Line('Reciter, meaning and text size', icon: Icons.menu_book_outlined, tint: Pigment.emerald, onTap: () => showReading(context)),
            Line('Recitations on this phone', icon: Icons.download_outlined, tint: Pigment.verdigris, onTap: () => context.open(const Downloads())),
          ]),
          if (session.on) ...[
            const Heading('Password'),
            Padding(
              padding: const EdgeInsets.symmetric(horizontal: 20),
              child: Questions(
                asks: const [
                  Ask('current_password', 'Password now', sort: Sort.secret),
                  Ask('new_password', 'New password', sort: Sort.secret, least: 8, help: 'At least 8 characters'),
                ],
                button: 'Change my password',
                stay: true,
                done: 'Your password is changed',
                send: (v) => api.post('/auth/change-password', v),
              ),
            ),
          ],
        ],
      ),
    ),
  );
}

class MessagesPage extends StatefulWidget {
  const MessagesPage({super.key});
  @override
  State<MessagesPage> createState() => _MessagesPageState();
}

class _MessagesPageState extends State<MessagesPage> {
  final _leaf = GlobalKey<LeafState>();

  Future<void> _write() async {
    final who = await context.open(const ContactsPage());
    if (who is! Map || !mounted) return;
    try {
      final r = await api.post('/messages/threads', {'kind': 'direct', 'user_id': who['id']}) as Map;
      if (!mounted) return;
      await context.open(ThreadPage(r.m('thread').i('id'), r.m('thread').s('title')));
      await _leaf.currentState?.refresh();
    } catch (e) {
      if (mounted) context.say(why(e));
    }
  }

  @override
  Widget build(BuildContext context) => Mine(
    () => Leaf(
      key: _leaf,
      title: 'Messages',
      tint: Pigment.lapis,
      tall: 200,
      path: '/messages/threads',
      mine: true,
      bottom: Padding(
        padding: const EdgeInsets.fromLTRB(16, 8, 16, 12),
        child: FilledButton.icon(onPressed: _write, icon: const Icon(Icons.edit_outlined), label: const Text('Write to someone')),
      ),
      build: (context, d) => [
        const SizedBox(height: 14),
        if (rows(d).isEmpty)
          const Empty('No messages yet.', icon: Icons.forum_outlined)
        else
          Group([
            for (final t in rows(d))
              Line(
                t.s('title'),
                note: t.m('last_message').isEmpty ? t.s('subtitle') : '${t.m('last_message')['sender_name']}: ${t.m('last_message')['body']}',
                lead: Face('', t.s('title'), size: 46),
                badge: t.i('unread_count'),
                onTap: () => context.open(ThreadPage(t.i('id'), t.s('title'))).then((_) => _leaf.currentState?.refresh()),
              ),
          ]),
      ],
    ),
  );
}

class ContactsPage extends StatefulWidget {
  const ContactsPage({super.key});
  @override
  State<ContactsPage> createState() => _ContactsPageState();
}

class _ContactsPageState extends State<ContactsPage> {
  List<Map>? _all;
  String _q = '';
  Object? _error;
  Timer? _soon;

  @override
  void initState() {
    super.initState();
    _ask();
  }

  @override
  void dispose() {
    _soon?.cancel();
    super.dispose();
  }

  Future<void> _ask() async {
    try {
      final d = await api.fresh('/messages/contacts?q=${Uri.encodeQueryComponent(_q)}', mine: true);
      if (mounted) {
        setState(() {
          _all = rows(d);
          _error = null;
        });
      }
    } catch (e) {
      if (mounted) setState(() => _error = e);
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: const Text('Write to')),
    body: ListView(
      children: [
        Find('Name or email', auto: true, (v) {
          _q = v;
          _soon?.cancel();
          _soon = Timer(const Duration(milliseconds: 400), _ask);
        }),
        if (_error != null)
          Empty(why(_error!), action: 'Try again', onAction: _ask)
        else if (_all == null)
          const Padding(
            padding: EdgeInsets.all(40),
            child: Center(child: CircularProgressIndicator()),
          )
        else if (_all!.isEmpty)
          const Empty('Nobody by that name.', icon: Icons.person_search_outlined),
        for (final c in _all ?? const <Map>[]) Line(c.s('name'), note: c.s('title'), lead: Face('', c.s('name'), size: 46), onTap: () => Navigator.pop(context, c)),
      ],
    ),
  );
}

class ThreadPage extends StatefulWidget {
  const ThreadPage(this.id, this.title, {super.key});
  final int id;
  final String title;
  @override
  State<ThreadPage> createState() => _ThreadPageState();
}

class _ThreadPageState extends State<ThreadPage> with WidgetsBindingObserver {
  final _words = TextEditingController();
  List<Map>? _all;
  Object? _error;
  bool _busy = false, _away = false;
  Timer? _tick;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    _load();
    _tick = Timer.periodic(const Duration(seconds: 12), (_) => _away ? null : _load());
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState s) => _away = s != AppLifecycleState.resumed;

  @override
  void dispose() {
    WidgetsBinding.instance.removeObserver(this);
    _tick?.cancel();
    _words.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    try {
      final d = await api.fresh('/messages/threads/${widget.id}', mine: true) as Map, now = d.l('messages').cast<Map>().toList(), more = now.length != (_all?.length ?? 0);
      if (!mounted) return;
      setState(() {
        _all = now;
        _error = null;
      });
      if (more) api.post('/messages/threads/${widget.id}/read').ignore();
    } catch (e) {
      if (mounted && _all == null) setState(() => _error = e);
    }
  }

  Future<void> _send() async {
    final t = _words.text.trim();
    if (t.isEmpty || _busy) return;
    setState(() => _busy = true);
    try {
      final r = await api.post('/messages/threads/${widget.id}/messages', {'body': t}) as Map;
      _words.clear();
      if (mounted) setState(() => _all = [..._all ?? const [], r.m('message')]);
    } catch (e) {
      if (mounted) context.say(why(e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final all = (_all ?? const <Map>[]).reversed.toList();
    return Scaffold(
      appBar: AppBar(title: Text(widget.title)),
      body: SafeArea(
        child: Column(
          children: [
            Expanded(
              child: _error != null
                  ? Empty(why(_error!), icon: Icons.cloud_off_outlined, action: 'Try again', onAction: _load)
                  : _all == null
                  ? const Center(child: CircularProgressIndicator())
                  : all.isEmpty
                  ? const Empty('Say salam to begin.', icon: Icons.waving_hand_outlined)
                  : ListView.builder(
                      reverse: true,
                      padding: const EdgeInsets.all(16),
                      itemCount: all.length,
                      itemBuilder: (context, i) {
                        final m = all[i], mine = m.b('is_mine');
                        return Align(
                          alignment: mine ? Alignment.centerRight : Alignment.centerLeft,
                          child: Container(
                            constraints: BoxConstraints(maxWidth: MediaQuery.sizeOf(context).width * .78),
                            margin: const EdgeInsets.only(bottom: 8),
                            padding: const EdgeInsets.fromLTRB(14, 10, 14, 8),
                            decoration: BoxDecoration(
                              color: mine ? Pigment.green : context.ink.surfaceContainerLowest,
                              borderRadius: BorderRadius.circular(18).copyWith(bottomRight: mine ? const Radius.circular(4) : null, bottomLeft: mine ? null : const Radius.circular(4)),
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                if (!mine) Text(m.m('sender').s('name'), style: context.type.labelMedium),
                                if (m.s('body').isNotEmpty) SelectableText(m.s('body'), style: context.type.bodyLarge!.copyWith(color: mine ? Colors.white : null)),
                                for (final a in m.l('attachments').cast<Map>())
                                  TextButton.icon(onPressed: () => openOnSite(context, a.s('filename'), a.s('download_url')), icon: const Icon(Icons.attach_file_rounded), label: Text(a.s('filename'))),
                                Text(dayOf(m['created_at'], time: true) ?? '', style: context.type.labelSmall!.copyWith(color: mine ? Colors.white.withValues(alpha: .85) : null)),
                              ],
                            ),
                          ),
                        );
                      },
                    ),
            ),
            Padding(
              padding: const EdgeInsets.fromLTRB(16, 6, 8, 10),
              child: Row(
                crossAxisAlignment: CrossAxisAlignment.end,
                children: [
                  Expanded(
                    child: TextField(
                      controller: _words,
                      minLines: 1,
                      maxLines: 5,
                      textCapitalization: TextCapitalization.sentences,
                      decoration: const InputDecoration(hintText: 'Write a message'),
                    ),
                  ),
                  IconButton(tooltip: 'Send', onPressed: _busy ? null : _send, icon: const Icon(Icons.send_rounded)),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class TasksPage extends StatefulWidget {
  const TasksPage({super.key});
  @override
  State<TasksPage> createState() => _TasksPageState();
}

class _TasksPageState extends State<TasksPage> {
  final _leaf = GlobalKey<LeafState>();
  @override
  Widget build(BuildContext context) => Mine(
    () => Leaf(
      key: _leaf,
      title: 'Tasks',
      tint: Pigment.lapis,
      tall: 200,
      path: '/tasks',
      mine: true,
      build: (context, d) => [
        const SizedBox(height: 14),
        if ((d as Map).b('can_manage'))
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 14),
            child: OutlinedButton(onPressed: () => openOnSite(context, 'Tasks', '/dashboard/tasks/'), child: const Text('Give someone a task')),
          ),
        if (rows(d).isEmpty) const Empty('No tasks for you now.', icon: Icons.checklist_rounded),
        for (final t in rows(d))
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
            child: Panel(
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(t.s('title'), style: context.type.titleLarge),
                  if (t.s('description').isNotEmpty)
                    Padding(
                      padding: const EdgeInsets.only(top: 4),
                      child: Text(t.s('description'), style: context.type.bodyMedium),
                    ),
                  const SizedBox(height: 10),
                  Wrap(
                    spacing: 8,
                    runSpacing: 6,
                    children: [
                      Chip2(t.s('status_label')),
                      Chip2(t.s('priority_label'), tint: Pigment.umber),
                      if (t['deadline'] != null) Chip2('Due ${dayOf(t['deadline'])}', tint: t.b('is_overdue') ? Pigment.vermilion : Pigment.lapis),
                    ],
                  ),
                  if (t['status'] == 'pending' || t['status'] == 'in_progress') ...[
                    const SizedBox(height: 12),
                    Doing(t['status'] == 'pending' ? 'I have started' : 'It is done', () async {
                      await api.post('/tasks/${t['id']}/status', {'status': t['status'] == 'pending' ? 'in_progress' : 'completed'});
                      await _leaf.currentState?.refresh();
                    }),
                  ],
                ],
              ),
            ),
          ),
      ],
    ),
  );
}

class SupportPage extends StatelessWidget {
  const SupportPage({super.key});
  @override
  Widget build(BuildContext context) => FormPage(
    title: 'Support',
    note: 'Tell us what went wrong. Never send us your password.',
    asks: [
      Ask('email', 'Your email', sort: Sort.email, start: session.me.s('email')),
      Ask('full_name', 'Your name', start: session.me.s('full_name')),
      Ask('identifier', 'Matric number', start: session.me.s('matric_number'), need: false),
      const Ask(
        'category',
        'What is it about?',
        sort: Sort.choice,
        options: [
          ('password_reset', 'Password or sign-in'),
          ('email_verification', 'Confirming my email'),
          ('account_access', 'Account access or suspension'),
          ('profile_update', 'Correct my profile or records'),
          ('technical', 'A problem in the site or app'),
          ('complaint', 'Complaint or feedback'),
          ('other', 'Something else'),
        ],
      ),
      const Ask('subject', 'In a few words'),
      const Ask('details', 'What happened?', sort: Sort.long),
    ],
    button: 'Send',
    done: 'Sent. We will write to your email.',
    send: (v) => api.post('/support', v),
  );
}

class SubscribePage extends StatelessWidget {
  const SubscribePage({super.key});
  @override
  Widget build(BuildContext context) => FormPage(
    title: 'Emails from NAMETS',
    note: 'Choose what we send you. Every email has a link to stop it.',
    asks: [
      Ask('email', 'Your email', sort: Sort.email, start: session.me.s('email')),
      const Ask('notify_announcements', 'Announcements', sort: Sort.tick, need: false, start: true),
      const Ask('notify_events', 'Events', sort: Sort.tick, need: false, start: true),
      const Ask('notify_prayer_changes', 'Changes to prayer times', sort: Sort.tick, need: false),
    ],
    button: 'Send me these',
    done: 'Done. If we send you an email to confirm, open the link in it.',
    send: (v) => api.form('/communications/subscribe/', {
      'email': v['email']!,
      for (final k in const ['notify_announcements', 'notify_events', 'notify_prayer_changes'])
        if (v[k] == true) k: 'on',
    }),
  );
}
