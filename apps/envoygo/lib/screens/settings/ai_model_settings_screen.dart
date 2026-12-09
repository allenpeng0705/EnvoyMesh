import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../l10n/app_localizations.dart';
import '../../ai/model_provider_presets.dart';
import '../../providers/contact_provider.dart' show nodeServiceProvider;
import '../../services/product/node_service_client.dart';
import 'envoy_local_settings_screen.dart';

/// AI Model settings — cloud provider presets (EnvoyGo).
///
/// Local-only modes (ollama / litellm) are shown read-only here; edit those
/// on the home-node Social UI. Envoy Local (llama) is controlled via
/// [EnvoyLocalSettingsScreen]. Strata is managed on desktop Settings → AI
/// (Phase 71 — no full EnvoyGo Strata card yet); when selected we show a
/// status banner and clear the cloud form. Cloud saves merge into
/// `modelProviders` (server shallow-replaces the whole block).
class AiModelSettingsScreen extends ConsumerStatefulWidget {
  const AiModelSettingsScreen({super.key});

  @override
  ConsumerState<AiModelSettingsScreen> createState() =>
      _AiModelSettingsScreenState();
}

class _AiModelSettingsScreenState
    extends ConsumerState<AiModelSettingsScreen> {
  final _formKey = GlobalKey<FormState>();
  late TextEditingController _endpointCtl;
  late TextEditingController _modelNameCtl;
  late TextEditingController _apiKeyCtl;
  String _presetId = 'mock';
  /// Full modelProviders map from home — merged on save so we do not wipe
  /// fields like requireApprovalForCloud / mockResponseText.
  Map<String, dynamic> _existingMp = const {};
  bool _localOnly = false;
  String _localModeLabel = '';
  bool _envoyLocalInUse = false;
  /// Phase 71 — Strata selected on home (manage on desktop; no EnvoyGo card yet).
  bool _strataInUse = false;
  bool _obscureApiKey = true;
  bool _saving = false;
  bool _testing = false;
  bool _loaded = false;
  ProviderSubscription<NodeServiceClient?>? _clientSub;
  void Function()? _configUnsub;

  ModelProviderPreset get _preset =>
      getModelProviderPreset(_presetId) ?? getModelProviderPreset('mock')!;

  static bool _isLocalMode(String mode) =>
      mode == 'ollama' || mode == 'litellm';

  /// llama.cpp Envoy Local (:18790) — managed via [EnvoyLocalSettingsScreen].
  static bool _isEnvoyLocalProvider(Map<String, dynamic> mp) {
    final presetId = (mp['presetId'] as String?) ?? '';
    if (presetId == 'envoy-local') return true;
    final endpoint = (mp['endpoint'] as String?) ?? '';
    return endpoint.contains(':18790');
  }

  /// Strata big-local (:18792) — managed on home Social UI (Phase 71).
  static bool _isEnvoyLocalStrataProvider(Map<String, dynamic> mp) {
    final presetId = (mp['presetId'] as String?) ?? '';
    if (presetId == 'envoy-local-strata') return true;
    final endpoint = (mp['endpoint'] as String?) ?? '';
    return endpoint.contains(':18792');
  }

  /// Either home-local engine owns `modelProviders` — keep cloud form clear.
  static bool _isHomeLocalProvider(Map<String, dynamic> mp) =>
      _isEnvoyLocalProvider(mp) || _isEnvoyLocalStrataProvider(mp);

  @override
  void initState() {
    super.initState();
    _endpointCtl = TextEditingController();
    _modelNameCtl = TextEditingController();
    _apiKeyCtl = TextEditingController();
    _clientSub = ref.listenManual<NodeServiceClient?>(
      nodeServiceProvider,
      (prev, next) {
        _configUnsub?.call();
        _configUnsub = null;
        if (next != null) {
          _configUnsub = next.on('home:config-updated', (_) {
            if (mounted) _loadCurrent();
          });
        }
      },
      fireImmediately: true,
    );
    _loadCurrent();
  }

  Future<void> _loadCurrent() async {
    final client = ref.read(nodeServiceProvider);
    if (client == null) {
      if (mounted) setState(() => _loaded = true);
      return;
    }
    try {
      final cfg = await client.getNodeConfig();
      Map<String, dynamic> localStatus = const {};
      try {
        localStatus = await client.getEnvoyLocalStatus();
      } catch (_) {
        // Status optional — cloud form still loads without it.
      }
      final mp = (cfg['modelProviders'] as Map?)?.cast<String, dynamic>() ??
          <String, dynamic>{};
      final mode = (mp['mode'] as String?) ?? 'mock';
      final endpoint = (mp['endpoint'] as String?) ?? '';
      final modelName = (mp['modelName'] as String?) ?? '';
      final strataInUse = _isEnvoyLocalStrataProvider(mp);
      final envoyLocalInUse = !strataInUse &&
          ((localStatus['enabled'] == true && localStatus['running'] == true) ||
              _isEnvoyLocalProvider(mp));
      final localOnly = _isLocalMode(mode);
      // When Envoy Local or Strata owns modelProviders, treat cloud form as
      // unset so users edit standby cloud settings (same as Social UI).
      final cloudMp = _isHomeLocalProvider(mp) ? <String, dynamic>{} : mp;
      final cloudMode = (cloudMp['mode'] as String?) ?? 'mock';
      final cloudEndpoint = (cloudMp['endpoint'] as String?) ?? '';
      final cloudModel = (cloudMp['modelName'] as String?) ?? '';
      final cloudPresetId = (cloudMp['presetId'] as String?) ?? '';
      final inferred = localOnly
          ? null
          : inferModelProviderPreset(
              mode: cloudMode,
              endpoint: cloudEndpoint,
              presetId: cloudPresetId.isNotEmpty ? cloudPresetId : null,
            );
      if (!mounted) return;
      setState(() {
        _existingMp = Map<String, dynamic>.from(mp);
        _localOnly = localOnly;
        _localModeLabel = mode;
        _envoyLocalInUse = envoyLocalInUse;
        _strataInUse = strataInUse;
        if (localOnly) {
          _presetId = 'mock';
          _endpointCtl.text = endpoint;
          _modelNameCtl.text = modelName;
          // Never echo the API key into the field.
          _apiKeyCtl.clear();
        } else {
          _presetId = inferred?.id ?? 'mock';
          final preset = inferred;
          _endpointCtl.text = cloudEndpoint.isNotEmpty
              ? cloudEndpoint
              : (preset?.defaultEndpoint ?? '');
          _modelNameCtl.text = cloudModel;
          _apiKeyCtl.clear();
        }
        _loaded = true;
      });
    } catch (_) {
      if (mounted) setState(() => _loaded = true);
    }
  }

  void _onPresetChanged(String? id) {
    if (id == null || _localOnly) return;
    final preset = getModelProviderPreset(id);
    if (preset == null) return;
    setState(() {
      _presetId = id;
      if (preset.defaultEndpoint != null) {
        _endpointCtl.text = preset.defaultEndpoint!;
      } else if (!preset.endpointEditable) {
        _endpointCtl.clear();
      }
      if (preset.models.isNotEmpty &&
          (_modelNameCtl.text.trim().isEmpty ||
              !preset.models.contains(_modelNameCtl.text.trim()))) {
        _modelNameCtl.text = preset.models.first;
      }
    });
  }

  @override
  void dispose() {
    _configUnsub?.call();
    _configUnsub = null;
    _clientSub?.close();
    _clientSub = null;
    _endpointCtl.dispose();
    _modelNameCtl.dispose();
    _apiKeyCtl.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (_localOnly) return;
    if (!(_formKey.currentState?.validate() ?? false)) return;
    final client = ref.read(nodeServiceProvider);
    if (client == null) return;
    final preset = _preset;
    final showEndpoint = preset.endpointEditable;
    final showModel = preset.mode != 'disabled' && preset.mode != 'mock';
    setState(() => _saving = true);
    try {
      // Merge like Social UI — server shallow-replaces modelProviders.
      final next = <String, dynamic>{
        ..._existingMp,
        'presetId': preset.id,
        'mode': preset.mode,
      };
      if (preset.mode == 'mock' || preset.mode == 'disabled') {
        next.remove('endpoint');
        next.remove('modelName');
        next.remove('apiKey');
      } else {
        if (showEndpoint) {
          final ep = _endpointCtl.text.trim();
          if (ep.isNotEmpty) {
            next['endpoint'] = ep;
          } else {
            next.remove('endpoint');
          }
        }
        if (showModel) {
          final model = _modelNameCtl.text.trim();
          if (model.isNotEmpty) {
            next['modelName'] = model;
          } else {
            next.remove('modelName');
          }
          // Keep existing key if the field is left blank (do not wipe).
          if (_apiKeyCtl.text.isNotEmpty) {
            next['apiKey'] = _apiKeyCtl.text;
          }
        }
      }
      await client.updateModelProviders(next);
      if (!mounted) return;
      setState(() => _existingMp = next);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(AppLocalizations.of(context).settingsAiModelSaved)),
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(AppLocalizations.of(context).settingsSaveFailed('$e'))),
      );
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  Future<void> _testChatModel() async {
    final client = ref.read(nodeServiceProvider);
    if (client == null) return;
    final l10n = AppLocalizations.of(context);
    setState(() => _testing = true);
    try {
      final result = await client.testChatModel();
      if (!mounted) return;
      final ok = result['ok'] == true;
      final msg = ok
          ? l10n.settingsAiModelTestChatOk(
              result['modelName']?.toString() ?? 'unknown',
              (result['latencyMs'] as num?)?.toInt() ?? 0,
            )
          : l10n.settingsAiModelTestChatFail(
              result['error']?.toString() ?? 'unknown',
            );
      ScaffoldMessenger.of(context).showSnackBar(SnackBar(content: Text(msg)));
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(l10n.settingsAiModelTestChatFail('$e'))),
      );
    } finally {
      if (mounted) setState(() => _testing = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final preset = _preset;
    final showEndpoint = !_localOnly && preset.endpointEditable;
    final showModel =
        !_localOnly && preset.mode != 'disabled' && preset.mode != 'mock';
    final showApiKey = showModel;

    return Scaffold(
      appBar: AppBar(title: Text(l10n.meAiModel)),
      body: !_loaded
          ? const Center(child: CircularProgressIndicator())
          : Form(
              key: _formKey,
              child: ListView(
                padding: const EdgeInsets.all(16),
                children: [
                  Text(
                    l10n.settingsAiModelIntro,
                    style: Theme.of(context).textTheme.bodySmall,
                  ),
                  if (_strataInUse) ...[
                    const SizedBox(height: 16),
                    Card(
                      color: Theme.of(context).colorScheme.primaryContainer,
                      child: ListTile(
                        leading: const Icon(Icons.memory),
                        title: Text(l10n.settingsAiModelStrataInUse),
                        subtitle: Text(l10n.settingsAiModelStrataStandby),
                      ),
                    ),
                  ] else if (_envoyLocalInUse) ...[
                    const SizedBox(height: 16),
                    Card(
                      color: Theme.of(context).colorScheme.primaryContainer,
                      child: ListTile(
                        leading: const Icon(Icons.memory),
                        title: Text(l10n.settingsEnvoyLocalInUse),
                        subtitle: Text(l10n.settingsAiModelEnvoyLocalStandby),
                        trailing: const Icon(Icons.chevron_right),
                        onTap: () => Navigator.of(context).push(
                          MaterialPageRoute(
                            builder: (_) => const EnvoyLocalSettingsScreen(),
                          ),
                        ),
                      ),
                    ),
                  ],
                  if (_localOnly) ...[
                    const SizedBox(height: 16),
                    Card(
                      color: Theme.of(context).colorScheme.secondaryContainer,
                      child: ListTile(
                        leading: const Icon(Icons.computer),
                        title: Text(l10n.settingsHomeUses(_localModeLabel)),
                        subtitle: Text(
                          '${l10n.settingsEndpoint} ${_endpointCtl.text.isEmpty ? l10n.settingsDefault : _endpointCtl.text}\n'
                          '${l10n.settingsModelLabel} ${_modelNameCtl.text.isEmpty ? l10n.settingsDefault : _modelNameCtl.text}\n'
                          '${l10n.settingsEditOnSocial}',
                        ),
                        isThreeLine: true,
                      ),
                    ),
                  ] else ...[
                    const SizedBox(height: 16),
                    DropdownButtonFormField<String>(
                      value: _presetId,
                      decoration: InputDecoration(
                        labelText: l10n.settingsProvider,
                        border: const OutlineInputBorder(),
                      ),
                      items: cloudModelProviderPresets
                          .map(
                            (p) => DropdownMenuItem<String>(
                              value: p.id,
                              child: Text(p.label),
                            ),
                          )
                          .toList(),
                      onChanged: _onPresetChanged,
                    ),
                    if (showEndpoint) ...[
                      const SizedBox(height: 16),
                      TextFormField(
                        controller: _endpointCtl,
                        decoration: InputDecoration(
                          labelText: l10n.settingsEndpointUrl,
                          hintText: preset.endpointPlaceholder,
                          border: const OutlineInputBorder(),
                        ),
                        keyboardType: TextInputType.url,
                      ),
                    ],
                    if (showModel) ...[
                      const SizedBox(height: 16),
                      if (preset.models.isNotEmpty)
                        DropdownButtonFormField<String>(
                          value:
                              preset.models.contains(_modelNameCtl.text.trim())
                                  ? _modelNameCtl.text.trim()
                                  : null,
                          decoration: InputDecoration(
                            labelText: l10n.settingsModel,
                            border: const OutlineInputBorder(),
                          ),
                          items: [
                            ...preset.models.map(
                              (m) =>
                                  DropdownMenuItem(value: m, child: Text(m)),
                            ),
                          ],
                          onChanged: (v) {
                            if (v != null) {
                              setState(() => _modelNameCtl.text = v);
                            }
                          },
                        ),
                      if (preset.models.isEmpty ||
                          !preset.models
                              .contains(_modelNameCtl.text.trim())) ...[
                        SizedBox(height: preset.models.isEmpty ? 0 : 12),
                        TextFormField(
                          controller: _modelNameCtl,
                          decoration: InputDecoration(
                            labelText: preset.models.isEmpty
                                ? l10n.settingsPiModelName
                                : l10n.settingsCustomModel,
                            hintText: preset.models.isNotEmpty
                                ? preset.models.first
                                : l10n.settingsModelIdHint,
                            border: const OutlineInputBorder(),
                          ),
                        ),
                      ],
                    ],
                    if (showApiKey) ...[
                      const SizedBox(height: 16),
                      TextFormField(
                        controller: _apiKeyCtl,
                        obscureText: _obscureApiKey,
                        decoration: InputDecoration(
                          labelText: l10n.settingsApiKey,
                          helperText: _apiKeyCtl.text.isEmpty &&
                                  (_existingMp['apiKey'] as String?)
                                          ?.isNotEmpty ==
                                      true
                              ? l10n.settingsApiKeySaved
                              : null,
                          border: const OutlineInputBorder(),
                          suffixIcon: IconButton(
                            icon: Icon(
                              _obscureApiKey
                                  ? Icons.visibility
                                  : Icons.visibility_off,
                            ),
                            onPressed: () => setState(
                              () => _obscureApiKey = !_obscureApiKey,
                            ),
                          ),
                        ),
                      ),
                    ],
                    const SizedBox(height: 24),
                    FilledButton.icon(
                      onPressed: _saving ? null : _save,
                      icon: _saving
                          ? const SizedBox(
                              width: 16,
                              height: 16,
                              child: CircularProgressIndicator(strokeWidth: 2),
                            )
                          : const Icon(Icons.save),
                      label: Text(l10n.commonSave),
                    ),
                    const SizedBox(height: 12),
                    OutlinedButton(
                      onPressed: (_saving || _testing) ? null : _testChatModel,
                      child: Text(
                        _testing
                            ? l10n.settingsAiModelTestChatBusy
                            : l10n.settingsAiModelTestChat,
                      ),
                    ),
                  ],
                ],
              ),
            ),
    );
  }
}
