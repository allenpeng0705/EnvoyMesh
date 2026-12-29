import 'package:flutter/material.dart';

import '../../l10n/app_localizations.dart';

/// A localized message for an error from the home node.
String envoyAiError(Object error, AppLocalizations l10n) {
  final text = error.toString().toLowerCase();
  final known = <String, String>{
    'too many conversations': l10n.envoyAiErrTooManyConversations,
    'conversation no longer exists': l10n.envoyAiErrConversationGone,
    'too many schedules': l10n.envoyAiErrTooManySchedules,
    'schedule no longer exists': l10n.envoyAiErrScheduleGone,
    'time in the future': l10n.envoyAiFutureTime,
    'only the owner': l10n.envoyAiErrOwnerOnly,
  };
  for (final e in known.entries) {
    if (text.contains(e.key)) return e.value;
  }
  debugPrint('[envoy-ai] $error');
  return l10n.envoyAiFailed;
}

void envoyAiSnack(BuildContext context, String text) {
  ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(text)));
}

String envoyAiConversationName(
  AppLocalizations l10n,
  List<Map<String, dynamic>> conversations,
  String id,
) {
  if (id.isEmpty) return l10n.envoyAiMainConversation;
  final title = conversations
      .where((c) => c['id'] == id)
      .map((c) => c['title']?.toString() ?? '')
      .firstOrNull;
  return title == null || title.isEmpty ? l10n.envoyAiUntitled : title;
}

/// A stopped reply that had written nothing yet.
bool isEmptyEnvoyAiStop(String? text) {
  final t = text?.trim() ?? '';
  return t.isEmpty || t == 'Stopped.';
}

typedef EnvoyAiDetail = ({String label, String value});

/// Plain-language title and details for an approval request.
({String title, List<EnvoyAiDetail> details}) envoyAiApprovalText(
  Map<String, dynamic> item,
  AppLocalizations l10n,
) {
  final title = item['title']?.toString() ?? '';
  final tool = item['tool'];
  if (tool is! Map) {
    final description = item['description']?.toString() ?? '';
    return (
      title: title,
      details: [if (description.isNotEmpty) (label: '', value: description)],
    );
  }
  final action = switch (tool['name']) {
    'chat.send' => l10n.envoyAiActChatSend,
    'share.send' => l10n.envoyAiActShareSend,
    'mesh.notes_create' => l10n.envoyAiActNoteCreate,
    'mesh.notes_export_obsidian' => l10n.envoyAiActObsidian,
    'mesh.notes_export_mcp' => l10n.envoyAiActNotesMcp,
    'mesh.library_export_ipfs' => l10n.envoyAiActIpfs,
    'mesh.revoke-external-agent' => l10n.envoyAiActRevoke,
    'mesh.task.cancel' => l10n.envoyAiActTaskCancel,
    'mesh.intro.run_autopilot' => l10n.envoyAiActAutopilot,
    _ => null,
  };
  final contact = item['contactDisplayName']?.toString().trim() ?? '';
  final raw = tool['details'];
  return (
    title: action ?? l10n.envoyAiActOther,
    details: [
      if (action == null && title.isNotEmpty) (label: '', value: title),
      if (contact.isNotEmpty) (label: l10n.envoyAiFTo, value: contact),
      if (raw is List)
        for (final d in raw.whereType<Map>())
          (
            label: _fieldLabel('${d['key'] ?? ''}', l10n),
            value: _fieldValue(
              '${d['key'] ?? ''}',
              '${d['value'] ?? ''}',
              l10n,
            ),
          ),
    ],
  );
}

String _fieldLabel(String key, AppLocalizations l10n) => switch (key) {
  'targetOwnerId' => l10n.envoyAiFTo,
  'text' => l10n.envoyAiFMessage,
  'path' || 'filename' || 'documentId' => l10n.envoyAiFFile,
  'relativePaths' => l10n.envoyAiFFiles,
  'content' => l10n.envoyAiFContent,
  'subfolder' => l10n.envoyAiFFolder,
  'sensitivity' => l10n.envoyAiFVisibility,
  'exportToObsidian' => l10n.envoyAiFObsidian,
  'exportToMcp' => l10n.envoyAiFMcp,
  'targetRootLabel' => l10n.envoyAiFDestination,
  'reason' => l10n.envoyAiFReason,
  'notes' => l10n.envoyAiFNote,
  'maxResponses' => l10n.envoyAiFMaxReplies,
  'agentId' => l10n.envoyAiFAgent,
  'taskId' => l10n.envoyAiFTask,
  'mode' => l10n.envoyAiFMode,
  _ =>
    key
        .replaceAllMapped(RegExp(r'([a-z])([A-Z])'), (m) => '${m[1]} ${m[2]}')
        .replaceAll(RegExp(r'[_-]+'), ' '),
};

String _fieldValue(String key, String value, AppLocalizations l10n) {
  if (value == 'true') return l10n.envoyAiYes;
  if (key != 'sensitivity') return value;
  return switch (value) {
    'public' => l10n.envoyAiVPublic,
    'friends' => l10n.envoyAiVFriends,
    'private' => l10n.envoyAiVPrivate,
    _ => value,
  };
}

/// Light Markdown formatting for the reply preview.
TextSpan envoyAiMarkdown(String source) {
  const bold = TextStyle(fontWeight: FontWeight.w600);
  final spans = <TextSpan>[];
  var code = false;
  final lines = source.split('\n');
  for (final line in lines) {
    if (line.trimLeft().startsWith('```')) {
      code = !code;
      continue;
    }
    if (spans.isNotEmpty) spans.add(const TextSpan(text: '\n'));
    if (code) {
      spans.add(
        TextSpan(
          text: line,
          style: const TextStyle(fontFamily: 'monospace'),
        ),
      );
      continue;
    }
    final heading = RegExp(r'^\s*#{1,6}\s+(.*)$').firstMatch(line);
    if (heading != null) {
      spans.add(TextSpan(text: heading[1]!.replaceAll('**', ''), style: bold));
      continue;
    }
    final text = line
        .replaceFirstMapped(RegExp(r'^(\s*)[-*+]\s+'), (m) => '${m[1]}• ')
        .replaceFirst(RegExp(r'^\s*>\s?'), '')
        .replaceAllMapped(RegExp(r'!?\[([^\]]+)\]\([^)]*\)'), (m) => m[1]!)
        .replaceAll('`', '');
    final parts = text.split('**');
    for (var i = 0; i < parts.length; i++) {
      spans.add(TextSpan(text: parts[i], style: i.isOdd ? bold : null));
    }
  }
  return TextSpan(children: spans);
}
