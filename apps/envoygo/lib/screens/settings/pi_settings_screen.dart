import 'package:flutter/material.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import '../../l10n/app_localizations.dart';
import '../../ai/pi_native_providers.dart';
import '../../providers/contact_provider.dart' show nodeServiceProvider;
import '../../services/product/node_service_client.dart';

/// Coding agents settings — Pi (Terminal / Ext Agent) + Envoy Harness
/// (coding chat + Terminal). Mirrors Social Settings AI tab.
///
/// `piSettings` is shallow-replaced on the home node — always merge with the
/// current object before save (same as SettingsAITab).
class PiSettingsScreen extends ConsumerStatefulWidget {
  const PiSettingsScreen({super.key});

  @override
  ConsumerState<PiSettingsScreen> createState() => _PiSettingsScreenState();
}

class _PiSettingsScreenState extends ConsumerState<PiSettingsScreen> {
  bool _loading = true;
  bool _saving = false;
  bool _restarting = false;
  String? _error;
  bool _piEnabled = true;
  String _ehAutoRun = 'safe-only';
  String _provider = 'minimax-cn';
  late TextEditingController _modelCtl;
  late TextEditingController _endpointCtl;
  late TextEditingController _apiKeyCtl;
  bool _obscureApiKey = true;
  Map<String, dynamic>? _status;
  Map<String, dynamic>? _ehStatus;
  Map<String, dynamic> _existingPiSettings = const {};
  bool _hasSavedApiKey = false;
  ProviderSubscription<NodeServiceClient?>? _clientSub;
  void Function()? _configUnsub;

  PiNativeProvider? get _providerInfo => getPiNativeProvider(_provider);

  List<DropdownMenuItem<String>> get _providerItems {
    final items = piNativeProviders
        .map(
          (p) => DropdownMenuItem(value: p.id, child: Text(p.label)),
        )
        .toList();
    // Unknown provider from desktop (e.g. groq) — keep selectable so the
    // dropdown does not assert.
    if (getPiNativeProvider(_provider) == null && _provider.isNotEmpty) {
      items.insert(
        0,
        DropdownMenuItem(value: _provider, child: Text(AppLocalizations.of(context).settingsPiProviderCustom(_provider))),
      );
    }
    return items;
  }

  @override
  void initState() {
    super.initState();
    _modelCtl = TextEditingController();
    _endpointCtl = TextEditingController();
    _apiKeyCtl = TextEditingController();
    _clientSub = ref.listenManual<NodeServiceClient?>(
      nodeServiceProvider,
      (prev, next) {
        _configUnsub?.call();
        _configUnsub = null;
        if (next != null) {
          _configUnsub = next.on('home:config-updated', (_) {
            if (mounted) _load();
          });
        }
      },
      fireImmediately: true,
    );
    _load();
  }

  Future<void> _load() async {
    final client = ref.read(nodeServiceProvider);
    if (client == null) {
      setState(() {
        _loading = false;
        _error = AppLocalizations.of(context).settingsNotConnectedNode;
      });
      return;
    }
    setState(() {
      _loading = true;
      _error = null;
    });
    try {
      final results = await Future.wait([
        client.getNodeConfig(),
        client.getPiStatus(),
        client.getEnvoyHarnessStatus().catchError((_) => <String, dynamic>{}),
      ]);
      final cfg = results[0];
      final status = results[1];
      final ehStatus = results[2];
      final settings =
          (cfg['piSettings'] as Map?)?.cast<String, dynamic>() ??
              <String, dynamic>{};
      final override =
          (settings['modelOverride'] as Map?)?.cast<String, dynamic>() ??
              <String, dynamic>{};
      final rawProvider =
          (override['provider'] as String?)?.trim().isNotEmpty == true
              ? override['provider'] as String
              : piProviderFromEnvoyMode(
                  override['mode'] as String?,
                  override['endpoint'] as String?,
                );
      if (!mounted) return;
      setState(() {
        _piEnabled = cfg['piEnabled'] != false;
        _existingPiSettings = Map<String, dynamic>.from(settings);
        final ehPolicy = ehStatus['autoRunPolicy']?.toString() ??
            cfg['envoyHarnessAutoRunPolicy']?.toString() ??
            'safe-only';
        _ehAutoRun = const {
          'always-confirm',
          'safe-only',
          'off',
          'never',
        }.contains(ehPolicy)
            ? ehPolicy
            : 'safe-only';
        _provider = rawProvider;
        _modelCtl.text = (override['model'] as String?) ?? '';
        _endpointCtl.text = (override['endpoint'] as String?) ?? '';
        _apiKeyCtl.clear();
        _hasSavedApiKey =
            (override['apiKey'] as String?)?.trim().isNotEmpty == true;
        _status = status;
        _ehStatus = ehStatus.isEmpty ? null : ehStatus;
        _loading = false;
      });
    } catch (e) {
      if (!mounted) return;
      setState(() {
        _loading = false;
        _error = e.toString();
      });
    }
  }

  Future<void> _toggleEnabled(bool enabled) async {
    final client = ref.read(nodeServiceProvider);
    if (client == null) return;
    setState(() {
      _piEnabled = enabled;
      _restarting = true;
    });
    try {
      await client.updatePiConfig(piEnabled: enabled);
      final s = await client.restartPi();
      if (mounted) setState(() => _status = s);
    } catch (e) {
      if (mounted) {
        setState(() => _piEnabled = !enabled);
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(AppLocalizations.of(context).settingsPiFailed('$e'))),
        );
      }
    } finally {
      if (mounted) setState(() => _restarting = false);
    }
  }

  Future<void> _saveModel() async {
    final client = ref.read(nodeServiceProvider);
    if (client == null) return;
    final model = _modelCtl.text.trim();
    if (model.isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(AppLocalizations.of(context).settingsPiModelRequired)),
      );
      return;
    }
    setState(() => _saving = true);
    try {
      final override = <String, dynamic>{
        'provider': _provider,
        'model': model,
        if (_endpointCtl.text.trim().isNotEmpty)
          'endpoint': _endpointCtl.text.trim(),
      };
      if (_apiKeyCtl.text.isNotEmpty) {
        override['apiKey'] = _apiKeyCtl.text;
      } else if (_hasSavedApiKey) {
        // Preserve existing key when the field is left blank.
        final prev = (_existingPiSettings['modelOverride'] as Map?)
            ?.cast<String, dynamic>();
        final prevKey = prev?['apiKey'] as String?;
        if (prevKey != null && prevKey.isNotEmpty) {
          override['apiKey'] = prevKey;
        }
      }
      final nextSettings = <String, dynamic>{
        ..._existingPiSettings,
        'modelOverride': override,
      };
      await client.updatePiConfig(piSettings: nextSettings);
      final s = await client.restartPi();
      if (!mounted) return;
      setState(() {
        _status = s;
        _existingPiSettings = nextSettings;
        _hasSavedApiKey = override['apiKey'] != null;
        _apiKeyCtl.clear();
      });
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(AppLocalizations.of(context).settingsPiModelSaved)),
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

  Future<void> _clearOverride() async {
    final client = ref.read(nodeServiceProvider);
    if (client == null) return;
    setState(() => _saving = true);
    try {
      final nextSettings = Map<String, dynamic>.from(_existingPiSettings)
        ..remove('modelOverride');
      await client.updatePiConfig(piSettings: nextSettings);
      final s = await client.restartPi();
      if (!mounted) return;
      setState(() {
        _status = s;
        _existingPiSettings = nextSettings;
        _modelCtl.clear();
        _endpointCtl.clear();
        _apiKeyCtl.clear();
        _hasSavedApiKey = false;
        _provider = 'minimax-cn';
      });
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(AppLocalizations.of(context).settingsPiInherits)),
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(AppLocalizations.of(context).settingsPiClearFailed('$e'))),
      );
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  void dispose() {
    _configUnsub?.call();
    _clientSub?.close();
    _modelCtl.dispose();
    _endpointCtl.dispose();
    _apiKeyCtl.dispose();
    super.dispose();
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final info = _providerInfo;
    final state = _status?['state']?.toString() ?? 'unknown';
    final modelSpec = _status?['modelSpec']?.toString();

    return Scaffold(
      appBar: AppBar(
        title: Text(l10n.mePiAgent),
        actions: [
          IconButton(
            icon: const Icon(Icons.refresh),
            tooltip: l10n.commonRefresh,
            onPressed: _loading ? null : _load,
          ),
        ],
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _error != null
              ? Center(
                  child: Padding(
                    padding: const EdgeInsets.all(24),
                    child: Column(
                      mainAxisSize: MainAxisSize.min,
                      children: [
                        Text(_error!, textAlign: TextAlign.center),
                        const SizedBox(height: 12),
                        FilledButton(
                          onPressed: _load,
                          child: Text(l10n.commonRetry),
                        ),
                      ],
                    ),
                  ),
                )
              : ListView(
                  padding: const EdgeInsets.all(16),
                  children: [
                    Text(
                      l10n.settingsEhSectionTitle,
                      style: Theme.of(context).textTheme.titleMedium,
                    ),
                    Text(
                      l10n.settingsEhSectionHint,
                      style: Theme.of(context).textTheme.bodySmall,
                    ),
                    const SizedBox(height: 8),
                    DropdownButtonFormField<String>(
                      value: _ehAutoRun,
                      decoration: InputDecoration(
                        labelText: l10n.settingsEhAutoRunPolicy,
                        border: const OutlineInputBorder(),
                      ),
                      items: [
                        DropdownMenuItem(
                          value: 'always-confirm',
                          child: Text(l10n.settingsEhAutoRunAlways),
                        ),
                        DropdownMenuItem(
                          value: 'safe-only',
                          child: Text(l10n.settingsEhAutoRunSafe),
                        ),
                        DropdownMenuItem(
                          value: 'off',
                          child: Text(l10n.settingsEhAutoRunOff),
                        ),
                        DropdownMenuItem(
                          value: 'never',
                          child: Text(l10n.settingsEhAutoRunNever),
                        ),
                      ],
                      onChanged: _saving
                          ? null
                          : (v) {
                              if (v == null || v == _ehAutoRun) return;
                              _changeEhAutoRun(v);
                            },
                    ),
                    if (_ehStatus != null &&
                        (_ehStatus!['cwd']?.toString().isNotEmpty ?? false)) ...[
                      const SizedBox(height: 12),
                      Text(
                        _ehStatus!['cwd'].toString(),
                        style: Theme.of(context).textTheme.bodySmall,
                      ),
                    ],
                    const SizedBox(height: 24),
                    Text(
                      l10n.settingsPiSectionTitle,
                      style: Theme.of(context).textTheme.titleMedium,
                    ),
                    Text(
                      l10n.settingsPiLocalOnly,
                      style: Theme.of(context).textTheme.bodySmall,
                    ),
                    const SizedBox(height: 8),
                    Card(
                      child: ListTile(
                        leading: Icon(
                          state == 'ready'
                              ? Icons.check_circle
                              : Icons.circle_outlined,
                          color: state == 'ready' ? Colors.green : Colors.grey,
                        ),
                        title: Text(l10n.settingsPiState(state)),
                        subtitle: Text(
                          state == 'not-installed'
                              ? l10n.piNotInstalledHint
                              : (modelSpec != null && modelSpec.isNotEmpty
                                  ? modelSpec
                                  : l10n.settingsPiSectionHint),
                        ),
                      ),
                    ),
                    if (state == 'not-installed') ...[
                      const SizedBox(height: 12),
                      Text(
                        l10n.piNotInstalledHint,
                        style: Theme.of(context).textTheme.bodySmall,
                      ),
                    ] else ...[
                    const SizedBox(height: 16),
                    Text(
                      l10n.settingsPiSectionHint,
                      style: Theme.of(context).textTheme.bodySmall,
                    ),
                    SwitchListTile(
                      title: Text(l10n.settingsPiEnabled),
                      subtitle: Text(l10n.settingsPiLocalOnly),
                      value: _piEnabled,
                      onChanged: _restarting ? null : _toggleEnabled,
                    ),
                    const SizedBox(height: 8),
                    Text(
                      l10n.settingsPiOverrideHint,
                      style: Theme.of(context).textTheme.bodySmall,
                    ),
                    const SizedBox(height: 12),
                    DropdownButtonFormField<String>(
                      value: _provider,
                      decoration: InputDecoration(
                        labelText: l10n.settingsProvider,
                        border: const OutlineInputBorder(),
                      ),
                      items: _providerItems,
                      onChanged: !_piEnabled
                          ? null
                          : (v) {
                              if (v == null) return;
                              setState(() {
                                _provider = v;
                                final models = getPiNativeProvider(v)?.models;
                                if (models != null &&
                                    models.isNotEmpty &&
                                    (_modelCtl.text.trim().isEmpty ||
                                        !models
                                            .contains(_modelCtl.text.trim()))) {
                                  _modelCtl.text = models.first;
                                }
                              });
                            },
                    ),
                    const SizedBox(height: 12),
                    if (info != null && info.models.isNotEmpty)
                      DropdownButtonFormField<String>(
                        value: info.models.contains(_modelCtl.text.trim())
                            ? _modelCtl.text.trim()
                            : null,
                        decoration: InputDecoration(
                          labelText: l10n.settingsModel,
                          border: const OutlineInputBorder(),
                        ),
                        items: info.models
                            .map(
                              (m) =>
                                  DropdownMenuItem(value: m, child: Text(m)),
                            )
                            .toList(),
                        onChanged: !_piEnabled
                            ? null
                            : (v) {
                                if (v != null) {
                                  setState(() => _modelCtl.text = v);
                                }
                              },
                      ),
                    if (info == null ||
                        info.models.isEmpty ||
                        !info.models.contains(_modelCtl.text.trim())) ...[
                      const SizedBox(height: 12),
                      TextFormField(
                        controller: _modelCtl,
                        enabled: _piEnabled,
                        decoration: InputDecoration(
                          labelText: l10n.settingsPiModelName,
                          border: const OutlineInputBorder(),
                        ),
                      ),
                    ],
                    if (info?.supportsEndpoint == true) ...[
                      const SizedBox(height: 12),
                      TextFormField(
                        controller: _endpointCtl,
                        enabled: _piEnabled,
                        decoration: InputDecoration(
                          labelText: l10n.settingsPiEndpoint,
                          hintText: info?.endpointPlaceholder,
                          border: const OutlineInputBorder(),
                        ),
                      ),
                    ],
                    const SizedBox(height: 12),
                    TextFormField(
                      controller: _apiKeyCtl,
                      enabled: _piEnabled,
                      obscureText: _obscureApiKey,
                      decoration: InputDecoration(
                        labelText: l10n.settingsApiKey,
                        helperText: _hasSavedApiKey
                            ? l10n.settingsPiLeaveBlankKey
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
                    const SizedBox(height: 20),
                    FilledButton.icon(
                      onPressed: (!_piEnabled || _saving) ? null : _saveModel,
                      icon: _saving
                          ? const SizedBox(
                              width: 16,
                              height: 16,
                              child: CircularProgressIndicator(strokeWidth: 2),
                            )
                          : const Icon(Icons.save),
                      label: Text(l10n.settingsPiSaveOverride),
                    ),
                    const SizedBox(height: 8),
                    TextButton(
                      onPressed:
                          (!_piEnabled || _saving) ? null : _clearOverride,
                      child: Text(l10n.settingsPiClearOverride),
                    ),
                    ],
                  ],
                ),
    );
  }

  Future<void> _changeEhAutoRun(String policy) async {
    final client = ref.read(nodeServiceProvider);
    if (client == null) return;
    final prev = _ehAutoRun;
    setState(() {
      _ehAutoRun = policy;
      _saving = true;
    });
    try {
      final s = await client.setEnvoyHarnessAutoRunPolicy(policy);
      if (!mounted) return;
      setState(() {
        _ehStatus = s;
        final next = s['autoRunPolicy']?.toString();
        if (next != null && next.isNotEmpty) _ehAutoRun = next;
      });
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(content: Text(AppLocalizations.of(context).settingsEhAutoRunSaved)),
      );
    } catch (e) {
      if (!mounted) return;
      setState(() => _ehAutoRun = prev);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(AppLocalizations.of(context).settingsPiFailed('$e')),
        ),
      );
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }
}
