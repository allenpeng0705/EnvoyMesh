import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/app_localizations.dart';
import '../../providers/envoy_ai_provider.dart';
import '../../providers/node_provider.dart';
import 'envoy_ai_text.dart';

/// One request that needs the owner's approval.
class EnvoyAiApprovalCard extends ConsumerStatefulWidget {
  const EnvoyAiApprovalCard({super.key, required this.item});

  final Map<String, dynamic> item;

  @override
  ConsumerState<EnvoyAiApprovalCard> createState() =>
      _EnvoyAiApprovalCardState();
}

class _EnvoyAiApprovalCardState extends ConsumerState<EnvoyAiApprovalCard> {
  bool _expanded = false;

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final item = widget.item;
    final id = item['id']?.toString() ?? '';
    final state = ref.watch(envoyAiProvider);
    final status = state.approvals[id] ?? 'pending';
    final busy = state.deciding == id;
    final text = envoyAiApprovalText(item, l10n);
    final draft = item['actionType'] == 'tool_call'
        ? ''
        : item['draftContent']?.toString() ?? '';
    final long = [
      ...text.details.map((d) => d.value),
      draft,
    ].any((v) => v.length > 160 || '\n'.allMatches(v).length > 3);
    final maxLines = _expanded ? null : 4;
    final overflow = _expanded ? null : TextOverflow.ellipsis;
    final body = theme.textTheme.bodySmall;

    void decide(bool approve) =>
        ref.read(envoyAiProvider.notifier).decide(id, approve);

    return Card(
      margin: const EdgeInsets.only(top: 6),
      child: Padding(
        padding: const EdgeInsets.all(12),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(text.title, style: theme.textTheme.titleSmall),
            for (final d in text.details) ...[
              const SizedBox(height: 4),
              Text.rich(
                TextSpan(
                  children: [
                    if (d.label.isNotEmpty)
                      TextSpan(
                        text: '${d.label}: ',
                        style: const TextStyle(fontWeight: FontWeight.w600),
                      ),
                    TextSpan(text: d.value),
                  ],
                ),
                maxLines: maxLines,
                overflow: overflow,
                style: body,
              ),
            ],
            if (draft.isNotEmpty) ...[
              const SizedBox(height: 4),
              Text(
                '“$draft”',
                maxLines: maxLines,
                overflow: overflow,
                style: body?.copyWith(fontStyle: FontStyle.italic),
              ),
            ],
            if (long)
              TextButton(
                style: TextButton.styleFrom(
                  padding: EdgeInsets.zero,
                  visualDensity: VisualDensity.compact,
                ),
                onPressed: () => setState(() => _expanded = !_expanded),
                child: Text(
                  _expanded ? l10n.envoyAiShowLess : l10n.envoyAiShowMore,
                ),
              ),
            if (status == 'pending' && state.approvalFailed.contains(id)) ...[
              const SizedBox(height: 8),
              Text(
                l10n.envoyAiApprovalRetry,
                style: body?.copyWith(color: theme.colorScheme.error),
              ),
            ],
            const SizedBox(height: 8),
            if (status != 'pending')
              Text(
                switch (status) {
                  'approved' => l10n.envoyAiApproved,
                  'rejected' => l10n.envoyAiRejected,
                  _ => l10n.envoyAiApprovalExpired,
                },
                style: theme.textTheme.labelMedium?.copyWith(
                  color: theme.colorScheme.primary,
                ),
              )
            else
              Wrap(
                spacing: 8,
                runSpacing: 8,
                crossAxisAlignment: WrapCrossAlignment.center,
                children: [
                  FilledButton(
                    onPressed: state.deciding != null
                        ? null
                        : () => decide(true),
                    child: Text(l10n.envoyAiApprove),
                  ),
                  OutlinedButton(
                    onPressed: state.deciding != null
                        ? null
                        : () => decide(false),
                    child: Text(l10n.envoyAiReject),
                  ),
                  if (busy)
                    const SizedBox(
                      width: 18,
                      height: 18,
                      child: CircularProgressIndicator(strokeWidth: 2),
                    ),
                ],
              ),
          ],
        ),
      ),
    );
  }
}

/// Every request waiting for the owner's approval.
class EnvoyAiApprovalsScreen extends ConsumerStatefulWidget {
  const EnvoyAiApprovalsScreen({super.key});

  @override
  ConsumerState<EnvoyAiApprovalsScreen> createState() =>
      _EnvoyAiApprovalsScreenState();
}

class _EnvoyAiApprovalsScreenState
    extends ConsumerState<EnvoyAiApprovalsScreen> {
  List<Map<String, dynamic>>? _items;
  Object? _error;
  bool _loading = false;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) => _load());
  }

  Future<void> _load() async {
    if (!mounted || _loading) return;
    final nodeState = ref.read(nodeProvider);
    final node = nodeState.activeNode;
    final notifier = ref.read(envoyAiProvider.notifier);
    final rpc = notifier.client;
    if (node == null ||
        rpc == null ||
        nodeState.connectionState != NodeConnectionState.connected) {
      return;
    }
    _loading = true;
    setState(() => _error = null);
    try {
      await notifier.restore(node.id);
      final items = await rpc.envoyAiList('listApprovals');
      if (mounted) setState(() => _items = items);
    } catch (e) {
      if (mounted) setState(() => _error = e);
    } finally {
      _loading = false;
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    // A notification can open this screen before the home node connects.
    ref.listen(nodeProvider.select((s) => s.connectionState), (_, next) {
      if (next == NodeConnectionState.connected && _items == null) _load();
    });
    final items = _items;
    final error = _error;
    return Scaffold(
      appBar: AppBar(title: Text(l10n.envoyAiApprovals)),
      body: error != null
          ? Center(
              child: Padding(
                padding: const EdgeInsets.all(24),
                child: Column(
                  mainAxisSize: MainAxisSize.min,
                  children: [
                    Text(
                      isEnvoyAiUnsupported(error)
                          ? l10n.envoyAiUpdateDesktop
                          : envoyAiError(error, l10n),
                      textAlign: TextAlign.center,
                    ),
                    const SizedBox(height: 12),
                    OutlinedButton(
                      onPressed: _load,
                      child: Text(l10n.commonRetry),
                    ),
                  ],
                ),
              ),
            )
          : items == null
          ? const Center(child: CircularProgressIndicator())
          : RefreshIndicator(
              onRefresh: _load,
              child: ListView(
                physics: const AlwaysScrollableScrollPhysics(),
                padding: const EdgeInsets.all(16),
                children: [
                  if (items.isEmpty)
                    Padding(
                      padding: const EdgeInsets.only(top: 48),
                      child: Text(
                        l10n.envoyAiNoApprovals,
                        textAlign: TextAlign.center,
                      ),
                    ),
                  for (final item in items)
                    Padding(
                      padding: const EdgeInsets.only(bottom: 8),
                      child: EnvoyAiApprovalCard(
                        key: ValueKey(item['id']),
                        item: item,
                      ),
                    ),
                ],
              ),
            ),
    );
  }
}
