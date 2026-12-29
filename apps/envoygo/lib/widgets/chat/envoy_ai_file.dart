import 'dart:convert';
import 'dart:io';
import 'dart:typed_data';

import 'package:audioplayers/audioplayers.dart';
import 'package:file_picker/file_picker.dart';
import 'package:flutter/material.dart';
import 'package:flutter_inappwebview/flutter_inappwebview.dart';
import 'package:flutter_riverpod/flutter_riverpod.dart';
import 'package:share_plus/share_plus.dart';

import '../../l10n/app_localizations.dart';
import '../../providers/envoy_ai_provider.dart';
import 'envoy_ai_text.dart';

/// Recently loaded reply files, kept while the chat scrolls.
final _cache = <String, Future<Uint8List>>{};

bool _isRaster(String mime) => const {
  'image/png',
  'image/jpeg',
  'image/gif',
  'image/webp',
  'image/bmp',
}.contains(mime);

/// A file EnvoyAI attached to its reply.
class EnvoyAiReplyFile extends ConsumerStatefulWidget {
  const EnvoyAiReplyFile({super.key, required this.file});

  final Map<String, dynamic> file;

  @override
  ConsumerState<EnvoyAiReplyFile> createState() => _EnvoyAiReplyFileState();
}

class _EnvoyAiReplyFileState extends ConsumerState<EnvoyAiReplyFile> {
  Uint8List? _bytes;
  bool _busy = false;

  String get _id => widget.file['id'].toString();
  String get _name => widget.file['name']?.toString() ?? 'file';
  String get _mime => widget.file['mimeType']?.toString() ?? '';

  @override
  void initState() {
    super.initState();
    final size = (widget.file['size'] as num?)?.toInt() ?? 0;
    if (_isRaster(_mime) && size <= 5 * 1024 * 1024) {
      _load().then((bytes) {
        if (mounted) setState(() => _bytes = bytes);
      }, onError: (_) {});
    }
  }

  Future<Uint8List> _load() {
    final cached = _cache.remove(_id);
    if (cached != null) return _cache[_id] = cached;
    final rpc = ref.read(envoyAiProvider.notifier).client;
    if (rpc == null) return Future.error(StateError('homeRemote.notConnected'));
    final id = _id;
    final loading = rpc.readEnvoyAiFile(id);
    final size = (widget.file['size'] as num?)?.toInt() ?? 0;
    if (!_isRaster(_mime) || size > 5 * 1024 * 1024) return loading;
    _cache[id] = loading;
    loading.then(
      (_) {},
      onError: (_) {
        _cache.remove(id);
      },
    );
    while (_cache.length > 20) {
      _cache.remove(_cache.keys.first);
    }
    return loading;
  }

  Future<void> _open() async {
    final l10n = AppLocalizations.of(context);
    setState(() => _busy = true);
    try {
      final bytes = _bytes ?? await _load();
      if (!mounted) return;
      await Navigator.of(context).push(
        MaterialPageRoute<void>(
          builder: (_) =>
              EnvoyAiFileViewer(name: _name, mime: _mime, bytes: bytes),
        ),
      );
    } catch (_) {
      if (mounted) envoyAiSnack(context, l10n.envoyAiFileFailed);
    } finally {
      if (mounted) setState(() => _busy = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final bytes = _bytes;
    if (bytes != null) {
      return GestureDetector(
        onTap: _busy ? null : _open,
        child: ClipRRect(
          borderRadius: BorderRadius.circular(8),
          child: Image.memory(
            bytes,
            height: 180,
            fit: BoxFit.contain,
            gaplessPlayback: true,
            semanticLabel: _name,
            errorBuilder: (_, __, ___) => Text(_name),
          ),
        ),
      );
    }
    return ActionChip(
      avatar: _busy
          ? const SizedBox(
              width: 14,
              height: 14,
              child: CircularProgressIndicator(strokeWidth: 2),
            )
          : const Icon(Icons.attach_file, size: 16),
      label: ConstrainedBox(
        constraints: const BoxConstraints(maxWidth: 240),
        child: Text(_name, overflow: TextOverflow.ellipsis),
      ),
      onPressed: _busy ? null : _open,
    );
  }
}

/// Full-screen preview of a reply file with save and share.
class EnvoyAiFileViewer extends StatefulWidget {
  const EnvoyAiFileViewer({
    super.key,
    required this.name,
    required this.mime,
    required this.bytes,
  });

  final String name;
  final String mime;
  final Uint8List bytes;

  @override
  State<EnvoyAiFileViewer> createState() => _EnvoyAiFileViewerState();
}

class _EnvoyAiFileViewerState extends State<EnvoyAiFileViewer> {
  AudioPlayer? _player;
  File? _temp;
  bool _playing = false;

  String get _safeName => widget.name.replaceAll(RegExp(r'[\\/]'), '_');

  @override
  void dispose() {
    _player?.dispose();
    _temp?.parent.delete(recursive: true).ignore();
    super.dispose();
  }

  Future<File> _tempFile() async {
    if (_temp != null) return _temp!;
    final dir = await Directory.systemTemp.createTemp('envoyai');
    final file = File('${dir.path}/$_safeName');
    await file.writeAsBytes(widget.bytes, flush: true);
    return _temp = file;
  }

  Future<void> _guard(Future<void> Function() work) async {
    final l10n = AppLocalizations.of(context);
    try {
      await work();
    } catch (_) {
      if (mounted) envoyAiSnack(context, l10n.envoyAiFileFailed);
    }
  }

  Future<void> _share(BuildContext button) => _guard(() async {
    final box = button.findRenderObject() as RenderBox?;
    final origin = box == null
        ? null
        : box.localToGlobal(Offset.zero) & box.size;
    final file = await _tempFile();
    await Share.shareXFiles([
      XFile(file.path, mimeType: widget.mime.isEmpty ? null : widget.mime),
    ], sharePositionOrigin: origin);
  });

  Future<void> _save() => _guard(() async {
    final l10n = AppLocalizations.of(context);
    final path = await FilePicker.platform.saveFile(
      fileName: _safeName,
      bytes: widget.bytes,
    );
    if (path == null) return;
    if (!Platform.isIOS && !Platform.isAndroid) {
      await File(path).writeAsBytes(widget.bytes, flush: true);
    }
    if (mounted) envoyAiSnack(context, l10n.envoyAiSaved);
  });

  Future<void> _toggleAudio() => _guard(() async {
    var player = _player;
    if (player == null) {
      player = _player = AudioPlayer();
      player.onPlayerComplete.listen((_) {
        if (mounted) setState(() => _playing = false);
      });
      await player.setSource(DeviceFileSource((await _tempFile()).path));
    }
    if (_playing) {
      await player.pause();
    } else {
      await player.resume();
    }
    if (mounted) setState(() => _playing = !_playing);
  });

  Widget? _webPreview() {
    final mime = widget.mime;
    if (widget.bytes.length > 8 * 1024 * 1024) return null;
    String src() => 'data:$mime;base64,${base64Encode(widget.bytes)}';
    final String body;
    if (mime == 'image/svg+xml') {
      body = '<img src="${src()}" style="max-width:100%;height:auto">';
    } else if (mime.startsWith('video/')) {
      body =
          '<video controls playsinline src="${src()}" style="width:100%;max-height:100vh"></video>';
    } else if (mime == 'application/pdf' && Platform.isIOS) {
      body =
          '<embed type="application/pdf" src="${src()}" style="width:100%;height:100vh">';
    } else {
      return null;
    }
    return InAppWebView(
      initialData: InAppWebViewInitialData(
        data:
            '<!DOCTYPE html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"></head><body style="margin:0">$body</body></html>',
        mimeType: 'text/html',
        encoding: 'utf-8',
      ),
      initialSettings: InAppWebViewSettings(
        javaScriptEnabled: false,
        supportZoom: true,
        allowsInlineMediaPlayback: true,
      ),
    );
  }

  bool get _isText {
    final mime = widget.mime;
    return mime.startsWith('text/') ||
        const {
          'application/json',
          'application/xml',
          'application/x-yaml',
          'application/yaml',
        }.contains(mime);
  }

  @override
  Widget build(BuildContext context) {
    final l10n = AppLocalizations.of(context);
    final mime = widget.mime;
    final Widget body;
    if (_isRaster(mime)) {
      body = InteractiveViewer(
        maxScale: 5,
        child: SizedBox.expand(
          child: Image.memory(
            widget.bytes,
            fit: BoxFit.contain,
            semanticLabel: widget.name,
            errorBuilder: (_, __, ___) =>
                Center(child: Text(l10n.envoyAiNoPreview)),
          ),
        ),
      );
    } else if (_isText) {
      body = SingleChildScrollView(
        padding: const EdgeInsets.all(16),
        child: SelectableText(utf8.decode(widget.bytes, allowMalformed: true)),
      );
    } else if (mime.startsWith('audio/')) {
      body = Center(
        child: FilledButton.icon(
          icon: Icon(_playing ? Icons.pause : Icons.play_arrow),
          label: Text(_playing ? l10n.envoyAiPause : l10n.envoyAiPlay),
          onPressed: _toggleAudio,
        ),
      );
    } else {
      body =
          _webPreview() ??
          Center(
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  const Icon(Icons.insert_drive_file_outlined, size: 48),
                  const SizedBox(height: 12),
                  Text(l10n.envoyAiNoPreview, textAlign: TextAlign.center),
                  const SizedBox(height: 16),
                  Wrap(
                    spacing: 8,
                    runSpacing: 8,
                    children: [
                      FilledButton.icon(
                        icon: const Icon(Icons.download_outlined),
                        label: Text(l10n.commonSave),
                        onPressed: _save,
                      ),
                      Builder(
                        builder: (button) => OutlinedButton.icon(
                          icon: const Icon(Icons.ios_share),
                          label: Text(l10n.commonShare),
                          onPressed: () => _share(button),
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),
          );
    }
    return Scaffold(
      appBar: AppBar(
        title: Text(widget.name, overflow: TextOverflow.ellipsis),
        actions: [
          IconButton(
            icon: const Icon(Icons.download_outlined),
            tooltip: l10n.commonSave,
            onPressed: _save,
          ),
          Builder(
            builder: (button) => IconButton(
              icon: const Icon(Icons.ios_share),
              tooltip: l10n.commonShare,
              onPressed: () => _share(button),
            ),
          ),
        ],
      ),
      body: SafeArea(child: body),
    );
  }
}
