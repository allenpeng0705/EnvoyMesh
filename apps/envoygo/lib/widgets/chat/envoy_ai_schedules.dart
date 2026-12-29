import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/app_localizations.dart';
import '../../providers/envoy_ai_provider.dart';
import 'envoy_ai_text.dart';

String? envoyAiCron(String repeat, DateTime at) {
  final time = '${at.minute} ${at.hour}';
  return switch (repeat) {
    'daily' => '$time * * *',
    'weekdays' => '$time * * 1-5',
    'weekly' => '$time * * ${at.weekday % 7}',
    _ => null,
  };
}

String _repeatOf(String? cron) {
  if (cron == null || cron.isEmpty) return 'once';
  final m = RegExp(r'^\d+ \d+ \* \* (\*|1-5|\d)$').firstMatch(cron);
  if (m == null) return 'custom';
  return switch (m.group(1)) {
    '*' => 'daily',
    '1-5' => 'weekdays',
    _ => 'weekly',
  };
}

String _repeatLabel(AppLocalizations l10n, String repeat) => switch (repeat) {
  'once' => l10n.envoyAiOnce,
  'daily' => l10n.envoyAiDaily,
  'weekdays' => l10n.envoyAiWeekdays,
  'weekly' => l10n.envoyAiWeekly,
  _ => l10n.envoyAiCustom,
};

class EnvoyAiSchedulesSheet extends ConsumerStatefulWidget {
  const EnvoyAiSchedulesSheet({super.key});

  @override
  ConsumerState<EnvoyAiSchedulesSheet> createState() =>
      _EnvoyAiSchedulesSheetState();
}

class _EnvoyAiSchedulesSheetState extends ConsumerState<EnvoyAiSchedulesSheet> {
  final _text = TextEditingController();
  List<Map<String, dynamic>>? _list;
  String _kind = 'reminder';
  String _repeat = 'once';
  DateTime _when = DateTime.now().add(const Duration(hours: 1));
  bool _busy = false;
  String? _error;
  late String _target;
  Map<String, dynamic>? _editing;

  @override
  void initState() {
    super.initState();
    _target = ref.read(envoyAiProvider).conversationId;
    _run(() async {});
  }

  @override
  void dispose() {
    _text.dispose();
    super.dispose();
  }

  Future<void> _run(Future<void> Function() work) async {
    final rpc = ref.read(envoyAiProvider.notifier).client;
    if (rpc == null) {
      _list = const [];
      return;
    }
    _busy = true;
    _error = null;
    try {
      await work();
      final list = await rpc.envoyAiList('listSchedules');
      if (mounted) setState(() => _list = list);
    } catch (e) {
      if (mounted) {
        setState(() {
          _list ??= const [];
          _error = envoyAiError(e, AppLocalizations.of(context));
        });
      }
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  void _act(Future<void> Function() work) {
    setState(() => _busy = true);
    _run(work);
  }

  void _reset() {
    setState(() {
      _editing = null;
      _text.clear();
      _kind = 'reminder';
      _repeat = 'once';
      _when = DateTime.now().add(const Duration(hours: 1));
      _target = ref.read(envoyAiProvider).conversationId;
      _error = null;
    });
  }

  void _edit(Map<String, dynamic> s) {
    setState(() {
      _editing = s;
      _kind = s['kind'] == 'task' ? 'task' : 'reminder';
      _text.text = s['text']?.toString() ?? '';
      _when = (DateTime.tryParse('${s['nextAt']}') ?? DateTime.now()).toLocal();
      _repeat = _repeatOf(s['cron']?.toString());
      _target = s['conversationId']?.toString() ?? '';
      _error = null;
    });
  }

  Future<void> _delete(Map<String, dynamic> s) async {
    final l10n = AppLocalizations.of(context);
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(l10n.envoyAiDeleteSchedule),
        content: Text(
          s['text']?.toString() ?? '',
          maxLines: 4,
          overflow: TextOverflow.ellipsis,
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: Text(l10n.commonCancel),
          ),
          FilledButton(
            onPressed: () => Navigator.of(ctx).pop(true),
            child: Text(l10n.commonDelete),
          ),
        ],
      ),
    );
    if (ok != true || !mounted) return;
    _act(() async {
      await ref.read(envoyAiProvider.notifier).client?.envoyAi(
        'removeSchedule',
        {'id': s['id']},
      );
      if (mounted && _editing?['id'] == s['id']) _reset();
    });
  }

  void _save() {
    final l10n = AppLocalizations.of(context);
    final editing = _editing;
    final custom = _repeat == 'custom' ? editing : null;
    final cron = custom != null
        ? custom['cron']?.toString()
        : envoyAiCron(_repeat, _when);
    if (cron == null && !_when.isAfter(DateTime.now())) {
      setState(() => _error = l10n.envoyAiFutureTime);
      return;
    }
    final rpc = ref.read(envoyAiProvider.notifier).client;
    if (rpc == null) return;
    _act(() async {
      await rpc.envoyAi(editing == null ? 'addSchedule' : 'updateSchedule', {
        if (editing != null) 'id': editing['id'],
        'kind': _kind,
        'text': _text.text.trim(),
        'conversationId': _target,
        'at': _when.toUtc().toIso8601String(),
        if (cron != null) ...{
          'cron': cron,
          'utcOffsetMinutes': _when.timeZoneOffset.inMinutes,
          if (custom?['timeZone'] != null) 'timeZone': custom!['timeZone'],
        },
      });
      if (mounted) _reset();
    });
  }

  Future<void> _pickTime() async {
    final now = DateTime.now();
    final date = await showDatePicker(
      context: context,
      initialDate: _when.isBefore(now) ? now : _when,
      firstDate: DateTime(now.year, now.month, now.day),
      lastDate: now.add(const Duration(days: 365 * 2)),
    );
    if (date == null || !mounted) return;
    final time = await showTimePicker(
      context: context,
      initialTime: TimeOfDay.fromDateTime(_when),
    );
    if (time == null || !mounted) return;
    setState(
      () => _when = DateTime(
        date.year,
        date.month,
        date.day,
        time.hour,
        time.minute,
      ),
    );
  }

  String _format(DateTime at) {
    final m = MaterialLocalizations.of(context);
    return '${m.formatMediumDate(at)} ${m.formatTimeOfDay(TimeOfDay.fromDateTime(at))}';
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final list = _list;
    final conversations = ref.watch(
      envoyAiProvider.select((s) => s.conversations),
    );
    String nameOf(String id) =>
        envoyAiConversationName(l10n, conversations, id);
    final targets = {
      '',
      for (final c in conversations) c['id']?.toString() ?? '',
      _target,
    };
    final editing = _editing;
    return Padding(
      padding: EdgeInsets.only(
        bottom: MediaQuery.of(context).viewInsets.bottom,
      ),
      child: SafeArea(
        child: ConstrainedBox(
          constraints: BoxConstraints(
            maxHeight: MediaQuery.of(context).size.height * 0.8,
          ),
          child: ListView(
            shrinkWrap: true,
            padding: const EdgeInsets.fromLTRB(16, 0, 16, 16),
            children: [
              Text(l10n.envoyAiSchedules, style: theme.textTheme.titleLarge),
              const SizedBox(height: 4),
              Text(l10n.envoyAiSchedulesDesc, style: theme.textTheme.bodySmall),
              const SizedBox(height: 8),
              if (list == null)
                const Center(child: CircularProgressIndicator())
              else if (list.isEmpty)
                Text(l10n.envoyAiNoSchedules)
              else
                for (final s in list)
                  ListTile(
                    contentPadding: EdgeInsets.zero,
                    leading: Icon(
                      s['kind'] == 'task'
                          ? Icons.task_alt
                          : Icons.notifications_none,
                    ),
                    title: Text(
                      s['text']?.toString() ?? '',
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                    ),
                    subtitle: Text(
                      '${_repeatLabel(l10n, _repeatOf(s['cron']?.toString()))} · '
                      '${l10n.envoyAiNextRun(_format((DateTime.tryParse('${s['nextAt']}') ?? DateTime.now()).toLocal()))}\n'
                      '${nameOf(s['conversationId']?.toString() ?? '')}',
                    ),
                    isThreeLine: true,
                    selected: editing?['id'] == s['id'],
                    onTap: _busy ? null : () => _edit(s),
                    trailing: Row(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        IconButton(
                          icon: const Icon(Icons.edit_outlined),
                          tooltip: l10n.commonEdit,
                          onPressed: _busy ? null : () => _edit(s),
                        ),
                        IconButton(
                          icon: const Icon(Icons.delete_outline),
                          tooltip: l10n.commonDelete,
                          onPressed: _busy ? null : () => _delete(s),
                        ),
                      ],
                    ),
                  ),
              const Divider(height: 24),
              if (editing != null) ...[
                Text(
                  l10n.envoyAiEditSchedule,
                  style: theme.textTheme.titleMedium,
                ),
                const SizedBox(height: 8),
              ],
              SegmentedButton<String>(
                segments: [
                  ButtonSegment(
                    value: 'reminder',
                    label: Text(l10n.envoyAiReminder),
                  ),
                  ButtonSegment(value: 'task', label: Text(l10n.envoyAiTask)),
                ],
                selected: {_kind},
                showSelectedIcon: false,
                onSelectionChanged: (v) => setState(() => _kind = v.first),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: _text,
                minLines: 1,
                maxLines: 4,
                onChanged: (_) => setState(() {}),
                decoration: InputDecoration(
                  border: const OutlineInputBorder(),
                  labelText: _kind == 'task'
                      ? l10n.envoyAiTaskText
                      : l10n.envoyAiReminderText,
                ),
              ),
              ListTile(
                contentPadding: EdgeInsets.zero,
                leading: const Icon(Icons.event),
                title: Text(l10n.envoyAiWhen),
                subtitle: Text(_format(_when)),
                onTap: _pickTime,
              ),
              DropdownButtonFormField<String>(
                key: ValueKey('target-$_target'),
                initialValue: _target,
                isExpanded: true,
                decoration: InputDecoration(
                  border: const OutlineInputBorder(),
                  labelText: l10n.envoyAiPostIn,
                ),
                items: [
                  for (final id in targets)
                    DropdownMenuItem(
                      value: id,
                      child: Text(nameOf(id), overflow: TextOverflow.ellipsis),
                    ),
                ],
                onChanged: (v) => setState(() => _target = v ?? ''),
              ),
              const SizedBox(height: 12),
              DropdownButtonFormField<String>(
                key: ValueKey('repeat-$_repeat'),
                initialValue: _repeat,
                decoration: InputDecoration(
                  border: const OutlineInputBorder(),
                  labelText: l10n.envoyAiRepeat,
                ),
                items: [
                  for (final r in [
                    'once',
                    'daily',
                    'weekdays',
                    'weekly',
                    if (editing != null &&
                        _repeatOf(editing['cron']?.toString()) == 'custom')
                      'custom',
                  ])
                    DropdownMenuItem(
                      value: r,
                      child: Text(_repeatLabel(l10n, r)),
                    ),
                ],
                onChanged: (v) => setState(() => _repeat = v ?? 'once'),
              ),
              if (_error != null) ...[
                const SizedBox(height: 8),
                Text(_error!, style: TextStyle(color: theme.colorScheme.error)),
              ],
              const SizedBox(height: 12),
              FilledButton(
                onPressed: _busy || _text.text.trim().isEmpty ? null : _save,
                child: Text(
                  editing == null ? l10n.envoyAiAddSchedule : l10n.commonSave,
                ),
              ),
              if (editing != null)
                TextButton(
                  onPressed: _busy ? null : _reset,
                  child: Text(l10n.commonCancel),
                ),
            ],
          ),
        ),
      ),
    );
  }
}
