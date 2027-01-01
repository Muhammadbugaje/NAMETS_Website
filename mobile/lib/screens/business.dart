import 'package:flutter/material.dart';
import 'package:flutter/services.dart';

import '../core/data.dart';
import '../core/prayer.dart';
import '../ui/kit.dart';
import '../ui/theme.dart';
import 'web.dart';

class BusinessPage extends StatelessWidget {
  const BusinessPage({super.key});
  @override
  Widget build(BuildContext context) => Leaf(
    title: 'Shop and bookings',
    note: 'What you pay goes to the association',
    tint: Pigment.vermilion,
    path: '/business',
    build: (context, d) {
      d as Map;
      Widget card(Map x, String title, String path, IconData icon, {bool free = false}) => Padding(
        padding: const EdgeInsets.fromLTRB(16, 0, 16, 14),
        child: Panel(
          padding: EdgeInsets.zero,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              if (x.s('image').isNotEmpty) AspectRatio(aspectRatio: 16 / 9, child: Pic(x.s('image'), wide: 900)),
              Padding(
                padding: const EdgeInsets.all(18),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.stretch,
                  children: [
                    Row(
                      children: [
                        Expanded(child: Text(title, style: context.type.titleLarge)),
                        Text(free || x.b('is_free') ? 'Free' : money(x['price']), style: context.type.titleLarge!.copyWith(color: onGround(context, Pigment.emerald))),
                      ],
                    ),
                    const SizedBox(height: 6),
                    Text([plain(x['description']), if (x['date_time'] != null) dayOf(x['date_time'], week: true, time: true) ?? '', x.s('venue')].where((s) => s.isNotEmpty).join('\n'), style: context.type.bodyMedium),
                    const SizedBox(height: 14),
                    FilledButton.icon(
                      onPressed: (x['stock'] ?? x['available'] ?? 1) == 0 ? null : () => openOnSite(context, title, path),
                      icon: Icon(icon),
                      label: Text((x['stock'] ?? x['available'] ?? 1) == 0 ? 'None left' : (free ? 'Claim it' : 'Order')),
                    ),
                  ],
                ),
              ),
            ],
          ),
        ),
      );
      final shop = d.l('shop_items').cast<Map>(), free = d.l('free_items').cast<Map>();
      final trips = d.l('bookings').cast<Map>().where((b) => DateTime.tryParse(b.s('date_time'))?.isAfter(DateTime.now()) ?? true).toList();
      return [
        if (shop.isNotEmpty) ...[const Heading('Shop', top: 18), for (final x in shop) card(x, x.s('name'), '/business/shop/${x['id']}/', Icons.shopping_bag_outlined)],
        if (free.isNotEmpty) ...[const Heading('Free to claim'), for (final x in free) card(x, x.s('name'), '/app/business/free-claims', Icons.redeem_rounded, free: true)],
        if (trips.isNotEmpty) ...[const Heading('Bookings'), for (final x in trips) card(x, x.s('title'), '/business/bookings/${x['id']}/', Icons.confirmation_number_outlined)],
        if (shop.isEmpty && free.isEmpty && trips.isEmpty) const Empty('Nothing is on sale now.', icon: Icons.storefront_outlined),
        Bit(
          '/business/forms',
          (context, f) => rows(f).isEmpty
              ? const SizedBox.shrink()
              : Column(children: [const Heading('Forms'), for (final x in rows(f)) card(x, x.s('title').isEmpty ? x.s('name') : x.s('title'), '/app/business/forms/${x['id']}', Icons.description_outlined)]),
        ),
        const Say('You pay on the site’s own secure page, which opens here. Your orders show on your dashboard.', pad: EdgeInsets.fromLTRB(20, 16, 20, 0)),
      ];
    },
  );
}

class DonationsPage extends StatelessWidget {
  const DonationsPage({super.key});
  @override
  Widget build(BuildContext context) => Leaf(
    title: 'Donate',
    note: 'Sadaqah for the mosque and the students',
    tint: Pigment.emerald,
    src: art('study-hub/tree-golden'),
    path: '/donations',
    build: (context, d) {
      d as Map;
      return [
        const SizedBox(height: 16),
        for (final b in d.l('bank_accounts').cast<Map>())
          Padding(
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 12),
            child: Panel(
              color: Pigment.green,
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(b.s('bank_name'), style: context.type.titleMedium!.copyWith(color: Pigment.gold)),
                  FittedBox(
                    child: Text(b.s('account_number'), style: context.type.displaySmall!.copyWith(color: Colors.white)),
                  ),
                  if (b.s('account_name').isNotEmpty) Text(b.s('account_name'), style: context.type.bodyLarge!.copyWith(color: Colors.white)),
                  const SizedBox(height: 12),
                  FilledButton.icon(
                    style: FilledButton.styleFrom(backgroundColor: Pigment.gold, foregroundColor: Pigment.night),
                    onPressed: () {
                      Clipboard.setData(ClipboardData(text: b.s('account_number')));
                      context.say('Account number copied');
                    },
                    icon: const Icon(Icons.copy_rounded),
                    label: const Text('Copy the number'),
                  ),
                ],
              ),
            ),
          ),
        if (rows(d).isNotEmpty) const Heading('What it is for'),
        Group([
          for (final c in rows(d))
            Line(
              c.s('title'),
              note: plain(c['description']),
              icon: Icons.volunteer_activism_outlined,
              tint: Pigment.emerald,
              tail: (double.tryParse(c.s('goal_amount')) ?? 0) > 0 ? Text(money(c['goal_amount']), style: context.type.titleSmall) : null,
            ),
        ]),
      ];
    },
  );
}
