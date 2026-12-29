import 'dart:convert';
import 'dart:typed_data';

import '../../home_rpc_session.dart';

/// EnvoyAI turns, conversations, schedules, reply files and approvals.
mixin EnvoyAiRpcs on HomeRpcSession {
  Future<Map<String, dynamic>> runOwnerAgentTurn(
    String message, {
    String? locale,
    String? conversationId,
  }) async {
    final result = await homeClient.call('runOwnerAgentTurn', {
      'message': message,
      if (locale != null && locale.isNotEmpty) 'locale': locale,
      if (conversationId != null && conversationId.isNotEmpty)
        'conversationId': conversationId,
    }, const Duration(seconds: 300));
    return result is Map ? Map<String, dynamic>.from(result) : {};
  }

  Future<dynamic> envoyAi(
    String action, [
    Map<String, dynamic>? params,
    Duration timeout = const Duration(seconds: 60),
  ]) {
    return homeClient.call('envoyAi', {
      'action': action,
      'params': params ?? <String, dynamic>{},
    }, timeout);
  }

  /// Loads a reply file in chunks small enough for the relay.
  Future<Uint8List> readEnvoyAiFile(String id) async {
    const chunk = 256 * 1024;
    final out = BytesBuilder(copy: false);
    while (true) {
      final result =
          await envoyAi('readFile', {
                'id': id,
                'offset': out.length,
                'length': chunk,
              })
              as Map;
      final bytes = base64Decode(result['contentBase64'] as String);
      out.add(bytes);
      final size = (result['size'] as num?)?.toInt();
      if (size == null || bytes.isEmpty || out.length >= size) break;
    }
    return out.takeBytes();
  }

  Future<List<Map<String, dynamic>>> envoyAiList(String action) async {
    final result = await envoyAi(action);
    if (result is! List) return const [];
    return result
        .whereType<Map>()
        .map((e) => Map<String, dynamic>.from(e))
        .toList();
  }
}
