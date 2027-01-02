import 'package:flutter/material.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:namets/pages/web.dart';

void main() {
  testWidgets('the opening picture shows at any size and stands still when asked', (t) async {
    for (final size in const [Size(320, 568), Size(412, 915), Size(1200, 800)]) {
      t.view.physicalSize = size;
      t.view.devicePixelRatio = 1;
      await t.pumpWidget(MaterialApp(home: MediaQuery(data: MediaQueryData(size: size, disableAnimations: true), child: const Opening())));
      await t.pumpAndSettle();
      expect(find.bySemanticsLabel('NAMETS'), findsOneWidget);
      expect(t.takeException(), isNull);
    }
    t.view.reset();
  });
}
