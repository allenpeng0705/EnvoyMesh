import 'dart:async';

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/app_localizations.dart';
import '../../providers/chat_provider.dart';
import '../../providers/envoy_ai_provider.dart';
import '../../providers/node_provider.dart';
import 'envoy_ai_schedules.dart';
import 'envoy_ai_text.dart';

void _showConversations(BuildContext context) {
  unawaited(
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      showDragHandle: true,
      builder: (_) => const _ConversationsSheet(),
    ),
  );
}

/// App bar actions for EnvoyAI conversations and schedules.
class EnvoyAiActions extends ConsumerStatefulWidget {
  const EnvoyAiActions({super.key});

  @override
  ConsumerState<EnvoyAiActions> createState() => _EnvoyAiActionsState();
}

class _EnvoyAiActionsState extends ConsumerState<EnvoyAiActions> {
  late final EnvoyAiNotifier _notifier;
  bool _viewing = false;

  @override
  void initState() {
    super.initState();
    _notifier = ref.read(envoyAiProvider.notifier);
    WidgetsBinding.instance.addPostFrameCallback((_) {
      if (!mounted) return;
      _viewing = true;
      _notifier.setViewing(true);
      unawaited(_load());
    });
  }

  @override
  void dispose() {
    if (_viewing) _notifier.setViewing(false);
    super.dispose();
  }

  Future<void> _load() async {
    if (!mounted) return;
    final node = ref.read(nodeProvider).activeNode;
    if (node == null) return;
    final notifier = _notifier;
    await notifier.restore(node.id);
    if (!mounted) return;
    final exists = await notifier.open();
    if (!exists && mounted) {
      await ref.read(chatProvider.notifier).selectEnvoyAiConversation('');
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final busy = ref.watch(envoyAiProvider.select((s) => s.busy));
    final owner = ref.watch(nodeProvider).isOwnerProfile;
    ref.listen(nodeProvider.select((s) => s.connectionState), (_, next) {
      if (next != NodeConnectionState.connected) return;
      unawaited(_load());
      final node = ref.read(nodeProvider).activeNode;
      if (node != null) {
        ref
            .read(chatProvider.notifier)
            .loadAgentHistory('${node.id}:envoyai')
            .ignore();
      }
    });
    final supported = ref.watch(envoyAiProvider.select((s) => s.supported));
    if (supported != true) return const SizedBox.shrink();
    final unread = ref.watch(
      envoyAiProvider.select(
        (s) => s.unread.keys.where((id) => id != s.conversationId).length,
      ),
    );
    return Row(
      mainAxisSize: MainAxisSize.min,
      children: [
        IconButton(
          icon: Badge(
            isLabelVisible: unread > 0,
            label: Text('$unread'),
            child: const Icon(Icons.forum_outlined),
          ),
          tooltip: unread > 0
              ? '${l10n.envoyAiConversations} · ${l10n.envoyAiUnread(unread)}'
              : l10n.envoyAiConversations,
          onPressed: busy
              ? null
              : () {
                  unawaited(_load());
                  _showConversations(context);
                },
        ),
        if (owner)
          IconButton(
            icon: const Icon(Icons.event_outlined),
            tooltip: l10n.envoyAiSchedules,
            onPressed: () => showModalBottomSheet<void>(
              context: context,
              isScrollControlled: true,
              showDragHandle: true,
              builder: (_) => const EnvoyAiSchedulesSheet(),
            ),
          ),
      ],
    );
  }
}

/// Shows which separate EnvoyAI conversation is open.
class EnvoyAiConversationBanner extends ConsumerWidget {
  const EnvoyAiConversationBanner({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final title = ref.watch(envoyAiProvider.select((s) => s.conversationTitle));
    if (title == null) return const SizedBox.shrink();
    final busy = ref.watch(envoyAiProvider.select((s) => s.busy));
    final l10n = AppLocalizations.of(context);
    return Material(
      color: Theme.of(context).colorScheme.surfaceContainerHighest,
      child: ListTile(
        dense: true,
        leading: const Icon(Icons.forum_outlined, size: 20),
        title: Text(
          title.isEmpty ? l10n.envoyAiUntitled : title,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
        ),
        onTap: busy ? null : () => _showConversations(context),
        trailing: IconButton(
          icon: const Icon(Icons.home_outlined, size: 20),
          tooltip: l10n.envoyAiBackToMain,
          onPressed: busy
              ? null
              : () => ref
                    .read(chatProvider.notifier)
                    .selectEnvoyAiConversation(''),
        ),
      ),
    );
  }
}

/// Points to a scheduled message that arrived in another conversation.
class EnvoyAiNoticeBanner extends ConsumerWidget {
  const EnvoyAiNoticeBanner({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final notice = ref.watch(envoyAiProvider.select((s) => s.notice));
    if (notice == null) return const SizedBox.shrink();
    final busy = ref.watch(envoyAiProvider.select((s) => s.busy));
    final conversations = ref.watch(
      envoyAiProvider.select((s) => s.conversations),
    );
    final l10n = AppLocalizations.of(context);
    final scheme = Theme.of(context).colorScheme;
    final name = envoyAiConversationName(
      l10n,
      conversations,
      notice.conversationId,
    );
    return Material(
      color: scheme.primaryContainer,
      child: ListTile(
        dense: true,
        textColor: scheme.onPrimaryContainer,
        iconColor: scheme.onPrimaryContainer,
        leading: const Icon(Icons.notifications_active_outlined, size: 20),
        title: Text(
          l10n.envoyAiNewIn(name),
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
        ),
        subtitle: Text(
          notice.text,
          maxLines: 1,
          overflow: TextOverflow.ellipsis,
        ),
        trailing: Row(
          mainAxisSize: MainAxisSize.min,
          children: [
            TextButton(
              onPressed: busy
                  ? null
                  : () => ref
                        .read(chatProvider.notifier)
                        .selectEnvoyAiConversation(notice.conversationId),
              child: Text(l10n.envoyAiOpenConversation),
            ),
            IconButton(
              icon: const Icon(Icons.close, size: 18),
              tooltip: l10n.commonClose,
              onPressed: ref.read(envoyAiProvider.notifier).dismissNotice,
            ),
          ],
        ),
      ),
    );
  }
}

class _ConversationsSheet extends ConsumerStatefulWidget {
  const _ConversationsSheet();

  @override
  ConsumerState<_ConversationsSheet> createState() =>
      _ConversationsSheetState();
}

class _ConversationsSheetState extends ConsumerState<_ConversationsSheet> {
  bool _busy = false;
  String? _error;

  Future<void> _run(Future<void> Function() work) async {
    final l10n = AppLocalizations.of(context);
    setState(() {
      _busy = true;
      _error = null;
    });
    try {
      await work();
    } catch (e) {
      if (mounted) setState(() => _error = envoyAiError(e, l10n));
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  void _pick(String id) {
    unawaited(ref.read(chatProvider.notifier).selectEnvoyAiConversation(id));
    Navigator.of(context).pop();
  }

  Future<void> _create() => _run(() async {
    final notifier = ref.read(envoyAiProvider.notifier);
    final created = await notifier.client!.envoyAi('createConversation');
    await notifier.refreshConversations();
    if (mounted) _pick((created as Map)['id'].toString());
  });

  Future<void> _rename(String id, String title) async {
    final l10n = AppLocalizations.of(context);
    final controller = TextEditingController(text: title);
    final next = await showDialog<String>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(l10n.envoyAiRename),
        content: TextField(
          controller: controller,
          autofocus: true,
          maxLength: 80,
        ),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(),
            child: Text(l10n.commonCancel),
          ),
          FilledButton(
            onPressed: () => Navigator.of(ctx).pop(controller.text.trim()),
            child: Text(l10n.commonSave),
          ),
        ],
      ),
    );
    if (next == null || !mounted) return;
    await _run(() async {
      final notifier = ref.read(envoyAiProvider.notifier);
      await notifier.client!.envoyAi('renameConversation', {
        'id': id,
        'title': next,
      });
      await notifier.refreshConversations();
    });
  }

  Future<void> _delete(String id) async {
    final l10n = AppLocalizations.of(context);
    final ok = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: Text(l10n.envoyAiDeleteConversation),
        content: Text(l10n.envoyAiDeleteConversationBody),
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
    await _run(() async {
      final notifier = ref.read(envoyAiProvider.notifier);
      final chat = ref.read(chatProvider.notifier);
      await notifier.client!.envoyAi('deleteConversation', {'id': id});
      if (!await notifier.refreshConversations()) {
        await chat.selectEnvoyAiConversation('');
      }
      unawaited(notifier.refreshUnread());
    });
  }

  Widget? _dot(EnvoyAiState state, String id, AppLocalizations l10n) {
    if (id == state.conversationId || !state.unread.containsKey(id)) {
      return null;
    }
    return Semantics(
      label: l10n.envoyAiUnread(1),
      child: const Badge(smallSize: 8),
    );
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final state = ref.watch(envoyAiProvider);
    return SafeArea(
      child: ConstrainedBox(
        constraints: BoxConstraints(
          maxHeight: MediaQuery.of(context).size.height * 0.7,
        ),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          children: [
            ListTile(
              leading: const Icon(Icons.add),
              title: Text(l10n.envoyAiNewConversation),
              enabled: !_busy,
              onTap: _create,
            ),
            if (_error != null)
              Padding(
                padding: const EdgeInsets.fromLTRB(16, 0, 16, 8),
                child: Text(
                  _error!,
                  style: TextStyle(color: Theme.of(context).colorScheme.error),
                ),
              ),
            const Divider(height: 1),
            Flexible(
              child: ListView(
                shrinkWrap: true,
                children: [
                  ListTile(
                    leading: _dot(state, '', l10n),
                    title: Text(l10n.envoyAiMainConversation),
                    selected: state.conversationId.isEmpty,
                    onTap: () => _pick(''),
                  ),
                  for (final c in state.conversations)
                    Builder(
                      builder: (_) {
                        final id = c['id']?.toString() ?? '';
                        final title = c['title']?.toString() ?? '';
                        return ListTile(
                          leading: _dot(state, id, l10n),
                          title: Text(
                            title.isEmpty ? l10n.envoyAiUntitled : title,
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                          ),
                          selected: state.conversationId == id,
                          onTap: () => _pick(id),
                          trailing: PopupMenuButton<String>(
                            enabled: !_busy,
                            onSelected: (v) => v == 'rename'
                                ? _rename(id, title)
                                : _delete(id),
                            itemBuilder: (_) => [
                              PopupMenuItem(
                                value: 'rename',
                                child: Text(l10n.envoyAiRename),
                              ),
                              PopupMenuItem(
                                value: 'delete',
                                child: Text(l10n.commonDelete),
                              ),
                            ],
                          ),
                        );
                      },
                    ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
