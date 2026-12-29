import 'dart:async';
import 'dart:developer' as developer;

import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'app.dart';
import 'connection/phone_mesh_runtime.dart';
import 'coding/coding_surface_nav.dart';
import 'knowledge/knowledge_nav.dart';
import 'l10n/app_localizations.dart';
import 'models/chat_thread.dart';
import 'navigation/owner_tabs.dart';
import 'providers/chat_provider.dart';
import 'providers/content_engage_provider.dart';
import 'providers/envoy_ai_provider.dart';
import 'providers/locale_provider.dart';
import 'providers/home_product_sync.dart';
import 'providers/node_provider.dart';
import 'providers/theme_provider.dart';
import 'services/feature_flags.dart';
import 'screens/browser/browser_screen.dart';
import 'screens/chat/chat_detail_screen.dart';
import 'screens/inbox/inbox_screen.dart';
import 'services/locale_preferences.dart';
import 'services/theme_preferences.dart';
import 'services/product/push_notification_service.dart';
import 'utils/localized_labels.dart';
import 'widgets/chat/envoy_ai_approvals.dart';

void main() async {
  WidgetsFlutterBinding.ensureInitialized();
  // Load locale override before the first frame so a saved language
  // (e.g. zh) does not flash system/English briefly.
  final initialLocaleCode = await LocalePreferences.getOverride();
  final initialThemeMode = await ThemePreferences.getMode();
  // Resolve feature flags once, before the first frame: the mobile node must be
  // off (or on) from the very first build, not flip after async hydration, and
  // every reader shares this one value.
  final initialFeatureFlags = await FeatureFlags.load();
  // Phase 50 — initialize push BEFORE runApp so getInitialMessage()
  // (Android cold-start) resolves before _EnvoyGoRootState.initState()
  // drains the pending-tap buffer. initialize() is idempotent + swallows
  // errors for missing google-services.json, so this is safe to call
  // unconditionally. The pushEnabled preference is NOT checked here —
  // that's checked at registerPushToken() time. initialize() just
  // acquires the token + sets up listeners; it doesn't register.
  // ignore: unawaited_futures
  PushNotificationService().initialize();
  runApp(
    ProviderScope(
      overrides: [
        localeOverrideProvider.overrideWith(
          (ref) => LocaleOverrideNotifier.withInitial(initialLocaleCode),
        ),
        themeModeProvider.overrideWith(
          (ref) => ThemeModeNotifier.withInitial(initialThemeMode),
        ),
        featureFlagsProvider.overrideWith(
          (ref) => FeatureFlagsNotifier.withInitial(initialFeatureFlags),
        ),
      ],
      child: const _EnvoyGoRoot(),
    ),
  );
}

/// Root widget that initializes node loading on startup.
class _EnvoyGoRoot extends ConsumerStatefulWidget {
  const _EnvoyGoRoot();

  @override
  ConsumerState<_EnvoyGoRoot> createState() => _EnvoyGoRootState();
}

class _EnvoyGoRootState extends ConsumerState<_EnvoyGoRoot>
    with WidgetsBindingObserver {
  StreamSubscription<Map<String, dynamic>>? _pushTapSub;
  /// Buffered cold-start tap waiting for the active node to load.
  Map<String, dynamic>? _pendingColdStartTap;

  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addObserver(this);
    // Install the product-plane hooks for the home connection (Workstream A5
    // dependency inversion). The connection layer must not import the product
    // layer, so the product layer registers itself here — before
    // loadPairedNodes() can auto-connect and dispatch connection hooks.
    ref.read(homeProductSyncProvider);
    // Load paired nodes on app start.
    Future.microtask(() async {
      try {
        await ref.read(nodeProvider.notifier).loadPairedNodes();
      } catch (e) {
        developer.log('[main] loadPairedNodes threw: $e', name: 'EnvoyGo');
      }
      // Warm the shared libp2p host in the background so opening Social is
      // not stuck on a cold "Starting phone mesh…" for tens of seconds.
      //
      // Only when something actually needs the host: the mobile node (phone
      // mesh) or a paired home node (its circuit dial). With the mobile node
      // flag off and nothing paired we start nothing at all.
      final mobileNodeEnabled = ref.read(mobileNodeEnabledProvider);
      final hasHome = ref.read(nodeProvider).activeNode != null;
      if (mobileNodeEnabled || hasHome) {
        unawaited(() async {
          try {
            await ref.read(nodeProvider.notifier).ensureLibp2pStarted();
          } catch (e) {
            developer.log('[main] ensureLibp2pStarted warm failed: $e',
                name: 'EnvoyGo');
          }
        }());
      } else {
        developer.log(
          '[main] mobile node disabled + no home paired — libp2p host not started',
          name: 'EnvoyGo',
        );
      }
      // Kick phone mesh runtime (persona + handlers) without waiting on UI —
      // it is a no-op while the feature flag is off.
      ref.read(phoneMeshRuntimeProvider);
      // Phase 50 — after nodes load, retry any buffered cold-start tap
      // that couldn't route because activeNode was null.
      if (_pendingColdStartTap != null) {
        final tap = _pendingColdStartTap;
        _pendingColdStartTap = null;
        _routeNotificationTap(tap!);
      }
    });
    // Phase 50 — subscribe to push-notification taps for deep-link navigation.
    _subscribeToPushTaps();
  }

  void _subscribeToPushTaps() {
    final push = PushNotificationService();
    _pushTapSub = push.onNotificationTap.listen((raw) {
      _routeNotificationTap(raw);
    });
    // Replay any cold-start tap that arrived before the subscriber attached
    // (Android: getInitialMessage buffered during _initAndroidFcm).
    // Because initialize() now runs in main() before runApp, the buffer
    // is populated by the time initState runs.
    final pending = push.consumePendingInitialTap();
    if (pending != null) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        _routeNotificationTap(pending);
      });
    }
  }

  /// Map a push-notification payload to the target screen and navigate.
  void _routeNotificationTap(Map<String, dynamic> raw) {
    final nav = EnvoyGoApp.navigatorKey.currentState;
    if (nav == null) return; // navigator not ready yet
    final l10n = AppLocalizations.of(nav.context);
    final hint = PushNotificationService().handleNotificationTap(raw);
    if (hint == null) return;

    final isOwner = ref.read(nodeProvider).isOwnerProfile;
    final type = hint['type'];
    switch (type) {
      case 'feed_notify':
        // Feed / vault is owner-only (Phase 51E).
        if (!isOwner) {
          ref.read(chatProvider.notifier).selectTab(OwnerTabs.social);
          break;
        }
        final url = hint['url'] as String?;
        if (url != null && url.isNotEmpty) {
          // Land on Social → Explore underneath, then open the URL
          // (same full-browser push pattern as Inbox rows).
          ref.read(chatProvider.notifier).selectTab(OwnerTabs.social);
          ref.read(contentSurfaceRequestProvider.notifier).state =
              SocialSurfaces.explore;
          ref.read(contentSurfaceProvider.notifier).state =
              SocialSurfaces.explore;
          nav.push(MaterialPageRoute(
            builder: (_) => BrowserScreen(initialUrl: url),
          ));
        }
        break;
      case 'approval':
        if (ref.read(nodeProvider).activeNode == null) {
          _pendingColdStartTap = raw;
          return;
        }
        if (!isOwner) {
          ref.read(chatProvider.notifier).selectTab(OwnerTabs.social);
          break;
        }
        nav.push(MaterialPageRoute(
          builder: (_) => const EnvoyAiApprovalsScreen(),
        ));
        break;
      case 'bond_request':
        // Inbox is owner-only; open as a pushed screen from Social.
        if (!isOwner) {
          ref.read(chatProvider.notifier).selectTab(OwnerTabs.social);
          break;
        }
        ref.read(chatProvider.notifier).selectTab(OwnerTabs.social);
        nav.push(MaterialPageRoute(
          builder: (_) => Scaffold(
            appBar: AppBar(title: Text(l10n.navInbox)),
            body: const InboxScreen(),
          ),
        ));
        break;
      case 'pi_proposal':
        // Coding is a full-screen surface (Me → Coding), not a bottom tab.
        final mayUseCoding = ref.read(nodeProvider).mayUseCoding;
        if (!isOwner && !mayUseCoding) {
          ref.read(chatProvider.notifier).selectTab(OwnerTabs.chats);
          break;
        }
        unawaited(openCodingHome(nav.context));
        break;
      default:
        // Chat thread (direct, room, or Ext Agent).
        final threadType = hint['threadType'] as String?;
        final senderOwnerId = hint['senderOwnerId'] as String?;
        final roomId = hint['roomId'] as String?;
        final senderName = hint['senderName'] as String?;
        final agentType = hint['agentType'] as String?;
        final nodeId = ref.read(nodeProvider).activeNode?.id;
        if (nodeId == null) {
          _pendingColdStartTap = raw;
          return;
        }
        ref.read(chatProvider.notifier).selectTab(OwnerTabs.social);
        if (threadType == 'external' || agentType == 'external') {
          nav.push(MaterialPageRoute(
            builder: (_) => ChatDetailScreen(
              threadId: '$nodeId:external',
              displayName: localizeThreadTitle(
                l10n,
                displayName: senderName ?? ThreadTitleSentinels.extAgent,
                type: ChatThreadType.externalAgent,
              ),
              agentType: 'external',
            ),
          ));
          break;
        }
        if (threadType == 'bot' ||
            (senderOwnerId != null && senderOwnerId.startsWith('bot:'))) {
          final botKey = (senderOwnerId != null && senderOwnerId.startsWith('bot:'))
              ? senderOwnerId
              : null;
          if (botKey == null || botKey.length <= 4) return;
          nav.push(MaterialPageRoute(
            builder: (_) => ChatDetailScreen(
              threadId: '$nodeId:$botKey',
              displayName: senderName ?? botKey.substring(4),
              agentType: botKey,
            ),
          ));
          break;
        }
        if (threadType == 'envoyai' || agentType == 'envoyai') {
          final key = hint['threadKey'] as String?;
          final route = MaterialPageRoute<void>(
            builder: (_) => ChatDetailScreen(
              threadId: '$nodeId:envoyai',
              displayName: 'EnvoyAI',
              agentType: 'envoyai',
            ),
          );
          if (key != null && key.startsWith('__envoy_ai__')) {
            unawaited(ref
                .read(chatProvider.notifier)
                .selectEnvoyAiConversation(envoyAiConversationOf(key), load: false)
                .catchError((_) {})
                .then((_) => nav.push(route)));
          } else {
            nav.push(route);
          }
          break;
        }
        if (threadType == 'family') {
          final threadKey = hint['threadKey'] as String?;
          if (threadKey == null || !threadKey.startsWith('family:')) return;
          final myProfileId =
              ref.read(nodeProvider).effectiveFamilyProfileId;
          // Only open threads that include this device's profile. Never fall
          // back to senderOwnerId alone — that can open Dad↔Owner under Mom.
          final peerId = ChatNotifier.familyPeerIdFromThreadKey(
            threadKey,
            myProfileId,
          );
          if (peerId == null) return;
          String peerName = senderName ?? peerId;
          if (peerId != senderOwnerId) {
            for (final p in ref.read(nodeProvider).familyProfiles) {
              if (p['id']?.toString() == peerId) {
                peerName = p['name']?.toString() ?? peerName;
                break;
              }
            }
          }
          nav.push(MaterialPageRoute(
            builder: (_) => ChatDetailScreen(
              threadId: '$nodeId:$threadKey',
              displayName: localizeThreadTitle(
                l10n,
                displayName: peerName,
                type: ChatThreadType.family,
              ),
              contactOwnerId: peerId,
            ),
          ));
          break;
        }
        if (threadType == 'room' || roomId != null) {
          var bareRoomId = roomId ?? '';
          if (bareRoomId.startsWith('room:')) {
            bareRoomId = bareRoomId.substring('room:'.length);
          }
          if (bareRoomId.isEmpty) return;
          final isFamilyRoom = hint['roomKind'] == 'family';
          final threadId = '$nodeId:room:$bareRoomId';
          if (isFamilyRoom) {
            ref.read(chatProvider.notifier).onRoomUpdated({
              'roomId': bareRoomId,
              'title': senderName ?? ThreadTitleSentinels.familyGroup,
              'kind': 'family',
            });
          }
          nav.push(MaterialPageRoute(
            builder: (_) => ChatDetailScreen(
              threadId: threadId,
              displayName: localizeThreadTitle(
                l10n,
                displayName: senderName ??
                    (isFamilyRoom
                        ? ThreadTitleSentinels.familyGroup
                        : ThreadTitleSentinels.group),
                type: isFamilyRoom
                    ? ChatThreadType.familyGroup
                    : ChatThreadType.group,
              ),
              chatRoomId: bareRoomId,
              isFamilyRoom: isFamilyRoom,
            ),
          ));
          break;
        }
        if (senderOwnerId == null) return;
        // Mesh DMs are owner-only.
        if (!isOwner) {
          ref.read(chatProvider.notifier).selectTab(OwnerTabs.social);
          break;
        }
        nav.push(MaterialPageRoute(
          builder: (_) => ChatDetailScreen(
            threadId: '$nodeId:$senderOwnerId',
            displayName: senderName ?? senderOwnerId,
            contactOwnerId: senderOwnerId,
          ),
        ));
        break;
    }
  }

  @override
  void dispose() {
    _pushTapSub?.cancel();
    WidgetsBinding.instance.removeObserver(this);
    super.dispose();
  }

  @override
  void didChangeAppLifecycleState(AppLifecycleState state) {
    final notifier = ref.read(nodeProvider.notifier);
    final mesh = ref.read(phoneMeshRuntimeProvider.notifier);
    switch (state) {
      case AppLifecycleState.resumed:
        // Re-dial after background pause. kickReconnect short-circuits
        // when already connected; safe for notification-shade peeks.
        notifier.kickReconnect();
        mesh.setForeground(true);
      case AppLifecycleState.paused:
      case AppLifecycleState.hidden:
      case AppLifecycleState.detached:
        // Drop the thin-client WS while backgrounded. Android often keeps
        // the isolate + socket alive after "closing" the app; that makes
        // the home node treat the profile as online and skip FCM push.
        // iOS usually suspends sooner; disconnecting both platforms is
        // safe and matches the push skip-if-online contract.
        unawaited(notifier.pauseForBackground());
        // S6: stop phone WAN checkin/provide while backgrounded.
        mesh.setForeground(false);
      case AppLifecycleState.inactive:
        // Notification shade / app switcher transition — keep the socket.
        break;
    }
  }

  @override
  Widget build(BuildContext context) {
    return EnvoyGoApp();
  }
}
