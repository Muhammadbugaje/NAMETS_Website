import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';

import '../core/api.dart';
import 'kit.dart';
import 'theme.dart';

enum Sort { text, email, phone, long, secret, choice, many, file, tick }

/// One question on a form.
class Ask {
  const Ask(this.key, this.label, {this.sort = Sort.text, this.need = true, this.options = const [], this.start, this.help, this.least = 0, this.types});
  final String key, label;
  final Sort sort;
  final bool need;
  final List<(String, String)> options;
  final Object? start;
  final String? help;
  final int least;
  final List<String>? types;
}

/// Options the site sends as `[value, label]` or `{value, label}` or plain words.
List<(String, String)> choices(List all) => [
  for (final o in all)
    if (o is List) ('${o[0]}', '${o[1]}') else if (o is Map) ('${o['value'] ?? o['id']}', '${o['label'] ?? o['name']}') else ('$o', '$o'),
];

/// A page that asks, checks and sends. What was typed stays if sending fails.
class FormPage extends StatelessWidget {
  const FormPage({super.key, required this.title, this.note, required this.asks, required this.button, required this.send, required this.done, this.below = const []});
  final String title, button, done;
  final String? note;
  final List<Ask> asks;
  final Future<void> Function(Map<String, Object>) send;
  final List<Widget> below;
  @override
  Widget build(BuildContext context) => Scaffold(
    appBar: AppBar(title: Text(title)),
    body: ListView(
      padding: EdgeInsets.fromLTRB(20, 8, 20, 40 + MediaQuery.paddingOf(context).bottom),
      children: [
        if (note != null)
          Padding(
            padding: const EdgeInsets.only(bottom: 20),
            child: Text(note!, style: context.type.bodyLarge),
          ),
        Questions(asks: asks, button: button, send: send, done: done),
        ...below,
      ],
    ),
  );
}

class Questions extends StatefulWidget {
  const Questions({super.key, required this.asks, required this.button, required this.send, this.done, this.stay = false});
  final List<Ask> asks;
  final String button;
  final String? done;

  /// Keeps the form open after sending, for settings that are saved.
  final bool stay;
  final Future<void> Function(Map<String, Object>) send;
  @override
  State<Questions> createState() => _QuestionsState();
}

class _QuestionsState extends State<Questions> {
  final _form = GlobalKey<FormState>();
  final _words = <String, TextEditingController>{};
  final _other = <String, Object?>{};
  bool _busy = false, _sent = false, _shown = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    for (final a in widget.asks) {
      switch (a.sort) {
        case Sort.choice || Sort.file || Sort.tick:
          _other[a.key] = a.sort == Sort.choice && !a.options.any((o) => o.$1 == a.start) ? null : a.start;
        case Sort.many:
          _other[a.key] = <String>{};
        default:
          _words[a.key] = TextEditingController(text: '${a.start ?? ''}');
      }
    }
  }

  @override
  void dispose() {
    for (final c in _words.values) {
      c.dispose();
    }
    super.dispose();
  }

  String? _check(Ask a, String? v) {
    final t = v?.trim() ?? '';
    if (t.isEmpty) return a.need ? 'Please fill this in' : null;
    if (a.sort == Sort.email && !RegExp(r'^[^@\s]+@[^@\s]+\.[^@\s]+$').hasMatch(t)) return 'That does not look like an email address';
    if (t.length < a.least) return 'At least ${a.least} characters';
    return null;
  }

  Future<void> _send() async {
    FocusScope.of(context).unfocus();
    if (!_form.currentState!.validate()) return setState(() => _error = 'Some answers are missing. They are marked above.');
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await widget.send({
        for (final e in _words.entries) e.key: widget.asks.any((a) => a.key == e.key && a.sort == Sort.secret) ? e.value.text : e.value.text.trim(),
        for (final e in _other.entries)
          if (e.value != null) e.key: e.value is Set ? (e.value as Set<String>).toList() : e.value!,
      });
      if (!mounted) return;
      if (widget.stay) context.say(widget.done ?? 'Saved');
      setState(() => _sent = !widget.stay && widget.done != null);
    } catch (e) {
      if (mounted) setState(() => _error = why(e));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) => _sent
      ? Empty(widget.done!, icon: Icons.check_circle_outline_rounded, action: 'Done', onAction: () => Navigator.maybePop(context))
      : Form(
          key: _form,
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              for (final a in widget.asks) Padding(padding: const EdgeInsets.only(bottom: 18), child: _field(a)),
              if (_error != null)
                Semantics(
                  liveRegion: true,
                  child: Padding(
                    padding: const EdgeInsets.only(bottom: 12),
                    child: Text(_error!, style: context.type.bodyMedium!.copyWith(color: context.ink.error)),
                  ),
                ),
              FilledButton(
                onPressed: _busy ? null : _send,
                child: _busy ? const SizedBox.square(dimension: 22, child: CircularProgressIndicator(strokeWidth: 2.5)) : Text(widget.button),
              ),
            ],
          ),
        );

  Widget _field(Ask a) {
    final label = a.need || a.sort == Sort.tick ? a.label : '${a.label} (optional)';
    switch (a.sort) {
      case Sort.choice:
        return DropdownButtonFormField<String>(
          initialValue: _other[a.key] as String?,
          isExpanded: true,
          decoration: InputDecoration(labelText: label, helperText: a.help, helperMaxLines: 3),
          items: [
            for (final (v, t) in a.options)
              DropdownMenuItem(
                value: v,
                child: Text(t, overflow: TextOverflow.ellipsis),
              ),
          ],
          onChanged: (v) => _other[a.key] = v,
          validator: (v) => a.need && v == null ? 'Please choose one' : null,
        );
      case Sort.many:
        final on = _other[a.key] as Set<String>;
        return FormField<Set<String>>(
          validator: (_) => a.need && on.isEmpty ? 'Please choose at least one' : null,
          builder: (f) => Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(label, style: context.type.titleSmall),
              const SizedBox(height: 8),
              Wrap(
                spacing: 8,
                runSpacing: 4,
                children: [for (final (v, t) in a.options) FilterChip(label: Text(t), selected: on.contains(v), onSelected: (_) => setState(() => on.contains(v) ? on.remove(v) : on.add(v)))],
              ),
              if (f.errorText != null) Text(f.errorText!, style: context.type.bodySmall!.copyWith(color: context.ink.error)),
            ],
          ),
        );
      case Sort.file:
        final path = _other[a.key] as String?;
        return FormField<String>(
          validator: (_) => a.need && _other[a.key] == null ? 'Please choose a file' : null,
          builder: (f) => Column(
            crossAxisAlignment: CrossAxisAlignment.stretch,
            children: [
              OutlinedButton.icon(
                onPressed: () async {
                  final r = await FilePicker.platform.pickFiles(type: a.types == null ? FileType.any : FileType.custom, allowedExtensions: a.types);
                  if (r?.files.single.path != null && mounted) setState(() => _other[a.key] = r!.files.single.path);
                },
                icon: const Icon(Icons.attach_file_rounded),
                label: Text(path == null ? label : path.split('/').last, overflow: TextOverflow.ellipsis),
              ),
              if (a.help != null || f.errorText != null)
                Padding(
                  padding: const EdgeInsets.only(top: 6),
                  child: Text(f.errorText ?? a.help!, style: context.type.bodySmall!.copyWith(color: f.errorText == null ? null : context.ink.error)),
                ),
            ],
          ),
        );
      case Sort.tick:
        return FormField<bool>(
          validator: (_) => a.need && _other[a.key] != true ? 'Please tick this to go on' : null,
          builder: (f) => CheckboxListTile(
            contentPadding: EdgeInsets.zero,
            controlAffinity: ListTileControlAffinity.leading,
            title: Text(label, style: context.type.bodyMedium),
            subtitle: f.errorText == null ? null : Text(f.errorText!, style: context.type.bodySmall!.copyWith(color: context.ink.error)),
            value: _other[a.key] == true,
            onChanged: (v) => setState(() => _other[a.key] = v),
          ),
        );
      default:
        final secret = a.sort == Sort.secret;
        return TextFormField(
          controller: _words[a.key],
          obscureText: secret && !_shown,
          autocorrect: !secret && a.sort != Sort.email,
          enableSuggestions: !secret,
          minLines: a.sort == Sort.long ? 4 : 1,
          maxLines: a.sort == Sort.long ? 10 : 1,
          keyboardType: switch (a.sort) {
            Sort.email => TextInputType.emailAddress,
            Sort.phone => TextInputType.phone,
            Sort.long => TextInputType.multiline,
            _ => null,
          },
          autofillHints: switch (a.sort) {
            Sort.email => const [AutofillHints.email],
            Sort.phone => const [AutofillHints.telephoneNumber],
            Sort.secret => [a.least > 0 ? AutofillHints.newPassword : AutofillHints.password],
            _ => null,
          },
          textCapitalization: a.sort == Sort.text || a.sort == Sort.long ? TextCapitalization.sentences : TextCapitalization.none,
          decoration: InputDecoration(
            labelText: label,
            alignLabelWithHint: true,
            helperText: a.help,
            helperMaxLines: 3,
            suffixIcon: secret
                ? IconButton(tooltip: _shown ? 'Hide the password' : 'Show the password', onPressed: () => setState(() => _shown = !_shown), icon: Icon(_shown ? Icons.visibility_off_outlined : Icons.visibility_outlined))
                : null,
          ),
          validator: (v) => _check(a, v),
        );
    }
  }
}
