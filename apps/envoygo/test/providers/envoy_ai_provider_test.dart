import 'dart:async';
import 'dart:typed_data';

import 'package:envoygo/l10n/app_localizations.dart';
import 'package:envoygo/providers/envoy_ai_provider.dart';
import 'package:envoygo/services/product/node_service_client.dart';
import 'package:envoygo/widgets/chat/envoy_ai_approvals.dart';
import 'package:envoygo/widgets/chat/envoy_ai_file.dart';
import 'package:envoygo/widgets/chat/envoy_ai_schedules.dart';
import 'package:envoygo/widgets/chat/envoy_ai_text.dart';
import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:flutter_test/flutter_test.dart';
import 'package:shared_preferences/shared_preferences.dart';

class _FakeRpc extends Fake implements NodeServiceClient {
  _FakeRpc({this.legacy = false});

  final bool legacy;
  final calls = <String>[];
  final turn = Completer<void>();

  @override
  Future<List<Map<String, dynamic>>> envoyAiList(String action) async {
    if (legacy) throw Exception('Unknown method: envoyAi');
    return const [];
  }

  @override
  Future<void> sendToOpenClaw(String text) async => calls.add('legacy');

  @override
  Future<Map<String, dynamic>> runOwnerAgentTurn(
    String message, {
    String? locale,
    String? conversationId,
  }) async {
    calls.add('turn');
    await turn.future;
    return {};
  }
}

void main() {
  TestWidgetsFlutterBinding.ensureInitialized();

  test('maps conversation thread keys', () {
    expect(envoyAiConversationOf('__envoy_ai__'), '');
    expect(envoyAiConversationOf('__envoy_ai__:owner'), '');
    expect(envoyAiConversationOf('__envoy_ai__:owner#abc'), 'abc');
    expect(envoyAiConversationOf('envoy:owner:x#y'), '');
    expect(envoyAiHistoryKey(''), 'envoyai');
    expect(envoyAiHistoryKey('abc'), 'envoyai#abc');
  });

  test('reads reply details from chat messages', () {
    final info = EnvoyAiTurnInfo.fromMessage({
      'metadata': {
        'assistantTurn': {
          'files': [
            {'id': 'f1', 'name': 'a.pdf'},
          ],
          'webSources': [
            {'url': 'https://example.com', 'title': 'Example'},
          ],
          'stopped': true,
        },
      },
    });
    expect(info!.files.single['name'], 'a.pdf');
    expect(info.sources, hasLength(1));
    expect(info.stopped, isTrue);
    expect(
      EnvoyAiTurnInfo.fromMessage({
        'metadata': {
          'assistantTurn': {'domain': 'knowledge'},
        },
      }),
      isNull,
    );
  });

  test('restores the selected conversation and follows its progress', () async {
    SharedPreferences.setMockInitialValues({'envoyai.conversation.home': 'c1'});
    final container = ProviderContainer();
    addTearDown(container.dispose);
    final notifier = container.read(envoyAiProvider.notifier);
    await notifier.restore('home');
    expect(container.read(envoyAiProvider).conversationId, 'c1');

    notifier.onProgress({
      'conversationId': '',
      'stage': 'writing',
      'text': 'x',
    });
    expect(container.read(envoyAiProvider).busy, isFalse);
    notifier.onProgress({
      'conversationId': 'c1',
      'stage': 'writing',
      'text': 'Hello',
    });
    expect(container.read(envoyAiProvider).partial, 'Hello');
    notifier.onProgress({'conversationId': 'c1', 'stage': 'done'});
    expect(container.read(envoyAiProvider).busy, isFalse);
  });

  test('keeps a notice for reminders in another conversation', () async {
    SharedPreferences.setMockInitialValues({});
    final container = ProviderContainer();
    addTearDown(container.dispose);
    final notifier = container.read(envoyAiProvider.notifier);
    expect(
      notifier.noticeElsewhere('c2', 'hi', {'assistantTurn': {}}),
      isFalse,
    );
    expect(
      notifier.noticeElsewhere('c2', '⏰ Water', {
        'assistantTurn': {'scheduled': true},
      }),
      isTrue,
    );
    expect(container.read(envoyAiProvider).notice?.conversationId, 'c2');
    await notifier.select('c2');
    expect(container.read(envoyAiProvider).notice, isNull);
  });

  test('builds repeat schedules', () {
    final sunday = DateTime(2026, 12, 27, 8, 30);
    expect(envoyAiCron('once', sunday), isNull);
    expect(envoyAiCron('daily', sunday), '30 8 * * *');
    expect(envoyAiCron('weekly', sunday), '30 8 * * 0');
  });

  test('falls back to the older send on an older desktop', () async {
    final container = ProviderContainer();
    addTearDown(container.dispose);
    final rpc = _FakeRpc(legacy: true);
    await container.read(envoyAiProvider.notifier).send(rpc, 'hi');
    expect(rpc.calls, ['legacy']);
    expect(container.read(envoyAiProvider).supported, isFalse);
    expect(container.read(envoyAiProvider).busy, isFalse);
  });

  test('stays busy until every overlapping reply is done', () async {
    final container = ProviderContainer();
    addTearDown(container.dispose);
    final notifier = container.read(envoyAiProvider.notifier);
    final rpc = _FakeRpc();
    final sending = notifier.send(rpc, 'hi');
    notifier.onProgress({'turnId': 'other', 'stage': 'thinking'});
    notifier.onProgress({'turnId': 'other', 'stage': 'done'});
    expect(container.read(envoyAiProvider).busy, isTrue);
    notifier.onProgress({'turnId': 'desktop', 'stage': 'writing'});
    rpc.turn.complete();
    await sending;
    expect(rpc.calls, ['turn']);
    expect(container.read(envoyAiProvider).busy, isTrue);
    notifier.onProgress({'turnId': 'desktop', 'stage': 'done'});
    expect(container.read(envoyAiProvider).busy, isFalse);
  });

  test('formats the reply preview', () {
    expect(
      envoyAiMarkdown('# Plan\n- **One** [link](https://x.y)').toPlainText(),
      'Plan\n• One link',
    );
  });

  Widget app(Widget child, {Locale locale = const Locale('en')}) =>
      ProviderScope(
        child: MaterialApp(
          locale: locale,
          localizationsDelegates: AppLocalizations.localizationsDelegates,
          supportedLocales: AppLocalizations.supportedLocales,
          home: Scaffold(body: SingleChildScrollView(child: child)),
        ),
      );

  testWidgets('shows a readable approval that fits a narrow screen', (
    tester,
  ) async {
    tester.view.physicalSize = const Size(320, 640);
    tester.view.devicePixelRatio = 1;
    addTearDown(tester.view.reset);
    await tester.pumpWidget(
      app(
        const Padding(
          padding: EdgeInsets.fromLTRB(20, 0, 44, 0),
          child: EnvoyAiApprovalCard(
            item: {
              'id': 'a1',
              'actionType': 'tool_call',
              'title': 'Chat send',
              'contactDisplayName': 'Bob',
              'tool': {
                'name': 'chat.send',
                'details': [
                  {'key': 'text', 'value': 'Hallo'},
                ],
              },
            },
          ),
        ),
        locale: const Locale('de'),
      ),
    );
    expect(find.text('Nachricht senden'), findsOneWidget);
    expect(find.textContaining('Bob', findRichText: true), findsOneWidget);
    expect(tester.takeException(), isNull);
  });

  testWidgets('offers save and share for files it cannot preview', (
    tester,
  ) async {
    await tester.pumpWidget(
      ProviderScope(
        child: MaterialApp(
          localizationsDelegates: AppLocalizations.localizationsDelegates,
          supportedLocales: AppLocalizations.supportedLocales,
          home: EnvoyAiFileViewer(
            name: 'a.zip',
            mime: 'application/zip',
            bytes: Uint8List(0),
          ),
        ),
      ),
    );
    expect(find.text('Save'), findsOneWidget);
    expect(find.text('Share'), findsOneWidget);
  });
}
