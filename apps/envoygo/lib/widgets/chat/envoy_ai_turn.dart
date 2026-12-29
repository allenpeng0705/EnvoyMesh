import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';

import '../../l10n/app_localizations.dart';
import '../../providers/envoy_ai_provider.dart';
import '../../utils/open_external_url.dart';
import 'envoy_ai_approvals.dart';
import 'envoy_ai_file.dart';
import 'envoy_ai_text.dart';

/// Sources, files and approvals attached to an EnvoyAI reply.
class EnvoyAiTurnExtras extends ConsumerWidget {
  const EnvoyAiTurnExtras({super.key, required this.messageId, this.text});

  final String messageId;
  final String? text;

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final info = ref.watch(envoyAiProvider.select((s) => s.turns[messageId]));
    if (info == null) return const SizedBox.shrink();
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final owner = ref.read(envoyAiProvider.notifier).isOwner;
    return Padding(
      padding: const EdgeInsets.fromLTRB(8, 0, 32, 8),
      child: Column(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          if (info.stopped && !isEmptyEnvoyAiStop(text))
            Text(l10n.envoyAiStopped, style: theme.textTheme.bodySmall),
          if (owner && info.files.isNotEmpty)
            Wrap(
              spacing: 6,
              runSpacing: 6,
              children: [
                for (final f in info.files)
                  EnvoyAiReplyFile(key: ValueKey(f['id']), file: f),
              ],
            ),
          if (info.sources.isNotEmpty) ...[
            const SizedBox(height: 4),
            Text(l10n.envoyAiSources, style: theme.textTheme.labelSmall),
            Wrap(
              spacing: 6,
              children: [
                for (final s in info.sources)
                  ActionChip(
                    visualDensity: VisualDensity.compact,
                    avatar: const Icon(Icons.link, size: 16),
                    label: ConstrainedBox(
                      constraints: const BoxConstraints(maxWidth: 220),
                      child: Text(
                        (s['title']?.toString().isNotEmpty ?? false)
                            ? s['title'].toString()
                            : Uri.tryParse('${s['url']}')?.host ?? '',
                        overflow: TextOverflow.ellipsis,
                      ),
                    ),
                    onPressed: () => openExternalUrl('${s['url'] ?? ''}'),
                  ),
              ],
            ),
          ],
          if (owner)
            for (final a in info.approvals)
              EnvoyAiApprovalCard(key: ValueKey(a['id']), item: a),
        ],
      ),
    );
  }
}

/// Live progress of the current EnvoyAI reply with a stop button.
class EnvoyAiProgressBar extends ConsumerWidget {
  const EnvoyAiProgressBar({super.key});

  @override
  Widget build(BuildContext context, WidgetRef ref) {
    final state = ref.watch(envoyAiProvider);
    if (!state.busy || state.supported == false) return const SizedBox.shrink();
    final l10n = AppLocalizations.of(context);
    final theme = Theme.of(context);
    final label = state.stopping
        ? l10n.envoyAiStopping
        : switch (state.stage) {
            'searching' => l10n.envoyAiSearching,
            'files' => l10n.envoyAiFiles,
            'browsing' => l10n.envoyAiBrowsing,
            'working' => l10n.envoyAiWorking,
            'writing' => l10n.envoyAiWriting,
            _ => l10n.envoyAiThinking,
          };
    final partial = state.partial.trim();
    return Material(
      color: theme.colorScheme.surfaceContainerHighest,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(12, 8, 8, 4),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.stretch,
          mainAxisSize: MainAxisSize.min,
          children: [
            if (partial.isNotEmpty)
              ConstrainedBox(
                constraints: const BoxConstraints(maxHeight: 140),
                child: SingleChildScrollView(
                  reverse: true,
                  child: Text.rich(
                    envoyAiMarkdown(partial),
                    style: theme.textTheme.bodyMedium,
                  ),
                ),
              ),
            Row(
              children: [
                const SizedBox(
                  width: 14,
                  height: 14,
                  child: CircularProgressIndicator(strokeWidth: 2),
                ),
                const SizedBox(width: 8),
                Expanded(child: Text(label, style: theme.textTheme.bodySmall)),
                TextButton.icon(
                  icon: const Icon(Icons.stop_circle_outlined, size: 18),
                  label: Text(l10n.envoyAiStop),
                  onPressed: state.stopping
                      ? null
                      : () async {
                          final ok = await ref
                              .read(envoyAiProvider.notifier)
                              .stop();
                          if (!ok && context.mounted) {
                            envoyAiSnack(context, l10n.envoyAiFailed);
                          }
                        },
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
