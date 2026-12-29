import 'dart:async';
import 'dart:ui' show PlatformDispatcher;

import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:shared_preferences/shared_preferences.dart';

import '../services/product/node_service_client.dart';
import 'locale_provider.dart';
import 'node_provider.dart';

List<Map<String, dynamic>> _maps(Object? value) => value is List
    ? value.whereType<Map>().map((e) => Map<String, dynamic>.from(e)).toList()
    : const [];

/// Conversation id inside `__envoy_ai__:<profile>#<id>`; '' for the main one.
String envoyAiConversationOf(String? key) {
  if (key == null || !key.startsWith('__envoy_ai__:')) return '';
  final hash = key.indexOf('#');
  return hash < 0 ? '' : key.substring(hash + 1);
}

String envoyAiHistoryKey(String conversationId) =>
    conversationId.isEmpty ? 'envoyai' : 'envoyai#$conversationId';

class EnvoyAiTurnInfo {
  final List<Map<String, dynamic>> approvals;
  final List<Map<String, dynamic>> files;
  final List<Map<String, dynamic>> sources;
  final bool stopped;

  const EnvoyAiTurnInfo({
    this.approvals = const [],
    this.files = const [],
    this.sources = const [],
    this.stopped = false,
  });

  static EnvoyAiTurnInfo? fromMessage(Map<String, dynamic> message) {
    final metadata = message['metadata'];
    final turn = metadata is Map ? metadata['assistantTurn'] : null;
    if (turn is! Map) return null;
    final info = EnvoyAiTurnInfo(
      approvals: _maps(turn['approvalItems']),
      files: _maps(turn['files']),
      sources: _maps(turn['webSources']),
      stopped: turn['stopped'] == true,
    );
    final empty =
        info.approvals.isEmpty &&
        info.files.isEmpty &&
        info.sources.isEmpty &&
        !info.stopped;
    return empty ? null : info;
  }
}

/// True when the home node is too old to know the EnvoyAI actions.
bool isEnvoyAiUnsupported(Object error) =>
    error.toString().contains('Unknown method: envoyAi');

class EnvoyAiState {
  final String conversationId;
  final List<Map<String, dynamic>> conversations;
  final Map<String, EnvoyAiTurnInfo> turns;
  final bool busy;
  final bool stopping;
  final String stage;
  final String partial;

  /// Approval status by id: pending, approved, rejected or expired.
  final Map<String, String> approvals;
  final Set<String> approvalFailed;
  final String? deciding;

  /// Scheduled messages not seen yet, by conversation.
  final Map<String, String> unread;

  /// Null until the home node has answered; false for older desktops.
  final bool? supported;

  /// Another conversation's messages are loading.
  final bool switching;

  const EnvoyAiState({
    this.conversationId = '',
    this.conversations = const [],
    this.turns = const {},
    this.busy = false,
    this.stopping = false,
    this.stage = 'thinking',
    this.partial = '',
    this.approvals = const {},
    this.approvalFailed = const {},
    this.deciding,
    this.unread = const {},
    this.supported,
    this.switching = false,
  });

  EnvoyAiState copyWith({
    String? conversationId,
    List<Map<String, dynamic>>? conversations,
    Map<String, EnvoyAiTurnInfo>? turns,
    bool? busy,
    bool? stopping,
    String? stage,
    String? partial,
    Map<String, String>? approvals,
    Set<String>? approvalFailed,
    String? Function()? deciding,
    Map<String, String>? unread,
    bool? supported,
    bool? switching,
  }) => EnvoyAiState(
    conversationId: conversationId ?? this.conversationId,
    conversations: conversations ?? this.conversations,
    turns: turns ?? this.turns,
    busy: busy ?? this.busy,
    stopping: stopping ?? this.stopping,
    stage: stage ?? this.stage,
    partial: partial ?? this.partial,
    approvals: approvals ?? this.approvals,
    approvalFailed: approvalFailed ?? this.approvalFailed,
    deciding: deciding != null ? deciding() : this.deciding,
    unread: unread ?? this.unread,
    supported: supported ?? this.supported,
    switching: switching ?? this.switching,
  );

  /// A scheduled message waiting in another conversation.
  ({String conversationId, String text})? get notice {
    for (final e in unread.entries) {
      if (e.key != conversationId) {
        return (conversationId: e.key, text: e.value);
      }
    }
    return null;
  }

  String? get conversationTitle {
    if (conversationId.isEmpty) return null;
    for (final c in conversations) {
      if (c['id'] == conversationId) return c['title']?.toString() ?? '';
    }
    return '';
  }
}

class EnvoyAiNotifier extends StateNotifier<EnvoyAiState> {
  EnvoyAiNotifier(this._ref) : super(const EnvoyAiState());

  final Ref _ref;
  String? _nodeId;
  Future<void>? _restoring;
  int _sending = 0;
  final Set<String> _running = {};
  int _progressEvents = 0;
  int _viewers = 0;
  bool get _viewing => _viewers > 0;

  static String _prefKey(String nodeId) => 'envoyai.conversation.$nodeId';

  NodeServiceClient? get client {
    final remote = _ref.read(nodeProvider.notifier).client;
    return remote == null ? null : NodeServiceClient(remote);
  }

  bool get isOwner => _ref.read(nodeProvider).isOwnerProfile;

  /// Restores the conversation shown last on this home node.
  Future<void> restore(String nodeId) {
    if (_nodeId == nodeId) return _restoring ?? Future.value();
    _nodeId = nodeId;
    _sending = 0;
    _running.clear();
    state = const EnvoyAiState();
    return _restoring = () async {
      try {
        final prefs = await SharedPreferences.getInstance();
        final saved = prefs.getString(_prefKey(nodeId)) ?? '';
        if (mounted && _nodeId == nodeId && saved.isNotEmpty) {
          state = state.copyWith(conversationId: saved);
        }
      } catch (_) {
        // Preferences may be unavailable in tests.
      } finally {
        if (_nodeId == nodeId) _restoring = null;
      }
    }();
  }

  bool isRestoring(String nodeId) => _nodeId != nodeId || _restoring != null;

  Future<void> select(String id) async {
    _running.clear();
    state = state.copyWith(
      conversationId: id,
      busy: _sending > 0,
      stopping: false,
      partial: '',
      stage: 'thinking',
    );
    _markSeen(id);
    unawaited(refreshProgress());
    final nodeId = _nodeId;
    if (nodeId == null) return;
    try {
      final prefs = await SharedPreferences.getInstance();
      await prefs.setString(_prefKey(nodeId), id);
    } catch (_) {}
  }

  void setSwitching(bool value) {
    if (mounted) state = state.copyWith(switching: value);
  }

  /// Whether the EnvoyAI chat is on screen.
  void setViewing(bool value) {
    _viewers = value ? _viewers + 1 : (_viewers > 0 ? _viewers - 1 : 0);
    if (value) _markSeen(state.conversationId);
  }

  Future<List<Map<String, dynamic>>> _loadConversations(
    NodeServiceClient rpc,
  ) async {
    try {
      final list = await rpc.envoyAiList('listConversations');
      if (mounted) state = state.copyWith(conversations: list, supported: true);
      return list;
    } catch (e) {
      if (!isEnvoyAiUnsupported(e)) rethrow;
      if (mounted) state = state.copyWith(supported: false);
      return const [];
    }
  }

  /// Returns false when the selected conversation no longer exists.
  Future<bool> refreshConversations() async {
    final rpc = client;
    if (rpc == null) return true;
    try {
      final list = await _loadConversations(rpc);
      if (!mounted) return true;
      final id = state.conversationId;
      return id.isEmpty || list.any((c) => c['id'] == id);
    } catch (_) {
      return true;
    }
  }

  /// Loads everything the EnvoyAI chat shows when it opens.
  Future<bool> open() async {
    final exists = await refreshConversations();
    if (mounted && state.supported == true) {
      unawaited(refreshProgress());
      unawaited(refreshUnread());
      unawaited(refreshApprovals());
    }
    return exists;
  }

  void _setUnread(Object? result) {
    if (!mounted) return;
    state = state.copyWith(
      unread: {
        for (final u in _maps(result))
          u['conversationId']?.toString() ?? '': u['text']?.toString() ?? '',
      },
    );
  }

  Future<void> refreshUnread() async {
    final rpc = client;
    if (rpc == null || !isOwner || state.supported == false) return;
    try {
      _setUnread(await rpc.envoyAi('listUnread'));
      if (mounted && _viewing) _markSeen(state.conversationId);
    } catch (_) {}
  }

  void _markSeen(String id) {
    if (!state.unread.containsKey(id)) return;
    state = state.copyWith(unread: {...state.unread}..remove(id));
    final rpc = client;
    if (rpc == null || !isOwner) return;
    unawaited(
      rpc
          .envoyAi('markSeen', {'conversationId': id})
          .then(_setUnread, onError: (_) {}),
    );
  }

  /// Remembers a scheduled message from another conversation.
  bool noticeElsewhere(String conversationId, String text, Object? metadata) {
    final turn = metadata is Map ? metadata['assistantTurn'] : null;
    if (turn is! Map || turn['scheduled'] != true) return false;
    state = state.copyWith(unread: {...state.unread, conversationId: text});
    if (conversationId.isNotEmpty &&
        !state.conversations.any((c) => c['id'] == conversationId)) {
      unawaited(refreshConversations());
    }
    return true;
  }

  void dismissNotice() {
    final notice = state.notice;
    if (notice != null) _markSeen(notice.conversationId);
  }

  /// Records reply details from home chat messages.
  void capture(Iterable<Map<String, dynamic>> messages) {
    final added = <String, EnvoyAiTurnInfo>{};
    for (final m in messages) {
      final id = m['messageId']?.toString();
      final info = EnvoyAiTurnInfo.fromMessage(m);
      if (id != null && info != null) added[id] = info;
    }
    if (added.isEmpty) return;
    state = state.copyWith(turns: {...state.turns, ...added});
    if (added.values.any((i) => i.approvals.isNotEmpty)) {
      unawaited(refreshApprovals());
    }
  }

  /// Called for a live message in the selected conversation.
  void onLiveMessage(Map<String, dynamic> message) {
    capture([message]);
    final metadata = message['metadata'];
    final turn = metadata is Map ? metadata['assistantTurn'] : null;
    if (turn is Map && turn['scheduled'] == true) {
      state = state.copyWith(
        unread: {...state.unread, state.conversationId: ''},
      );
      if (_viewing) _markSeen(state.conversationId);
    }
  }

  Future<void> refreshApprovals() async {
    final rpc = client;
    if (rpc == null || !isOwner || state.supported == false) return;
    final ids = {
      for (final t in state.turns.values)
        for (final a in t.approvals) a['id']?.toString() ?? '',
    }..remove('');
    if (ids.isEmpty) return;
    try {
      final result = await rpc.envoyAi('approvalStates', {
        'ids': ids.take(500).toList(),
      });
      if (!mounted || result is! Map) return;
      state = state.copyWith(
        approvals: {
          ...state.approvals,
          for (final e in result.entries) '${e.key}': '${e.value}',
        },
      );
    } catch (_) {}
  }

  Future<bool> decide(String id, bool approve) async {
    final rpc = client;
    if (rpc == null || state.deciding != null) return false;
    state = state.copyWith(
      deciding: () => id,
      approvalFailed: {...state.approvalFailed}..remove(id),
    );
    var ok = false;
    var status = 'pending';
    try {
      final result = await rpc.envoyAi('decideApproval', {
        'id': id,
        'approve': approve,
      }, const Duration(seconds: 120));
      if (result is Map) {
        ok = result['ok'] == true;
        status = result['status']?.toString() ?? 'pending';
      }
    } catch (_) {}
    if (!mounted) return ok;
    state = state.copyWith(
      deciding: () => null,
      approvals: {...state.approvals, id: status},
      approvalFailed: !ok && status == 'pending'
          ? {...state.approvalFailed, id}
          : null,
    );
    return ok;
  }

  void _syncBusy() {
    if (!mounted) return;
    final busy = _sending > 0 || _running.isNotEmpty;
    state = busy
        ? state.copyWith(busy: true)
        : state.copyWith(busy: false, stopping: false, partial: '');
  }

  Future<void> send(NodeServiceClient rpc, String text) async {
    final nodeId = _nodeId;
    _sending++;
    state = state.copyWith(
      busy: true,
      stopping: false,
      stage: 'thinking',
      partial: '',
    );
    final locale =
        _ref.read(localeOverrideProvider) ?? PlatformDispatcher.instance.locale;
    try {
      if (state.supported == null) await _loadConversations(rpc);
      if (state.supported == false) {
        await rpc.sendToOpenClaw(text);
        return;
      }
      await rpc.runOwnerAgentTurn(
        text,
        locale: locale.languageCode,
        conversationId: state.conversationId,
      );
    } finally {
      if (mounted && _nodeId == nodeId) {
        _sending--;
        _syncBusy();
        if (_running.isNotEmpty) unawaited(refreshProgress());
        if (state.conversationId.isNotEmpty) unawaited(refreshConversations());
      }
    }
  }

  /// Picks up a reply that started before this chat was opened.
  Future<void> refreshProgress() async {
    final rpc = client;
    if (rpc == null || state.supported == false) return;
    final id = state.conversationId;
    final seen = _progressEvents;
    try {
      final result = await rpc.envoyAi('progress', {'conversationId': id});
      if (!mounted || state.conversationId != id || seen != _progressEvents) {
        return;
      }
      _running.clear();
      if (result is Map) {
        onProgress(Map<String, dynamic>.from(result));
      } else {
        _syncBusy();
      }
    } catch (_) {}
  }

  void onProgress(Map<String, dynamic> data) {
    if ((data['conversationId']?.toString() ?? '') != state.conversationId) {
      return;
    }
    _progressEvents++;
    final turnId = data['turnId']?.toString() ?? '';
    final stage = data['stage']?.toString() ?? 'thinking';
    if (stage == 'done') {
      _running.remove(turnId);
      _syncBusy();
      return;
    }
    _running.add(turnId);
    state = state.copyWith(
      busy: true,
      stage: stage,
      partial: data['text']?.toString() ?? '',
    );
  }

  Future<bool> stop() async {
    final rpc = client;
    if (rpc == null) return false;
    state = state.copyWith(stopping: true);
    try {
      final result = await rpc.envoyAi('stop', {
        'conversationId': state.conversationId,
      });
      if (result is Map && result['stopped'] == true) return true;
      if (mounted) {
        _running.clear();
        state = state.copyWith(stopping: false);
        _syncBusy();
      }
      return true;
    } catch (_) {
      if (mounted) state = state.copyWith(stopping: false);
      return false;
    }
  }
}

final envoyAiProvider = StateNotifierProvider<EnvoyAiNotifier, EnvoyAiState>(
  (ref) => EnvoyAiNotifier(ref),
);
