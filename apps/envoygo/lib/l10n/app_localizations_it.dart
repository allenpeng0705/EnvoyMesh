// ignore: unused_import
import 'package:intl/intl.dart' as intl;
import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Italian (`it`).
class AppLocalizationsIt extends AppLocalizations {
  AppLocalizationsIt([String locale = 'it']) : super(locale);

  @override
  String get appTitle => 'EnvoyGo';

  @override
  String get navChats => 'Chat';

  @override
  String get navInbox => 'Posta in arrivo';

  @override
  String get navContent => 'Contenuti';

  @override
  String get navSocial => 'Social';

  @override
  String get navCoding => 'Coding';

  @override
  String get codingHomePlaceholder =>
      'Le attività di coding del tuo home appariranno qui. Avviane una con + quando sei pronto.';

  @override
  String get codingNewTaskTitle => 'New task';

  @override
  String get codingNewTaskDesc =>
      'Pick a harness and project folder. The harness stays fixed for this task.';

  @override
  String get codingHarnessLabel => 'Harness';

  @override
  String get codingModelLabel => 'Model';

  @override
  String get codingModelHint => 'This agent’s own login and default model';

  @override
  String get codingModelLoading => 'Loading models…';

  @override
  String get codingModelEmptyOption => 'Agent default';

  @override
  String get codingProviderLabel => 'Provider';

  @override
  String get codingProviderNone => 'Agent login / default';

  @override
  String get codingProviderOpenai => 'OpenAI-compatible';

  @override
  String get codingProviderAnthropic => 'Anthropic-compatible';

  @override
  String get codingProviderHint =>
      'Leave empty to use this agent’s own login. OpenAI-compatible or Anthropic-compatible needs an endpoint and a model id you type in.';

  @override
  String get codingEndpointLabel => 'Endpoint';

  @override
  String get codingEndpointHint => 'https://api.example.com/v1';

  @override
  String get codingApiKeyLabel => 'API key';

  @override
  String get codingApiKeyHint => 'Stored on your home computer for this task';

  @override
  String get codingProjectSettingsTitle => 'Project settings';

  @override
  String get codingProjectSettingsDesc =>
      'Name and default coding agent for new tasks in this project. Existing tasks keep their own agent.';

  @override
  String get codingProjectSettingsSave => 'Save';

  @override
  String get codingProjectNameLabel => 'Name';

  @override
  String get codingTaskAgentTitle => 'Agent settings';

  @override
  String get codingTaskAgentDesc =>
      'This task only. Other tasks keep their agent. The project default is used only when you create a new task.';

  @override
  String get codingTaskAgentSave => 'Save';

  @override
  String get codingTaskAgentSwitchHint =>
      'Switching the agent starts this task over with the new agent. Earlier messages stay with the previous one.';

  @override
  String get codingStartTask => 'Start task';

  @override
  String get codingPiConsoleHint => 'Local coding agent';

  @override
  String get codingEmptyTitle => 'No tasks yet';

  @override
  String get codingEmptyHint => 'Start a coding task on your home computer.';

  @override
  String get codingHomeEmptyProjects =>
      'Add a project to start. Then create a task under that project.';

  @override
  String get codingHomeAddProjectHint =>
      'Register a folder on your home computer.';

  @override
  String get codingHomeNewTaskHint => 'Pick a project and coding agent.';

  @override
  String get codingAddProjectTitle => 'Add project';

  @override
  String get codingAddProjectDesc =>
      'Register a folder as a project and choose its default coding agent.';

  @override
  String get codingAddProjectConfirm => 'Add project';

  @override
  String get codingAddProjectCta => 'Add project';

  @override
  String get codingRemoveFromCoding => 'Remove from Coding';

  @override
  String get codingRemoveProjectTitle => 'Remove project from Coding?';

  @override
  String codingRemoveProjectBody(String title) {
    return 'Remove “$title” from Coding? Tasks under it leave Coding too. Your folder and files on disk are not deleted.';
  }

  @override
  String get codingCancelTurn => 'Cancel';

  @override
  String get codingGated => 'Coding isn’t available for this profile.';

  @override
  String get codingSectionProjects => 'Projects';

  @override
  String get codingSectionTasks => 'Tasks';

  @override
  String get codingHistoryAll => 'All';

  @override
  String get codingHistoryNeedsYou => 'Action';

  @override
  String get codingHistoryRecent => 'Recent';

  @override
  String get codingHistoryArchived => 'Archived';

  @override
  String get codingHistoryAllTasks => 'All tasks';

  @override
  String get codingSearchTitle => 'Search Coding';

  @override
  String get codingSearchHint => 'Projects, tasks, actions…';

  @override
  String get codingSearchEmpty => 'No matches.';

  @override
  String get codingViewSearchKindAction => 'Action';

  @override
  String get codingSessionDrawerTitle => 'Switch task';

  @override
  String get codingMoreActions => 'More';

  @override
  String get codingViewByProject => 'Group by project';

  @override
  String get codingViewAsList => 'Show as list';

  @override
  String get meOpenCodingHint =>
      'Projects and coding tasks on your home computer';

  @override
  String get codingSectionEnvoyHarness => 'Envoy Harness';

  @override
  String get codingSectionExtAgent => 'Ext Agent';

  @override
  String get codingArchive => 'Archive';

  @override
  String get codingUnarchive => 'Unarchive';

  @override
  String get codingComposerModelHint => 'Model';

  @override
  String get codingModeAsk => 'Ask';

  @override
  String get codingModePlan => 'Plan';

  @override
  String get codingModeCode => 'Code';

  @override
  String get codingModeFast => 'Fast';

  @override
  String get codingModeThink => 'Think';

  @override
  String get codingImportSession => 'Import session';

  @override
  String get codingPermSafe => 'Safe default';

  @override
  String get codingPermAsk => 'Ask every time';

  @override
  String get codingPermFull => 'Full access (no ask)';

  @override
  String get codingAttachFile => 'Attach file';

  @override
  String get codingSchedulesTitle => 'Pianificazione';

  @override
  String get codingSchedulerActionFailed => 'Non ha funzionato. Riprova.';

  @override
  String get codingSchedulerListFailed =>
      'Impossibile caricare la pianificazione. Riprova.';

  @override
  String get codingSchedulerNew => 'Avvia una nuova attività';

  @override
  String get codingSchedulerEmpty =>
      'Niente in programma. Pianifica un’attività dal suo menu, oppure avviane una nuova.';

  @override
  String get codingSchedulerKindNew => 'Avvia una nuova attività';

  @override
  String get codingSchedulerKindContinue => 'Continua questa attività';

  @override
  String get codingSchedulerDesc =>
      'Invia un prompt in orario. Continua un’attività già aperta, oppure avviane una nuova. Non sono attività di team.';

  @override
  String get codingSchedulerTitle => 'Pianificazione';

  @override
  String get codingScheduleCreate => 'Avvia una nuova attività';

  @override
  String get codingScheduleRunNow => 'Run now';

  @override
  String get codingHarnessMinimax => 'MiniMax Code';

  @override
  String get codingHarnessChecking => 'Checking…';

  @override
  String get codingHarnessNotReady => 'Not ready';

  @override
  String get codingHarnessProbeUnknown => 'Check install';

  @override
  String get codingHarnessProbeHint =>
      'Sono elencati solo gli agenti pronti su questo computer di casa. Installa o controlla gli altri in Impostazioni → IA → Strumenti di coding.';

  @override
  String get codingHarnessNoneReady =>
      'No ready agents yet. Install one in Settings → AI → Coding tools.';

  @override
  String get codingHarnessHowToFix => 'How to fix';

  @override
  String codingHarnessResolveTitle(String name) {
    return 'Set up $name';
  }

  @override
  String codingHarnessResolveBody(String name) {
    return '$name isn’t ready on your home computer yet. Follow the steps below, then tap Refresh.';
  }

  @override
  String get codingHarnessInstallCmd =>
      'Install command (run on home computer)';

  @override
  String get codingHarnessFirstRunCmd =>
      'First-run command (run on home computer)';

  @override
  String get codingHarnessCopyCmd => 'Copy command';

  @override
  String get codingHarnessCmdCopied => 'Command copied';

  @override
  String get codingHarnessOpenDocs => 'Open docs';

  @override
  String get codingHarnessOurGap =>
      'This is a product limit — there is nothing to install on your computer for this agent.';

  @override
  String get codingAgentsSettingsTitle => 'Strumenti di coding';

  @override
  String get codingAgentsSettingsIntro =>
      'Envoy è integrato in EnvoyMesh per Coding. Pi e altri strumenti sono CLI opzionali sul computer di casa — Coding li usa quando sono pronti. Questa pagina verifica solo Pronto / Non pronto.';

  @override
  String get codingAgentsRecheck => 'Controlla di nuovo';

  @override
  String get codingAgentsPiSettings => 'Impostazioni Pi';

  @override
  String codingAgentsOnMachine(int ready, int total) {
    return 'Su questo dispositivo · $ready/$total pronti';
  }

  @override
  String codingAgentsGroupBuiltIn(int ready, int total) {
    return 'In EnvoyMesh · $ready/$total pronti';
  }

  @override
  String codingAgentsGroupOptional(int ready, int total) {
    return 'Opzionali · $ready/$total pronti';
  }

  @override
  String codingAgentsGroupExternal(int ready, int total) {
    return 'Usati da Coding (non parte di EnvoyMesh) · $ready/$total pronti';
  }

  @override
  String get codingAgentsExternalHint =>
      'Installa e accedi a queste CLI da solo. EnvoyMesh non le configura — le avvia solo quando ne scegli una in Coding.';

  @override
  String get codingStatusIdle => 'Idle';

  @override
  String get codingExtHarnessHint =>
      'Runs on your home computer via Ext Agent.';

  @override
  String codingExtEmpty(String name) {
    return 'Ask $name about this project. Each message runs as a one-shot CLI ask.';
  }

  @override
  String codingExtPlaceholder(String name) {
    return 'Message $name…';
  }

  @override
  String get codingExtNeedsInstall => 'Install';

  @override
  String codingExtInstallHint(String name) {
    return 'Install $name on your home computer to use it here.';
  }

  @override
  String get codingExtReady => 'Ready';

  @override
  String get codingExtCheckInstall => 'Check install';

  @override
  String get codingExtThinking => 'Working…';

  @override
  String get codingExtEmptyReply => '(empty reply)';

  @override
  String codingExtSendFailed(String error) {
    return 'Failed to reach Ext Agent: $error';
  }

  @override
  String get codingOpenReview => 'Apri revisione';

  @override
  String get codingInviteReview => 'Invita un peer a revisionare';

  @override
  String get codingInviteReviewTitle => 'Invita un peer a revisionare';

  @override
  String codingInviteReviewDesc(String title) {
    return 'Invia un invito in chat così un amico bonded può aprire “$title” in modalità sola revisione.';
  }

  @override
  String get codingInviteReviewNoDirect =>
      'Nessun contatto bonded diretto. Prima crea un bond con un amico.';

  @override
  String get codingInviteReviewSend => 'Invia invito';

  @override
  String get codingInviteReviewSending => 'Invio…';

  @override
  String get codingInviteReviewSent => 'Invito di revisione inviato.';

  @override
  String get codingInviteReviewFailed =>
      'Impossibile inviare l’invito. Riprova.';

  @override
  String get codingInviteReviewBondDenied =>
      'Questo contatto non può ricevere un invito di revisione.';

  @override
  String get codingInviteReviewOpenOnOwnerHome =>
      'Apri sul nodo home del proprietario per revisionare questa attività.';

  @override
  String get codingRunMeshWork => 'Run in Coding';

  @override
  String get codingRunMeshWorkFailed =>
      'Couldn’t start Coding from this work invite. Try again.';

  @override
  String get codingInviteMeshWork => 'Send Coding work to a friend';

  @override
  String get codingInviteMeshWorkTitle => 'Send Coding work to a friend';

  @override
  String codingInviteMeshWorkDesc(String title) {
    return 'Your friend can run this prompt in Coding on their home node. Task: “$title”.';
  }

  @override
  String get codingInviteMeshWorkPrompt => 'Work prompt';

  @override
  String get codingInviteMeshWorkNoDirect =>
      'No direct-bonded contacts yet. Bond with a friend first.';

  @override
  String get codingInviteMeshWorkSent => 'Coding work invite sent.';

  @override
  String get codingInviteMeshWorkFailed =>
      'Couldn’t send the work invite. Try again.';

  @override
  String get codingInviteMeshWorkBondDenied =>
      'That contact isn’t eligible for a work invite.';

  @override
  String get codingMeshWorkTitle => 'Mesh work';

  @override
  String get codingMeshWorkDesc =>
      'Pending prompts from bond chat or local queue. Run opens a Coding task on your home node.';

  @override
  String get codingMeshWorkEmpty =>
      'No pending items. Send an invite from a task, or accept one in chat.';

  @override
  String get codingMeshWorkListFailed => 'Couldn’t load work items. Try again.';

  @override
  String get codingMeshWorkActionFailed => 'That didn’t work. Try again.';

  @override
  String get codingMeshWorkDismiss => 'Dismiss';

  @override
  String get codingMeshWorkUntitled => 'Coding work';

  @override
  String get codingMeshWorkSourceBond => 'From a friend';

  @override
  String get codingMeshWorkRunning => 'Running…';

  @override
  String get codingPermsUnavailable => 'Perms unavailable';

  @override
  String get codingReviewOnlyBanner =>
      'Solo revisione — timeline e modifiche; strumenti e ripristino disabilitati.';

  @override
  String get codingHeartbeatAdd => 'Pianifica questa attività…';

  @override
  String get codingHeartbeatAddTitle => 'Pianifica questa attività';

  @override
  String codingHeartbeatAddDesc(String title) {
    return 'A orario, invia un prompt a «$title». Continua l’attività già aperta.';
  }

  @override
  String codingHeartbeatDefaultName(String title) {
    return 'Pianificata · $title';
  }

  @override
  String get codingHeartbeatDefaultPrompt =>
      'Check progress on this task and continue useful next steps.';

  @override
  String get codingHeartbeatName => 'Name';

  @override
  String get codingHeartbeatSchedule => 'Schedule';

  @override
  String get codingHeartbeatPreset5m => '5m';

  @override
  String get codingHeartbeatPreset15m => '15m';

  @override
  String get codingHeartbeatPreset1h => '1h';

  @override
  String get codingHeartbeatPresetDaily => 'Daily';

  @override
  String get codingHeartbeatPresetCustom => 'Custom';

  @override
  String get codingHeartbeatPrompt => 'Prompt';

  @override
  String get codingHeartbeatEnabled => 'Enable now';

  @override
  String get codingHeartbeatSave => 'Salva';

  @override
  String get codingHeartbeatSaving => 'Saving…';

  @override
  String get codingHeartbeatSaved => 'Salvato.';

  @override
  String get codingHeartbeatSaveFailed => 'Salvataggio non riuscito. Riprova.';

  @override
  String get codingHeartbeatInvalidCron => 'Enter a valid 5-field cron (UTC).';

  @override
  String get codingHeartbeatListTitle => 'Heartbeats';

  @override
  String get codingHeartbeatListDesc =>
      'Scheduled prompts for existing Coding tasks. Not Team jobs.';

  @override
  String get codingHeartbeatEmpty =>
      'No heartbeats yet. Add one from a task menu.';

  @override
  String get codingHeartbeatListFailed =>
      'Couldn’t load heartbeats. Try again.';

  @override
  String get codingHeartbeatActionFailed =>
      'That heartbeat action didn’t work. Try again.';

  @override
  String get codingHeartbeatOn => 'On';

  @override
  String get codingHeartbeatOff => 'Paused';

  @override
  String codingHeartbeatRuns(int n) {
    return '$n runs';
  }

  @override
  String get codingHeartbeatPause => 'Pause';

  @override
  String get codingHeartbeatResume => 'Resume';

  @override
  String get codingHeartbeatRunNow => 'Run now';

  @override
  String get codingHeartbeatDelete => 'Delete';

  @override
  String get piEmptyTitle => 'Pi — your local coding agent';

  @override
  String get piEmptyBody =>
      'Ask Pi to write code, refactor a file, explain an error, or run a shell command. Pi runs on your home computer — it does not access your mesh contacts or knowledge.';

  @override
  String get piPromptPlaceholder => 'Ask Pi to code, refactor, or explain…';

  @override
  String get piThinking => 'Pi is thinking…';

  @override
  String get piSend => 'Send';

  @override
  String get piAllow => 'Allow';

  @override
  String get piDeny => 'Deny';

  @override
  String piProposalTitle(String title) {
    return 'Pi wants to: $title';
  }

  @override
  String get piProposalTimedOut => 'Tool request timed out (Pi skipped it).';

  @override
  String piProposalRespondFailed(String error) {
    return 'Failed to deliver response: $error';
  }

  @override
  String piSendFailed(String error) {
    return 'Failed to reach Pi: $error';
  }

  @override
  String get piDisabledHint => 'Pi is disabled. Enable it in Settings → AI.';

  @override
  String get piNotInstalledHint =>
      'Pi non è installato sul computer di casa. Installa la CLI Pi per usarlo.';

  @override
  String piErrorHint(String error) {
    return 'Pi is not ready: $error';
  }

  @override
  String get piStartingHint => 'Pi is starting — try again in a moment.';

  @override
  String get piStartAction => 'Start Pi';

  @override
  String get piStateReady => 'Ready';

  @override
  String get piStateStarting => 'Starting';

  @override
  String get piStateDisabled => 'Disabled';

  @override
  String get piStateNotInstalled => 'Not installed';

  @override
  String get piStateError => 'Error';

  @override
  String get piStateStopped => 'Stopped';

  @override
  String get socialContextPhone => 'Su questo telefono';

  @override
  String get socialContextHome => 'Casa';

  @override
  String get socialContextSheetTitle => 'Identità social';

  @override
  String get socialContextPhoneSubtitle =>
      'Persona mesh indipendente su questo dispositivo';

  @override
  String get socialContextHomeSubtitle => 'Usa il nodo home (thin client)';

  @override
  String get socialContextNoHome =>
      'Nessuna casa associata — associa un computer per usare Social Casa.';

  @override
  String get socialHomeOnlyTitle => 'Disponibile su Casa';

  @override
  String get socialHomeOnlyBody =>
      'Passa l’identità Social a un computer home associato. Su questo telefono: chat, contatti e scopri.';

  @override
  String get socialPhoneMeshStarting => 'Avvio del mesh telefono…';

  @override
  String get crossPersonaSuggestionsTitle =>
      'Conoscerli anche su questo telefono?';

  @override
  String get crossPersonaSuggestionsSubtitle =>
      'Persone già legate su Casa. Dire Ciao avvia un legame separato su questo telefono — le chat restano separate.';

  @override
  String get crossPersonaFromHome => 'Legato su Casa';

  @override
  String get crossPersonaFromPhone => 'Legato su questo telefono';

  @override
  String get crossPersonaSayHello => 'Di’ ciao';

  @override
  String get crossPersonaDismiss => 'Ignora';

  @override
  String get crossPersonaHelloSent =>
      'Ciao inviato. Devono ancora accettare su questa identità.';

  @override
  String get crossPersonaHelloFailed => 'Impossibile inviare Ciao.';

  @override
  String get navTerminal => 'Terminale';

  @override
  String get navKnowledge => 'Conoscenza';

  @override
  String get navMe => 'Io';

  @override
  String get contentExplore => 'Esplora';

  @override
  String get socialDiscover => 'Scopri';

  @override
  String get marketTitle => 'Mercato';

  @override
  String get marketPaneBrowse => 'Sfoglia';

  @override
  String get marketPaneShop => 'Il mio negozio';

  @override
  String get marketBrowseEmptyTitle => 'Ancora nessuna inserzione altrui';

  @override
  String get marketBrowseEmptyDesc =>
      'Le inserzioni degli amici bonded compaiono qui dopo la pubblicazione.';

  @override
  String get marketSearchPlaceholder => 'Cerca libri, elettronica, tag…';

  @override
  String get marketSearchSubmit => 'Cerca';

  @override
  String get marketSearchIdleHint =>
      'Prova una parola chiave o tocca un suggerimento.';

  @override
  String marketSearchNoResults(String query) {
    return 'Nessuna inserzione per “$query”.';
  }

  @override
  String get marketChipBooks => 'Libri';

  @override
  String get marketChipElectronics => 'Elettronica';

  @override
  String get marketChipClothing => 'Abbigliamento';

  @override
  String get marketChipHome => 'Casa';

  @override
  String get marketChipDigital => 'Digitale';

  @override
  String get marketClearHistory => 'Cancella cronologia';

  @override
  String get marketHistoryCleared => 'Cronologia di ricerca cancellata.';

  @override
  String get marketMessageSeller => 'Messaggia il venditore';

  @override
  String get marketSellerLabel => 'Venditore';

  @override
  String get marketShareLink => 'Copia link';

  @override
  String get marketShareCopied => 'Link di condivisione copiato.';

  @override
  String marketInquireDefault(String title) {
    return 'Ciao — interessato/a a “$title”. È ancora disponibile?';
  }

  @override
  String get marketInquireSent => 'Messaggio inviato. Apertura chat…';

  @override
  String get marketNotConnected =>
      'Non connesso al home — associa per vedere il negozio.';

  @override
  String get marketNoListings =>
      'Nessuna inserzione. Tocca « Aggiungi da foto » oppure modifica in Social.';

  @override
  String get marketUntitled => 'Inserzione senza titolo';

  @override
  String get marketVisibilityPublicShort => 'Pubblico';

  @override
  String get marketVisibilityBondsShort => 'Solo bond';

  @override
  String get marketStatusActive => 'In vendita';

  @override
  String get marketStatusReserved => 'Riservato';

  @override
  String get marketStatusSold => 'Venduto';

  @override
  String get marketStatusWithdrawn => 'Ritirato';

  @override
  String get marketTagsLabel => 'Tag';

  @override
  String get marketEditOnSocialHint =>
      'Per ora crea e modifica le inserzioni nella scheda Mercato Social del nodo home.';

  @override
  String get marketCaptureAddFromPhoto => 'Aggiungi da foto';

  @override
  String get marketCaptureCamera => 'Scatta foto';

  @override
  String get marketCaptureGallery => 'Scegli dalla galleria';

  @override
  String get marketCaptureNotesTitle => 'Descrivi l’articolo';

  @override
  String get marketCaptureNotesHint =>
      'Titolo nella prima riga, poi i dettagli…';

  @override
  String get marketCaptureContinue => 'Continua';

  @override
  String get marketCaptureReviewTitle => 'Rivedi inserzione';

  @override
  String get marketCaptureTitleLabel => 'Titolo';

  @override
  String get marketCaptureDescriptionLabel => 'Descrizione';

  @override
  String get marketCapturePriceLabel => 'Prezzo';

  @override
  String get marketCaptureCurrencyLabel => 'Valuta';

  @override
  String get marketCaptureVisibilityLabel => 'Chi può trovarlo';

  @override
  String get marketCapturePublish => 'Pubblica';

  @override
  String get marketCapturePublished => 'Inserzione pubblicata sul nodo home.';

  @override
  String get marketCaptureTitleRequired =>
      'Aggiungi un titolo prima di pubblicare.';

  @override
  String get marketSellerSuggestedReply => 'Risposta suggerita dall’inserzione';

  @override
  String get marketMarkReserved => 'Segna come riservato';

  @override
  String get marketMarkSold => 'Segna come venduto';

  @override
  String get marketMarkAvailable => 'Segna come disponibile';

  @override
  String get marketRelist => 'Rimetti in vendita';

  @override
  String get marketStatusUpdated => 'Stato dell’inserzione aggiornato.';

  @override
  String get marketPaymentHint =>
      'Concordate il pagamento con il venditore fuori da EnvoyMesh — Envoy non detiene denaro.';

  @override
  String get marketBlockSeller => 'Blocca';

  @override
  String get marketReportSeller => 'Segnala';

  @override
  String get marketConfirmBlock =>
      'Bloccare questo venditore? Le sue inserzioni spariranno da Sfoglia.';

  @override
  String get marketConfirmReport =>
      'Segnalare e bloccare questo venditore? Resta sul tuo nodo (nessuna revisione centrale ancora).';

  @override
  String get marketFilterCategory => 'Categoria';

  @override
  String get marketFilterAnyCategory => 'Tutte le categorie';

  @override
  String get marketFilterMinPrice => 'Prezzo min.';

  @override
  String get marketFilterMaxPrice => 'Prezzo max.';

  @override
  String get marketFilterCurrency => 'Valuta';

  @override
  String get termEmptyHint =>
      'Avvia una sessione Pi o un terminale shell sul nodo di casa.';

  @override
  String get commonCancel => 'Annulla';

  @override
  String get commonConfirm => 'Conferma';

  @override
  String get homeFolderDrives => 'Unità';

  @override
  String get homeFolderComputer => 'Computer';

  @override
  String get homeFolderHome => 'Home';

  @override
  String get homeFolderParent => '↑ Cartella superiore';

  @override
  String get homeFolderNoSubfolders => 'Nessuna sottocartella';

  @override
  String get commonSave => 'Salva';

  @override
  String get commonDelete => 'Elimina';

  @override
  String get commonRetry => 'Riprova';

  @override
  String get commonClose => 'Chiudi';

  @override
  String get commonLoading => 'Caricamento…';

  @override
  String get commonError => 'Qualcosa è andato storto';

  @override
  String get commonReconnect => 'Riconnetti';

  @override
  String get commonSwitch => 'Cambia';

  @override
  String get commonPair => 'Associa';

  @override
  String get commonUnpair => 'Dissocia';

  @override
  String get commonCreate => 'Crea';

  @override
  String get commonRename => 'Rinomina';

  @override
  String get languageTitle => 'Lingua';

  @override
  String get languageSubtitle => 'Lingua di menu ed etichette';

  @override
  String get languageSystem => 'Predefinita di sistema';

  @override
  String get languageSystemDesc => 'Segui la lingua del dispositivo';

  @override
  String get meConnectedNode => 'Nodo connesso';

  @override
  String get meNotConnected => 'Non connesso';

  @override
  String get meNotConnectedHint => 'Associa un nodo di casa per iniziare';

  @override
  String get meReconnect => 'Riconnetti';

  @override
  String get meSwitch => 'Cambia';

  @override
  String get meRepair => 'Riassocia';

  @override
  String get meReconnectNow => 'Riconnetti ora';

  @override
  String get meUnpair => 'Dissocia';

  @override
  String get meBrowser => 'Browser';

  @override
  String get meBrowserHint =>
      'Apri pagine envoy:// — o Contenuti per Il mio sito';

  @override
  String get meMyShop => 'Il mio negozio';

  @override
  String get meMyShopHint =>
      'Vedi le inserzioni sul nodo home (modifica su Social per ora)';

  @override
  String get meAiEngine => 'Motore IA';

  @override
  String get meAiEngineHint => 'Bridge + OpenClaw. Tocca per configurare.';

  @override
  String get meRecentTeamJobs => 'Job di team recenti';

  @override
  String get meRecentTeamJobsHint => 'Sfoglia i job multi-agente completati';

  @override
  String get meActiveTeamJobs => 'Job di team attivi';

  @override
  String get meActiveTeamJobsHint => 'Guarda i job in esecuzione';

  @override
  String get mePairNewNode => 'Associa nuovo nodo';

  @override
  String get mePairNewNodeHint => 'Aggiungi un altro nodo di casa';

  @override
  String get meSettings => 'Impostazioni';

  @override
  String get autonomySummaryTitle => 'Mentre eri assente';

  @override
  String get autonomySummarySubtitle => 'Cosa ha fatto EnvoyAI in background';

  @override
  String get autonomySummaryHint =>
      'Titoli dal digest di autonomia del nodo home — gli stessi fatti di «cosa hai fatto?»';

  @override
  String get autonomySummaryRefresh => 'Aggiorna';

  @override
  String get autonomySummaryEmpty => 'Nessuna autonomia in background oggi.';

  @override
  String get autonomySummaryOffline =>
      'Collegati al nodo home per vedere questo riepilogo.';

  @override
  String get autonomySummaryUnavailable =>
      'Il digest non è disponibile al momento.';

  @override
  String get meAiModel => 'Modello IA';

  @override
  String get meEnvoyLocal => 'Envoy Local';

  @override
  String get meEnvoyLocalHint =>
      'Modello locale sul nodo di casa (scarica e avvia sul computer)';

  @override
  String get mePiAgent => 'Agenti di coding';

  @override
  String get mePiAgentHint => 'Envoy integrato più Pi opzionale e CLI esterne';

  @override
  String get meDarkMode => 'Modalità scura';

  @override
  String get meDarkModeHint => 'Segui l\'impostazione di sistema';

  @override
  String get mePushNotifications => 'Notifiche push';

  @override
  String get meMobileNode => 'Nodo mobile su questo telefono';

  @override
  String get meMobileNodeHint =>
      'Usa questo telefono come peer EnvoyMesh autonomo: scoperta nelle vicinanze e chat tra telefoni senza nodo di casa. Disattivato per impostazione predefinita, ancora in valutazione.';

  @override
  String get mePushNotificationsHint => 'Avvisi quando l\'app è in background';

  @override
  String get meUnpairDevice => 'Dissocia questo dispositivo';

  @override
  String get meUnpairDeviceHint => 'Disconnetti e rimuovi tutti i dati locali';

  @override
  String get meUnpairConfirmTitle => 'Dissociare?';

  @override
  String get meUnpairConfirmBody =>
      'Rimuove l\'associazione e le chat locali di questo nodo su questo dispositivo.';

  @override
  String get meUnpairedSnack => 'Dissociato. Chat e dati locali rimossi.';

  @override
  String meUnpairFailed(String error) {
    return 'Dissociazione non riuscita: $error';
  }

  @override
  String get meEditProfile => 'Modifica profilo';

  @override
  String meProfileUpdateFailed(String error) {
    return 'Impossibile aggiornare il profilo: $error';
  }

  @override
  String get mePublicAccess => 'Indirizzo casa diretto';

  @override
  String get mePort => 'Porta';

  @override
  String get mePublicAccessSaved =>
      'Indirizzo diretto salvato — riconnessione…';

  @override
  String get meFamilyProfile => 'Profilo famiglia';

  @override
  String get meFamilyProfileHint => 'You are on this home as a family member';

  @override
  String get mePreferences => 'Preferenze';

  @override
  String get meViewEditProfile => 'Visualizza e modifica profilo';

  @override
  String get meEditNameAvatar => 'Modifica nome e avatar';

  @override
  String get meDisplayName => 'Nome visualizzato';

  @override
  String get meAvatarColor => 'Colore avatar (hex)';

  @override
  String meMorePaired(int count) {
    return '+$count altri associati';
  }

  @override
  String meSessionExpired(String name) {
    return 'Sessione scaduta per $name';
  }

  @override
  String meDisconnectedFrom(String name) {
    return 'Disconnesso da $name';
  }

  @override
  String meUnpairConfirmBodyNamed(String name) {
    return 'Disconnette e rimuove tutte le chat e i dati locali per $name.';
  }

  @override
  String get meTeamJobs => 'Job di team';

  @override
  String get meStartTeamJobHint =>
      'Anteprima di un piano e avvio sul nodo di casa';

  @override
  String get meAiModelHint =>
      'Provider usato per l\'assistente su questo nodo di casa';

  @override
  String get mePiAgentHintLong =>
      'Envoy integrato e Pi opzionale o CLI esterne sul nodo di casa';

  @override
  String get mePushNotificationsHintLong =>
      'Ricevi avvisi su nuovi messaggi, richieste di contatto e approvazioni quando l\'app è in background.';

  @override
  String get meRecentTeamJobsHintLong =>
      'Visualizza i report dei job pubblicati sul nodo di casa';

  @override
  String get meActiveTeamJobsHintLong =>
      'Monitora i job di team in corso sul nodo di casa';

  @override
  String get inboxTitle => 'Posta in arrivo';

  @override
  String get inboxEmpty => 'Nessuna notifica';

  @override
  String get inboxEmptyHint =>
      'Richieste di bond e aggiornamenti feed compariranno qui';

  @override
  String get contentFeed => 'Bacheca';

  @override
  String get contentBlog => 'Blog';

  @override
  String get contentPeople => 'Persone';

  @override
  String get contentMyFiles => 'I miei file';

  @override
  String get contentKnowledge => 'Conoscenza';

  @override
  String get knowledgeTitle => 'Conoscenza';

  @override
  String get knowledgeLede =>
      'La tua base di conoscenza del vault — le note in notes/ alimentano EnvoyAI. I documenti restano in originale.';

  @override
  String get knowledgePanelBrowse => 'Esplora';

  @override
  String get knowledgePanelAsk => 'Chiedi';

  @override
  String get knowledgePanelPlugins => 'Plugin';

  @override
  String get knowledgePanelSetup => 'Impostazioni';

  @override
  String get knowledgeAskHint =>
      'Le risposte usano note e documenti su questo nodo. I contatti vedono solo ciò che pubblichi.';

  @override
  String get knowledgeAskHeading => 'Interroga il vault';

  @override
  String get knowledgeAskLabel => 'Domanda';

  @override
  String get knowledgeAskPlaceholder => 'Cosa ho scritto sull\'onboarding?';

  @override
  String get knowledgeAskSubmit => 'Chiedi';

  @override
  String get knowledgeAskBusy => 'Ricerca…';

  @override
  String get knowledgeAskAnswerHeading => 'Risposta';

  @override
  String get knowledgeAskEmptyAnswer =>
      'Nessuna risposta. Controlla Impostazioni — attiva la conoscenza del vault e ricostruisci l\'indice.';

  @override
  String get knowledgeAskContinueEnvoyAi => 'Apri in EnvoyAI';

  @override
  String get knowledgeAskEnvoyAiHint =>
      'Per conversazioni multi-turno con strumenti, continua in EnvoyAI.';

  @override
  String get knowledgeLibraryHeading => 'I tuoi file';

  @override
  String get knowledgeLibraryCaption =>
      'Note, documenti e ciò che hai pubblicato.';

  @override
  String get knowledgeEmbedGateTitleNeeded => 'Modello di embedding richiesto';

  @override
  String get knowledgeEmbedGateTitleDownloading =>
      'Download del modello di embedding…';

  @override
  String get knowledgeEmbedGateTitleError =>
      'Configurazione embedding non riuscita';

  @override
  String get knowledgeEmbedGateBodyNeeded =>
      'La ricerca conoscenza richiede un modello di embedding locale sul nodo di casa. Il download si avvia automaticamente all\'apertura dell\'app — Esplora resta indisponibile fino al termine. Puoi anche avviare o riprovare da qui.';

  @override
  String get knowledgeEmbedGateBodyDownloading =>
      'Download in corso sul nodo di casa (avviato con l\'app). Puoi uscire da questa schermata; la conoscenza si sblocca quando l\'embedder è pronto.';

  @override
  String get knowledgeEmbedGateBodyError =>
      'Runtime o modello di embedding non installabile sul nodo di casa. Riprova il download, o correggi la configurazione nell\'app desktop.';

  @override
  String get knowledgeEmbedGateDownload => 'Scarica sul nodo di casa';

  @override
  String get knowledgeEmbedGateDownloading => 'Download in corso…';

  @override
  String get knowledgeEmbedGateRetry => 'Riprova download';

  @override
  String get knowledgeEmbedGateOpenSetup => 'Apri Impostazioni';

  @override
  String get knowledgeEmbedGateBackgroundHint =>
      'Puoi continuare a usare le altre parti dell\'app mentre l\'operazione si completa.';

  @override
  String get knowledgeEmbedGateStripNeeded =>
      'Conoscenza non disponibile — modello di embedding non installato sul nodo di casa';

  @override
  String get knowledgeEmbedGateStripDownloading =>
      'Conoscenza non disponibile — download del modello di embedding sul nodo di casa';

  @override
  String get knowledgeEmbedGateStripError =>
      'Conoscenza non disponibile — configurazione embedding fallita sul nodo di casa';

  @override
  String get knowledgeEmbedGateDownloadStarted =>
      'Download embedding avviato sul nodo di casa';

  @override
  String get knowledgeEmbedGateBlockedToast =>
      'Completa la configurazione dell’embedding prima di chiedere al vault.';

  @override
  String get knowledgeEmbedGatePhaseDetecting => 'Rilevamento piattaforma…';

  @override
  String get knowledgeEmbedGatePhaseDownloadingRuntime =>
      'Download del runtime llama.cpp…';

  @override
  String get knowledgeEmbedGatePhaseExtracting => 'Estrazione del runtime…';

  @override
  String get knowledgeEmbedGatePhaseDownloadingModel =>
      'Download del modello di embedding…';

  @override
  String get knowledgeEmbedGatePhaseStarting => 'Avvio dell’embedder…';

  @override
  String get knowledgeEmbedGatePhaseDownloading => 'Download…';

  @override
  String get knowledgeEmbedGateStepsAria =>
      'Passaggi di installazione embedding';

  @override
  String get knowledgePluginsLede =>
      'Connettori opzionali. Notion richiede un URL MCP — non l\'app Notion.';

  @override
  String get knowledgePluginsObsidianTitle => 'Obsidian';

  @override
  String get knowledgePluginsObsidianDesc =>
      'Arricchisci le note del vault. App desktop opzionale.';

  @override
  String get knowledgePluginsNotionTitle => 'Notion (via MCP)';

  @override
  String get knowledgePluginsNotionDesc =>
      'Cerca e sfoglia via MCP. Errore soft senza URL.';

  @override
  String get knowledgePluginsMcpUrl => 'URL server MCP';

  @override
  String get knowledgePluginsMcpTool => 'Nome dello strumento di ricerca';

  @override
  String get knowledgePluginsSyncNow => 'Sincronizza ora';

  @override
  String get knowledgePluginsLinkedVaultLabel =>
      'Percorsi del vault Obsidian collegato';

  @override
  String get knowledgePluginsLinkedVaultHint => '/percorso/di/ObsidianVault';

  @override
  String get knowledgePluginsLinkedVaultEmpty =>
      'Nessun vault collegato per ora.';

  @override
  String get knowledgePluginsLinkedVaultRemove => 'Rimuovi';

  @override
  String get knowledgePluginsLinkedVaultAdd => 'Aggiungi cartella vault…';

  @override
  String get knowledgePluginsLinkedVaultPickTitle =>
      'Scegli cartella del vault Obsidian';

  @override
  String get knowledgePluginsLinkedVaultHelper =>
      'I vault di Obsidian su questo computer di casa vengono collegati automaticamente. Rimuovi una riga per scollegare (non si ricollegherà automaticamente). Aggiungi cartella vault… per altri.';

  @override
  String get knowledgePluginsOpenObsidian => 'Apri Obsidian';

  @override
  String get knowledgePluginsOpenNotion => 'Apri Notion';

  @override
  String get knowledgePluginsOpeningApp => 'Apertura…';

  @override
  String get knowledgePluginsOpenAppFailed =>
      'Impossibile aprire l\'app su questo computer.';

  @override
  String get knowledgePluginsOpenedWebsite =>
      'App non installata in locale — aperto il sito ufficiale sul nodo di casa.';

  @override
  String get knowledgePluginsDownloadObsidian => 'Scarica Obsidian';

  @override
  String get knowledgePluginsDownloadNotion => 'Scarica Notion';

  @override
  String get knowledgePluginsLinkedVaultAutoOne =>
      'Vault Obsidian collegato trovato su questo computer.';

  @override
  String knowledgePluginsLinkedVaultAutoMany(int count) {
    return '$count vault Obsidian collegati trovati su questo computer.';
  }

  @override
  String get knowledgeHubImportObsidianAll => 'Importa tutti i collegati';

  @override
  String get knowledgeHubImportNotionVisible => 'Importa le carte visibili';

  @override
  String get knowledgeHubExportToObsidian => 'Esporta in Obsidian';

  @override
  String get knowledgeHubExportToNotion => 'Esporta in Notion/MCP';

  @override
  String knowledgeHubImportObsidianOk(int count) {
    return '$count nota/e Obsidian importata/e';
  }

  @override
  String knowledgeHubImportNotionOk(int count) {
    return '$count nota/e Notion/MCP importata/e';
  }

  @override
  String knowledgeHubExportObsidianOk(int count) {
    return '$count nota/e esportata/e in Obsidian';
  }

  @override
  String knowledgeHubExportNotionOk(int count) {
    return '$count nota/e esportata/e via MCP';
  }

  @override
  String get knowledgeHubImportFailed => 'Importazione non riuscita';

  @override
  String get knowledgeHubExportFailed => 'Esportazione non riuscita';

  @override
  String get knowledgeHubImportMcpEmpty =>
      'Nessuna carta MCP attiva da importare — aggiorna prima Esplora';

  @override
  String get knowledgeHubExportEmpty =>
      'Nessuna nota Markdown del vault da esportare';

  @override
  String get knowledgeHubShareVaultOnly =>
      'La condivisione funziona solo per i file del vault — importa prima';

  @override
  String knowledgeHubMcpListError(String error) {
    return 'Elenco MCP: $error';
  }

  @override
  String get knowledgeSetupHint =>
      'Stato indice e recupero. I modelli di chat restano in Io → Modello IA.';

  @override
  String get knowledgeSetupEmbeddingHint =>
      'Embedding per la ricerca nel vault. Senza modello resta disponibile la ricerca per parole chiave.';

  @override
  String get knowledgeSetupEnabled => 'Attiva conoscenza del vault';

  @override
  String get knowledgeSetupStatusHint =>
      'Tocca Ricostruisci per aggiornare l\'indice vettoriale.';

  @override
  String get knowledgeSetupReindex => 'Ricostruisci indice';

  @override
  String get knowledgeSetupReindexDone => 'Reindicizzazione avviata';

  @override
  String get knowledgeSetupReindexConfirm =>
      'Ricostruire l\'indice vettoriale del vault sul nodo di casa?';

  @override
  String get knowledgeSetupTestEmbedding => 'Testa embedding';

  @override
  String get knowledgeSetupTestEmbeddingBusy => 'Test…';

  @override
  String knowledgeSetupTestEmbeddingOk(int dimensions, int latencyMs) {
    return 'Embedding completato — $dimensions dimensioni in $latencyMs ms';
  }

  @override
  String knowledgeSetupTestEmbeddingFail(String error) {
    return 'Embedding non riuscito: $error';
  }

  @override
  String get knowledgeSetupRagMode => 'Modalità di recupero';

  @override
  String get knowledgeSetupRagHybrid => 'Ibrido';

  @override
  String get knowledgeSetupRagVector => 'Vettoriale';

  @override
  String get knowledgeSetupRagLexical => 'Lessicale';

  @override
  String get knowledgeSetupSnippetLimit => 'Estratti del vault per risposta';

  @override
  String knowledgeBrowseIndexIndexingProgress(int processed, int total) {
    return 'Indicizzazione $processed/$total…';
  }

  @override
  String get knowledgeHubOpenPlugins => 'Apri Plugin';

  @override
  String get knowledgeNoteNewTitle => 'Nuova nota';

  @override
  String get knowledgeNoteEditTitle => 'Modifica nota';

  @override
  String get knowledgeNoteFilename => 'Nome file';

  @override
  String get knowledgeNoteFilenameRequired =>
      'Inserisci un nome file per la nota';

  @override
  String get knowledgeNoteContent => 'Markdown';

  @override
  String get knowledgeNoteSensitivity => 'Visibilità';

  @override
  String get knowledgeNotePrivate => 'Privato';

  @override
  String get knowledgeNoteFriends => 'Amici';

  @override
  String get knowledgeNotePublished => 'Pubblicato';

  @override
  String get knowledgeNoteAlsoBlog => 'Pubblica anche come blog';

  @override
  String get knowledgeFilePreview => 'Anteprima';

  @override
  String get knowledgeFileOpenOnHome => 'Apri sul computer di casa';

  @override
  String get knowledgeFileOpenedOnHome => 'Aperto sul computer di casa';

  @override
  String get knowledgeFilePublish => 'Pubblica';

  @override
  String get knowledgeFileMakePrivate => 'Rendi privato';

  @override
  String get knowledgeBrowseImportAndPublish => 'Importa e pubblica';

  @override
  String get knowledgeBrowsePublishImportOnly => 'Pubblica solo l’import';

  @override
  String get knowledgeBrowsePublishImportNoDoc =>
      'Importato — pubblicazione saltata senza ID documento.';

  @override
  String get knowledgeBrowseImportedAndPublished => 'Importato e pubblicato.';

  @override
  String get knowledgeBrowsePublishImportHint =>
      'Dopo l’import, puoi pubblicare per i contatti.';

  @override
  String get knowledgeFileMore => 'Altre azioni';

  @override
  String get knowledgeFileConvert => 'Converti in nota Markdown';

  @override
  String knowledgeFileConvertOk(String path) {
    return 'Nota Markdown salvata: $path';
  }

  @override
  String get knowledgeFileConvertFailed =>
      'Conversione in Markdown non riuscita';

  @override
  String get knowledgeFileDeleteTitle => 'Eliminare il file?';

  @override
  String knowledgeFileDeleteBody(String title) {
    return 'Eliminare «$title» dal vault di casa?';
  }

  @override
  String get knowledgeFileDeleteConfirm => 'Elimina';

  @override
  String get meKnowledge => 'Impostazioni conoscenza';

  @override
  String get meKnowledgeHint => 'Indice e recupero per le domande al vault';

  @override
  String get meKnowledgePlugins => 'Plugin conoscenza';

  @override
  String get meKnowledgePluginsHint => 'Collegamento Obsidian e Notion/MCP';

  @override
  String get knowledgeBrowseFilterAll => 'Tutto';

  @override
  String get knowledgeBrowseFiltersLabel => 'MOSTRA';

  @override
  String get knowledgeBrowseFilterNotes => 'Note';

  @override
  String get knowledgeBrowseFilterObsidian => 'Obsidian';

  @override
  String get knowledgeBrowseFilterNotion => 'Notion';

  @override
  String get knowledgeBrowseFilterBlog => 'Blog';

  @override
  String get knowledgeBrowseFilterDocuments => 'Documenti';

  @override
  String get knowledgeBrowseFilterPublished => 'Pubblicato';

  @override
  String knowledgeBrowseIndexReady(int count) {
    return '$count indicizzato/i';
  }

  @override
  String knowledgeBrowseIndexReadyLinked(int count, int linked) {
    return '$count indicizzato/i · $linked Obsidian collegato/i';
  }

  @override
  String get knowledgeBrowseIndexIndexing => 'Indicizzazione…';

  @override
  String get knowledgeBrowseIndexEmpty => 'Indice vuoto';

  @override
  String get knowledgeBrowseIndexChipHint =>
      'Apri Conoscenza → Impostazioni per gestire l\'indice.';

  @override
  String get contentNewPost => 'Nuovo post';

  @override
  String get chatsTitle => 'Chat';

  @override
  String get chatsEmpty => 'Nessuna conversazione';

  @override
  String get chatsEmptyHint => 'Associa il nodo di casa per iniziare.';

  @override
  String get chatsSearchHint => 'Cerca chat…';

  @override
  String get pairingScanTitle => 'Scansiona QR';

  @override
  String get pairingConfirmTitle => 'Conferma associazione';

  @override
  String get pairingFamilyInvite => 'Invito famiglia';

  @override
  String get pairingOwnerPair => 'Associazione proprietario';

  @override
  String get engagementLike => 'Mi piace';

  @override
  String get engagementUnlike => 'Non mi piace più';

  @override
  String get engagementComment => 'Commenta';

  @override
  String get engagementRemoveComment => 'Rimuovere il commento?';

  @override
  String get engagementRemove => 'Rimuovi';

  @override
  String get feedDelete => 'Elimina';

  @override
  String get blogDelete => 'Elimina';

  @override
  String get blogTitle => 'Blog';

  @override
  String get blogEmpty => 'Nessun post. Scrivi il tuo primo articolo.';

  @override
  String get blogHint => 'Post più lunghi pubblicati sulla mesh.';

  @override
  String get feedTitle => 'Bacheca';

  @override
  String get feedComposeTitle => 'Nuovo post feed';

  @override
  String get commonBack => 'Indietro';

  @override
  String get commonAccept => 'Accetta';

  @override
  String get commonDecline => 'Rifiuta';

  @override
  String get commonDismiss => 'Ignora';

  @override
  String get commonOpen => 'Apri';

  @override
  String get commonRefresh => 'Aggiorna';

  @override
  String get commonEdit => 'Modifica';

  @override
  String get commonPost => 'Pubblica';

  @override
  String get commonPosting => 'Pubblicazione…';

  @override
  String get commonPublish => 'Pubblica';

  @override
  String get commonShare => 'Condividi';

  @override
  String get commonSend => 'Invia';

  @override
  String get commonClear => 'Cancella';

  @override
  String get commonInvite => 'Invita';

  @override
  String get commonJoin => 'Unisciti';

  @override
  String get commonYou => 'Tu';

  @override
  String get commonUnknown => 'Sconosciuto';

  @override
  String get commonCopied => 'Copiato negli appunti';

  @override
  String get commonNotConnectedHome => 'Non connesso al nodo di casa';

  @override
  String get commonSaving => 'Salvataggio…';

  @override
  String get commonGenerating => 'Generazione…';

  @override
  String get commonHide => 'Nascondi';

  @override
  String get commonAdd => 'Aggiungi';

  @override
  String get commonRemove => 'Rimuovi';

  @override
  String get commonSearch => 'Cerca';

  @override
  String get connOffline => 'Offline';

  @override
  String get connDirect => 'Diretto';

  @override
  String get connP2p => 'P2P';

  @override
  String get connRelay => 'Relay';

  @override
  String get connLanDirect => 'LAN (diretto)';

  @override
  String get connPublicDirect => 'IP pubblico (diretto)';

  @override
  String get connRelayWs => 'WebSocket relay';

  @override
  String get connTooltipDirect => 'Connessione diretta';

  @override
  String get connTooltipConnecting => 'Connessione…';

  @override
  String get connTooltipOffline => 'Non connesso';

  @override
  String get connTooltipError => 'Errore di connessione';

  @override
  String get homeErrorUnauthorized =>
      'Session expired — scan the home QR again.';

  @override
  String get homeErrorTransport =>
      'Can\'t reach your home computer. Try the same Wi‑Fi, or check that the home app is running.';

  @override
  String get homeErrorNoCandidates =>
      'No way to reach home yet. Add a public address, or open the home app on the same network.';

  @override
  String get homeErrorOffline =>
      'You\'re offline. Reconnect when you have network again.';

  @override
  String get homeErrorGeneric =>
      'Couldn\'t connect to home. Try again in a moment.';

  @override
  String get homeOfflineBannerTitle => 'Home is unreachable';

  @override
  String get homeOfflineBannerSubtitle => 'Tap for details and reconnect';

  @override
  String get homeOfflineBannerReconnecting => 'Reconnecting to home…';

  @override
  String get meHomeFiles => 'Home files';

  @override
  String get meHomeFilesHint => 'Browse files on your home computer';

  @override
  String get meSectionDailyTools => 'Daily tools';

  @override
  String get meSectionHomeAi => 'Home & AI';

  @override
  String get meSectionAccount => 'Account';

  @override
  String get meOwnerProfileHint => 'Owner · full home tools';

  @override
  String get meCodingMovedTip =>
      'Coding moved here from the bottom bar. Open it anytime from Me.';

  @override
  String get meCodingMovedTipDismiss => 'Got it';

  @override
  String get meThemeLight => 'Light';

  @override
  String get meThemeDark => 'Dark';

  @override
  String get meThemeSystem => 'System';

  @override
  String get meThemeTitle => 'Appearance';

  @override
  String codingNotReadySummary(int count) {
    return '$count more agents aren’t ready on this computer.';
  }

  @override
  String get codingOpenCodingTools => 'Open Coding tools';

  @override
  String get codingGatedFamilyHint =>
      'Ask the home owner to turn on Coding for your profile in Family settings.';

  @override
  String get knowledgeEmptyTitle => 'No knowledge yet';

  @override
  String get knowledgeEmptyBody =>
      'Notes and library items from your home node appear here. Create a note to get started.';

  @override
  String get knowledgeEmptyCta => 'New note';

  @override
  String get termEmptyTitle => 'No terminals yet';

  @override
  String get termEmptyBody =>
      'Open a shell on your home computer from here. Coding agents live under Me → Coding.';

  @override
  String get termEmptyCta => 'New terminal';

  @override
  String get inboxIntroApprove => 'Approve';

  @override
  String get inboxIntroDecline => 'Decline';

  @override
  String get inboxIntroEmptyReal => 'No intro proposals waiting.';

  @override
  String get inboxIntroApproveFailed =>
      'Couldn\'t approve that intro. Try again.';

  @override
  String get inboxIntroHelloFailed =>
      'Intro approved, but the hello message didn\'t send. Try Say Hello from Explore.';

  @override
  String get inboxIntroDeclineFailed =>
      'Couldn\'t decline that intro. Try again.';

  @override
  String get chatsSectionAi => 'IA';

  @override
  String get chatsSectionCoding => 'Coding';

  @override
  String get chatsCodingPi => 'Pi';

  @override
  String get chatsCodingPiHint => 'Agente di coding (terminale)';

  @override
  String get chatsCodingEh => 'Envoy';

  @override
  String get chatsCodingEhHint => 'Agente di coding (chat)';

  @override
  String get chatsEhNew => 'Nuova chat di coding';

  @override
  String get chatsEhRemoveTitle => 'Rimuovere la chat di coding?';

  @override
  String chatsEhRemoveBody(String name) {
    return 'Rimuovere “$name” dall’elenco Coding? La cronologia sul nodo home verrà eliminata.';
  }

  @override
  String get chatsEhThinking => 'Envoy sta pensando…';

  @override
  String get chatsEhPromptHint =>
      'Chiedi a Envoy di programmare, rifattorizzare o spiegare…';

  @override
  String get chatsSectionFamily => 'Famiglia';

  @override
  String get chatsSectionContacts => 'Contatti';

  @override
  String get chatsSectionHomeContacts => 'Contatti Casa';

  @override
  String get chatsSectionPhoneContacts => 'Su questo telefono';

  @override
  String get chatsSectionGroups => 'Gruppi';

  @override
  String get chatsSectionTerminals => 'Terminali';

  @override
  String get chatsFabNew => 'Nuovo';

  @override
  String get chatsCreateBot => 'Crea Bot';

  @override
  String get chatsCreateBotHint => 'Personaggio IA sul nodo di casa';

  @override
  String get chatsNewPi => 'Nuovo Pi';

  @override
  String get chatsNewPiHint => 'Avvia terminale Pi';

  @override
  String get chatsNewEnvoy => 'Nuovo Envoy';

  @override
  String get chatsNewEnvoyHint => 'Avvia Envoy Harness TUI';

  @override
  String get ehChooseProjectTitle => 'Scegli la cartella progetto Envoy';

  @override
  String get ehChangeProjectTitle => 'Cambia la cartella progetto Envoy';

  @override
  String get ehChooseProjectDesc =>
      'Envoy lavora in questa cartella (legge AGENTS.md, modifica file, esegue shell).';

  @override
  String get ehStartWithProject => 'Avvia';

  @override
  String get ehRestartWithProject => 'Riavvia Envoy qui';

  @override
  String get ehEnsuringTerminal => 'Avvio Envoy TUI…';

  @override
  String get ehPermissionTitle => 'Autorizzazione strumento';

  @override
  String get ehPermissionAllow => 'Consenti';

  @override
  String get ehPermissionDeny => 'Nega';

  @override
  String get ehQuestionTitle => 'Envoy ha bisogno del tuo input';

  @override
  String get ehRecommended => 'Consigliato';

  @override
  String get ehSlashWhileBusy => 'Termina o /cancel il turn corrente prima.';

  @override
  String get ehChatReset => 'Avviata una nuova chat per questo progetto.';

  @override
  String get ehTurnCancelled => 'Turn annullato.';

  @override
  String get ehStatusRefreshed => 'Stato aggiornato.';

  @override
  String get ehNoPeers => 'Nessun cluster peer configurato.';

  @override
  String get ehSearchUsage =>
      'Uso: /search <termine> — cerca in questa conversazione.';

  @override
  String ehSearchNoMatches(String term) {
    return 'Nessuna corrispondenza per “$term”.';
  }

  @override
  String ehModelShow(String model) {
    return 'Modello attivo: $model';
  }

  @override
  String get ehModelUnknown =>
      'Nessun modello configurato — impostalo in Impostazioni → IA.';

  @override
  String ehProjectCurrent(String path) {
    return 'Cartella progetto: $path';
  }

  @override
  String get ehProjectUnset =>
      'Nessuna cartella progetto — usa /cd <percorso>.';

  @override
  String ehProjectSet(String path) {
    return 'Cartella progetto → $path';
  }

  @override
  String get ehProjectSetUnknown => 'Cartella progetto aggiornata.';

  @override
  String ehProjectSetFailed(String error) {
    return 'Impostazione cartella progetto non riuscita: $error';
  }

  @override
  String get ehConfigureModel => 'Configura un modello in Impostazioni → IA.';

  @override
  String get ehNotReady => 'envoy-harness non è pronto.';

  @override
  String get termQuickHelp => '/help';

  @override
  String get termQuickCancel => '/cancel';

  @override
  String get chatsNewTerminal => 'Nuovo terminale';

  @override
  String get chatsNewTerminalHint => 'Apri una shell sul nodo di casa';

  @override
  String get chatsNewGroup => 'Nuova chat di gruppo';

  @override
  String get chatsNewGroupHint => 'Gruppo mesh con contatti collegati';

  @override
  String get chatsNewFamilyGroup => 'Nuovo gruppo famiglia';

  @override
  String get chatsNewFamilyGroupHint =>
      'Gruppo locale con membri della famiglia';

  @override
  String get chatsDeleteBotTitle => 'Eliminare il Bot?';

  @override
  String chatsDeleteBotBody(String name) {
    return 'Rimuovere \"$name\" dal nodo di casa? Non è reversibile.';
  }

  @override
  String get chatsBotOptions => 'Opzioni Bot';

  @override
  String get chatsEditBot => 'Modifica Bot';

  @override
  String get chatsBotNameRequired => 'Il nome del Bot è obbligatorio';

  @override
  String get chatsBotPromptRequired =>
      'Personalità / prompt di sistema obbligatorio';

  @override
  String get chatsBotName => 'Nome Bot';

  @override
  String get chatsBotNameHint => 'es. Luna la bibliotecaria';

  @override
  String get chatsBotPrompt => 'Personalità / prompt di sistema';

  @override
  String get chatsBotPromptHint =>
      'Scrivi come il personaggio («Sei…»). Evita «Luna è…» o «Sono un\'IA…». Riformulato al salvataggio.';

  @override
  String get chatsBotDesc => 'Breve descrizione (facoltativo)';

  @override
  String get chatsBotDescHint =>
      'Una riga per l\'elenco chat. Lascia vuoto per auto-compilare dalla personalità.';

  @override
  String get chatsAvatarColor => 'Colore avatar';

  @override
  String get chatsShellHint => 'Shell (es. zsh, bash)';

  @override
  String get chatsCwdHint => 'Directory di lavoro (facoltativo)';

  @override
  String get chatsPiTitle => 'Avvia Pi';

  @override
  String get chatsPiBody =>
      'Scegli una cartella progetto sul computer di casa per aprire il terminale Pi.';

  @override
  String get chatsPiFolder => 'Cartella progetto';

  @override
  String get chatsPiFolderHint => '/Users/tu/progetto';

  @override
  String get chatsPiFolderRequired =>
      'Inserisci il percorso della cartella progetto.';

  @override
  String get chatsGroupName => 'Nome gruppo';

  @override
  String get chatsNoFamilyMembers => 'Nessun altro membro della famiglia.';

  @override
  String get chatVoiceCall => 'Chiamata vocale';

  @override
  String get chatVideoCall => 'Videochiamata';

  @override
  String get chatPublishedContent => 'Contenuti pubblicati';

  @override
  String get chatClearThread => 'Cancella thread';

  @override
  String get chatClearThreadTitle => 'Cancellare il thread?';

  @override
  String get chatClearThreadBody =>
      'Tutti i messaggi in questo thread verranno eliminati.';

  @override
  String get chatAiManual => 'Manuale';

  @override
  String get chatAiAssistant => 'Assistente';

  @override
  String get chatAiAuto => 'Auto';

  @override
  String get chatAiManualTooltip => 'Manuale: scrivi tu stesso';

  @override
  String get chatAiAssistantTooltip => 'Assistente: l\'IA suggerisce bozze';

  @override
  String get chatAiAutoTooltip =>
      'Risposta automatica: l\'IA risponde automaticamente';

  @override
  String get chatAgentMode => 'Agente';

  @override
  String get chatAgentModeOffTooltip =>
      'Modalità Agente disattivata — l\'assistente usa solo conoscenza pubblica';

  @override
  String get chatAgentModeOnTooltip =>
      'Modalità Agente attiva — OpenClaw può usare file locali, conoscenza privata e strumenti';

  @override
  String get chatAgentModeConfirmTitle =>
      'Attivare la modalità Agente per questa chat?';

  @override
  String get chatAgentModeConfirmBody =>
      'La modalità Agente usa EnvoyAI/OpenClaw e può leggere file locali, conoscenza privata ed eseguire strumenti sul nodo di casa. Attivala solo per contatti di cui ti fidi completamente.';

  @override
  String get chatAgentModeConfirmEnable => 'Attiva modalità Agente';

  @override
  String get chatSuggestedReply => 'Risposta suggerita';

  @override
  String get chatSuggestedReplyUse => 'Usa';

  @override
  String get chatSuggestedReplyDismiss => 'Ignora';

  @override
  String get chatDeleteMessageTitle => 'Eliminare il messaggio?';

  @override
  String get chatNoMessages => 'Nessun messaggio';

  @override
  String get chatTypeMessage => 'Scrivi un messaggio…';

  @override
  String get chatRecordVoice => 'Registra nota vocale';

  @override
  String get chatStopRecording => 'Interrompi registrazione';

  @override
  String get chatInviteToGroup => 'Invita al gruppo';

  @override
  String get chatNoContactsInvite => 'Nessun contatto da invitare.';

  @override
  String chatInvitedSnack(String name) {
    return '$name invitato';
  }

  @override
  String get chatVoiceSending => 'Invio nota vocale…';

  @override
  String get chatVoiceSent => 'Nota vocale inviata';

  @override
  String get chatVoiceRecording => 'Registrazione';

  @override
  String get chatVoiceReady => 'Pronta per l\'invio';

  @override
  String get chatVoiceCancel => 'Annulla';

  @override
  String get chatVoiceSend => 'Invia';

  @override
  String get chatVoiceSendHint => 'Invia per completare · Annulla per scartare';

  @override
  String get chatVoiceReadyHint =>
      'Invio non riuscito · Tocca Invia per riprovare · Annulla per scartare';

  @override
  String get chatVoiceSendFailed => 'Invio nota vocale non riuscito';

  @override
  String get chatSentFile => 'File inviato';

  @override
  String get chatSentVoice => 'Messaggio vocale inviato';

  @override
  String get chatDeliverySent => 'Inviato';

  @override
  String get chatDeliveryDelivered => 'Consegnato';

  @override
  String get chatDeliveryFailed => 'Non consegnato';

  @override
  String get chatMicDenied => 'Permesso microfono negato';

  @override
  String get chatRecordFailed => 'Avvio registrazione non riuscito';

  @override
  String get chatCallFailed => 'Avvio chiamata non riuscito';

  @override
  String get chatAiDisabled =>
      'Modello IA disabilitato. Abilita un provider in Impostazioni → IA.';

  @override
  String get chatAiDisabledFamily =>
      'IA non disponibile per questo profilo famiglia.';

  @override
  String get inboxPublishedUpdates => 'Aggiornamenti pubblicati';

  @override
  String get inboxPublishedEmpty =>
      'Nessuna notifica di pubblicazione. Quando un contatto collegato pubblica contenuti web, compariranno qui.';

  @override
  String get inboxPendingIntros => 'Presentazioni in sospeso';

  @override
  String get inboxPendingEmpty => 'Nessuna presentazione in sospeso';

  @override
  String get inboxWantsToConnect => 'Vuole connettersi';

  @override
  String get pairingInvalidQr => 'Codice QR di associazione non valido';

  @override
  String get pairingPasteUri => 'Oppure incolla URI di associazione';

  @override
  String get pairingUriHint => 'envoy://pair?… o envoy://invite?…';

  @override
  String get pairingNeedHomeHint =>
      'Configuri la tua casa? Installa prima EnvoyMesh su un Mac o PC Windows, poi scansiona il QR. Entri in famiglia? Scansiona il loro invito — nessuna installazione sul PC necessaria.';

  @override
  String get pairRequiredBody =>
      'EnvoyGo è il compagno mobile del tuo computer: chat, contenuti, file, terminale, conoscenza e IA girano lì. Installa EnvoyMesh su Mac o PC Windows e scansiona il QR, oppure unisciti a una casa famiglia con il suo invito (nessuna installazione su PC).';

  @override
  String get pairingDownloadEnvoyMesh => 'Download EnvoyMesh per computer';

  @override
  String get pairingJoinFamily => 'Unisciti alla famiglia';

  @override
  String pairingConnectTo(String name) {
    return 'Connettersi a $name?';
  }

  @override
  String pairingWelcomeFamily(String name) {
    return 'Benvenuto nella famiglia $name!';
  }

  @override
  String get pairingImNew => 'Sono nuovo';

  @override
  String get pairingImBack => 'Sono di ritorno';

  @override
  String get pairingDisplayNameOptional => 'Nome visualizzato (facoltativo)';

  @override
  String get pairingYourName => 'Il tuo nome';

  @override
  String get pairingAvatarColor => 'Colore avatar';

  @override
  String get pairingOwnerNameHint =>
      'Mostrato come nome profilo proprietario su questo nodo';

  @override
  String get pairingCopyError => 'Errore di copia';

  @override
  String get pairingRetryMembers => 'Riprova a caricare i membri';

  @override
  String get pairingWhoAreYou => 'Chi sei?';

  @override
  String get pairingAlreadyOnHome => 'Già in questa casa';

  @override
  String get pairingSelectProfile => 'Seleziona il tuo profilo';

  @override
  String get pairingNoMembersFirst =>
      'Nessun membro della famiglia — sarai il primo.';

  @override
  String get pairingNoExistingProfiles =>
      'Nessun profilo famiglia esistente. Passa a «Sono nuovo» per crearne uno.';

  @override
  String get pairingNameRequired => 'Inserisci il tuo nome';

  @override
  String get pairingSelectRequired => 'Seleziona il tuo profilo';

  @override
  String get pairingLanAvailable => 'LAN: disponibile';

  @override
  String get pairingRelayAvailable => 'Relay: disponibile';

  @override
  String pairingPeer(String peer) {
    return 'Peer: $peer';
  }

  @override
  String get pairingNameHintDad => 'es. Papà';

  @override
  String get pairingNameHintMom => 'es. Mamma, Alex';

  @override
  String get pairingChooseUniqueName => 'Scegli un nome non già usato sotto.';

  @override
  String get pairingSameNameHint =>
      'Usa lo stesso nome creato sul primo telefono.';

  @override
  String get pairingTapIfSecondPhone =>
      'Tocca un nome se questo è il secondo telefono (Sono di ritorno).';

  @override
  String get feedEmptyTitle => 'La tua cerchia è tranquilla';

  @override
  String get feedEmptyHint =>
      'Nessun post. Condividi un aggiornamento con i contatti collegati.';

  @override
  String get feedHint => 'Aggiornamenti da te e dai contatti collegati.';

  @override
  String get feedDeleteTitle => 'Eliminare il post?';

  @override
  String get feedDeleteBody => 'Non è reversibile.';

  @override
  String get blogPairHint =>
      'Associa un nodo di casa per scrivere e gestire post Blog.';

  @override
  String get blogConnectHint =>
      'Connettiti a un nodo di casa per gestire il Blog.';

  @override
  String get blogDeleteTitle => 'Eliminare il post?';

  @override
  String blogDeleteBody(String title) {
    return 'Eliminare \"$title\"? Non è reversibile.';
  }

  @override
  String get feedWhatsOnMind => 'A cosa stai pensando?';

  @override
  String get feedShareHint =>
      'Condividi un aggiornamento con i contatti collegati…';

  @override
  String get feedPhotos => 'Foto';

  @override
  String get feedVisibility => 'Visibilità';

  @override
  String get feedVisBonded => 'Contatti collegati';

  @override
  String get feedVisSelected => 'Contatti selezionati';

  @override
  String get feedVisOnlyMe => 'Solo io';

  @override
  String get feedNeedTextOrPhoto => 'Aggiungi testo o almeno una foto';

  @override
  String get feedNeedContact => 'Seleziona almeno un contatto';

  @override
  String get feedSelectedHint =>
      'Solo questi contatti possono vedere questo post. Scegline almeno uno.';

  @override
  String get feedNoContacts =>
      'Nessun contatto collegato — aggiungine uno o scegli Collegati / Solo io.';

  @override
  String get feedAiDraft => 'Bozza IA';

  @override
  String get feedDiscard => 'Scarta';

  @override
  String get feedInsert => 'Inserisci';

  @override
  String get feedReplace => 'Sostituisci';

  @override
  String get peoplePairHint =>
      'Associa un nodo di casa per scoprire persone sulla mesh.';

  @override
  String get peopleConnectHint =>
      'Connettiti a un nodo di casa per scoprire persone.';

  @override
  String get peopleHint =>
      'Trova persone non collegate — apri il profilo o blog pubblico e saluta.';

  @override
  String get peopleTryTopic => 'Prova un argomento';

  @override
  String get peopleTopic => 'Argomento';

  @override
  String get peopleInterest => 'Interesse';

  @override
  String get peopleTopicHint => 'musica, coding, viaggi…';

  @override
  String get peopleInterestHint => 'fotografia, cucina, viaggi…';

  @override
  String get peopleOnMesh => 'Persone sulla mesh';

  @override
  String get peopleResults => 'Risultati';

  @override
  String get peopleEmpty => 'Nessuna persona da mostrare.';

  @override
  String get peopleProfile => 'Profilo';

  @override
  String get peopleBlog => 'Blog';

  @override
  String get peopleSayHello => 'Saluta';

  @override
  String get peopleHelloSent => 'Saluto inviato';

  @override
  String get peoplePendingHop => 'Raggiungibile a breve';

  @override
  String get peoplePendingHopHint =>
      'Questa persona è online, ma la connessione è ancora in preparazione. Riprova tra qualche secondo.';

  @override
  String get peopleEnterSearch =>
      'Inserisci un argomento o interesse per cercare.';

  @override
  String get peopleNoMatches => 'Nessuna corrispondenza per questa ricerca.';

  @override
  String get peopleNoneFound => 'Nessuna persona pubblica trovata sulla mesh.';

  @override
  String get peopleSearchReportHint =>
      'Ricerca effettuata nelle vicinanze, su Internet e tramite i relay.';

  @override
  String get peopleSearchRelayUnreachable =>
      'I relay non hanno risposto — la rete potrebbe bloccarli, oppure l\'altro dispositivo è offline.';

  @override
  String get peopleHelloMessage => 'Ciao — vorrei connettermi su Envoy.';

  @override
  String get peopleOpenLink => 'Apri link';

  @override
  String get filesPairHint =>
      'Associa un nodo di casa per gestire I miei file.';

  @override
  String get filesConnectHint =>
      'Connettiti a un nodo di casa per gestire i file.';

  @override
  String get filesSearchHint => 'Cerca nella libreria';

  @override
  String get filesVaultHint =>
      'Libreria Vault — allegati chat e foto profilo restano in chat / Profilo';

  @override
  String get filesEmpty => 'Nessun file nella libreria.';

  @override
  String filesImported(String name) {
    return 'Importato $name';
  }

  @override
  String filesImportFailed(String error) {
    return 'Importazione non riuscita: $error';
  }

  @override
  String filesPreviewFailed(String error) {
    return 'Anteprima non riuscita: $error';
  }

  @override
  String get filesNoContactsShare =>
      'Nessun contatto collegato con cui condividere';

  @override
  String get filesShareWith => 'Condividi con…';

  @override
  String get filesShareSent => 'Condivisione inviata';

  @override
  String filesShareFailed(String error) {
    return 'Condivisione non riuscita: $error';
  }

  @override
  String get filesImport => 'Importa';

  @override
  String filesPreviewUnavailable(String mime, int bytes) {
    return 'Anteprima non disponibile per $mime ($bytes byte).';
  }

  @override
  String publishedTitle(String name) {
    return 'Contenuti pubblicati — $name';
  }

  @override
  String get publishedPhotoWall => 'Muro foto';

  @override
  String get publishedFeed => 'Feed';

  @override
  String get engagementCommentHint => 'Scrivi un commento…';

  @override
  String get engagementRemoveCommentTooltip => 'Rimuovi commento';

  @override
  String get profileTitle => 'Profilo';

  @override
  String get profileMyTitle => 'Il mio profilo';

  @override
  String get profileUnnamed => 'Senza nome';

  @override
  String get profileRemovePhotoTitle => 'Rimuovere la foto?';

  @override
  String get profileNameRequired => 'Nome visualizzato o username obbligatorio';

  @override
  String get profileSaved => 'Profilo salvato';

  @override
  String get profilePhotoFromHome =>
      'La foto proviene dal profilo del nodo di casa';

  @override
  String get profileUsername => 'Username';

  @override
  String get profileBio => 'Bio';

  @override
  String get profileHobbiesHint => 'es. cucina, escursioni';

  @override
  String get profileKnowledgeHint => 'es. rete domestica';

  @override
  String get profileBioHint =>
      'Aggiungi una breve bio così i contatti ti riconoscono.';

  @override
  String get profilePhotos => 'Foto';

  @override
  String get profileNoPhotosYet => 'Nessuna foto — aggiungine una al muro';

  @override
  String get profileNoPhotosShared => 'Nessuna foto condivisa';

  @override
  String get profileLongPressRemove => 'Tieni premuta una foto per rimuoverla';

  @override
  String get contactsSearchHint => 'Cerca contatti…';

  @override
  String get contactsEmpty => 'Nessun contatto';

  @override
  String get contactsEmptyHint => 'I contatti collegati compariranno qui.';

  @override
  String get contactsChat => 'Chat';

  @override
  String get callIncoming => 'Chiamata vocale in arrivo';

  @override
  String get callConnected => 'Connesso';

  @override
  String get callConnecting => 'Connessione…';

  @override
  String get callDisconnected => 'Disconnesso';

  @override
  String get callSwitchCamera => 'Cambia fotocamera';

  @override
  String get authorPublish => 'Pubblica';

  @override
  String get authorType => 'Tipo';

  @override
  String get authorTypeProfile => 'Profilo';

  @override
  String get authorTypePhoto => 'Foto muro';

  @override
  String get authorTypeBlog => 'Post Blog';

  @override
  String get authorVisPublic => 'Pubblico';

  @override
  String get authorVisBonded => 'Collegato';

  @override
  String get authorVisPrivate => 'Privato';

  @override
  String get authorCaption => 'Didascalia';

  @override
  String get authorCaptionOptional => 'Didascalia (facoltativo)';

  @override
  String get authorBody => 'Corpo';

  @override
  String get authorBodyMarkdown => 'Corpo (Markdown)';

  @override
  String get authorTitle => 'Titolo';

  @override
  String get authorTitleRequired => 'Il titolo è obbligatorio';

  @override
  String get authorPickPhoto => 'Scegli prima una foto';

  @override
  String get authorChooseAvatar => 'Scegli avatar';

  @override
  String get authorChoosePhoto => 'Scegli foto';

  @override
  String get aiDraftButton => 'Bozza con IA';

  @override
  String get aiDraftEmphasize => 'Cosa enfatizzare? (facoltativo)';

  @override
  String get aiDraftEmphasizeHint => 'es. escursione del weekend con amici';

  @override
  String get aiDraftMode => 'Modalità';

  @override
  String get aiDraftTone => 'Tono';

  @override
  String get aiDraftRewrite => 'Riscrivi';

  @override
  String get aiDraftExpand => 'Espandi';

  @override
  String get aiDraftShorten => 'Accorcia';

  @override
  String get aiDraftGenerate => 'Genera';

  @override
  String get aiDraftNoModel =>
      'Nessun modello IA configurato sul nodo di casa.';

  @override
  String get aiDraftEmpty => 'Bozza vuota dal modello';

  @override
  String get aiDraftBio => 'Bozza bio';

  @override
  String get aiDraftBlog => 'Bozza post Blog';

  @override
  String get aiDraftFeed => 'Bozza aggiornamento Feed';

  @override
  String get aiDraftCaption => 'Bozza didascalia';

  @override
  String get settingsAiModelIntro =>
      'Provider cloud per l\'assistente del nodo di casa. Le modifiche si applicano al prossimo turno.';

  @override
  String settingsHomeUses(String mode) {
    return 'La casa usa $mode';
  }

  @override
  String get settingsEndpoint => 'Endpoint:';

  @override
  String get settingsModelLabel => 'Modello:';

  @override
  String get settingsEditOnSocial =>
      'Modifica questo provider nell\'UI Social del nodo di casa per opzioni avanzate.';

  @override
  String get settingsProvider => 'Provider';

  @override
  String get settingsEndpointUrl => 'URL endpoint';

  @override
  String get settingsModel => 'Modello';

  @override
  String get settingsCustomModel => 'Nome modello personalizzato';

  @override
  String get settingsApiKey => 'API key';

  @override
  String get settingsApiKeySaved => 'Una chiave è già salvata sul nodo di casa';

  @override
  String get settingsAiModelSaved => 'Modello IA salvato';

  @override
  String get settingsAiModelTestChat => 'Testa modello chat';

  @override
  String get settingsAiModelTestChatBusy => 'Test…';

  @override
  String settingsAiModelTestChatOk(String modelName, int latencyMs) {
    return 'Modello chat OK — $modelName in $latencyMs ms';
  }

  @override
  String settingsAiModelTestChatFail(String error) {
    return 'Modello chat non riuscito: $error';
  }

  @override
  String settingsSaveFailed(String error) {
    return 'Salvataggio non riuscito: $error';
  }

  @override
  String get settingsDefault => '(predefinito)';

  @override
  String get settingsAiEngineIntro =>
      'Scegli a quale agente esterno il nodo di casa inoltra i turni dell\'assistente.';

  @override
  String get settingsExternalAgent => 'Agente esterno';

  @override
  String get settingsWebhookUrl => 'URL Webhook';

  @override
  String get settingsHowToStart => 'Come avviare';

  @override
  String get settingsBuiltIntoHome => 'Integrato nel nodo di casa';

  @override
  String get settingsNoExtProcess =>
      'Nessun processo Ext Agent separato richiesto.';

  @override
  String get settingsBridgePort => 'Porta in ascolto Bridge';

  @override
  String get settingsBridgeEnabled => 'Bridge abilitato';

  @override
  String get settingsBridgeHint =>
      'Inoltra i turni dell\'assistente all\'agente esterno selezionato.';

  @override
  String get settingsOpenClawEnabled => 'OpenClaw abilitato';

  @override
  String get settingsOpenClawHint =>
      'Gateway OpenClaw integrato (EnvoyAI) al prossimo avvio del nodo.';

  @override
  String get settingsOpenClawUnavailable => 'Stato OpenClaw non disponibile';

  @override
  String settingsOpenClawStatus(String state) {
    return 'OpenClaw $state';
  }

  @override
  String settingsExtAgentStatus(String state) {
    return 'Agente Est $state';
  }

  @override
  String get settingsEnabled => 'abilitato';

  @override
  String get settingsDisabled => 'disabilitato';

  @override
  String get settingsAiEngineSaved => 'Motore IA salvato';

  @override
  String get settingsNotConnectedNode => 'Non connesso a un nodo di casa';

  @override
  String settingsPiState(String state) {
    return 'Stato: $state';
  }

  @override
  String get settingsPiBuiltIn => 'Strumenti di coding sul computer di casa';

  @override
  String get settingsPiLocalOnly =>
      'Envoy Harness è integrato per Coding e Ext Agent. Pi è opzionale se installi la CLI Pi sul computer di casa.';

  @override
  String get settingsPiEnabled => 'Abilita Pi';

  @override
  String get settingsPiCodingBackend => 'Motore attivo';

  @override
  String get settingsPiCodingBackendPi => 'Pi (CLI opzionale)';

  @override
  String get settingsPiCodingBackendEh => 'envoy-harness (ACP)';

  @override
  String get settingsPiCodingBackendHint =>
      'Quale motore riceve chat di coding e approvazioni. Non cancella l\'altro.';

  @override
  String get settingsPiCodingBackendSaved => 'Motore attivo aggiornato';

  @override
  String get settingsPiSectionTitle => 'Pi';

  @override
  String get settingsPiSectionHint =>
      'Opzionale se la CLI Pi è installata sul computer di casa — abilitazione e modello';

  @override
  String get settingsEhSectionTitle => 'Envoy Harness';

  @override
  String get settingsEhSectionHint =>
      'Gestisce la chat di coding ed è sempre in Terminal — auto-run (cartella progetto nella chat Envoy)';

  @override
  String get settingsEhAutoRunPolicy => 'Auto-run Envoy Harness';

  @override
  String get settingsEhAutoRunAlways => 'Conferma sempre';

  @override
  String get settingsEhAutoRunSafe => 'Conferma solo le distruttive';

  @override
  String get settingsEhAutoRunOff => 'Off — anteprima sempre';

  @override
  String get settingsEhAutoRunNever => 'Non chiedere mai (autorizza tutto)';

  @override
  String get settingsEhAutoRunSaved => 'Auto-run Envoy Harness aggiornato';

  @override
  String get settingsEhActiveBadge => 'attivo';

  @override
  String get settingsPiOverrideHint =>
      'Override modello Pi (facoltativo). Cancella per ereditare.';

  @override
  String get settingsPiModelName => 'Nome modello';

  @override
  String get settingsPiEndpoint => 'Endpoint';

  @override
  String get settingsPiLeaveBlankKey =>
      'Lascia vuoto per mantenere la chiave salvata';

  @override
  String get settingsPiSaveOverride => 'Salva override modello';

  @override
  String get settingsPiClearOverride =>
      'Cancella override (eredita modello IA)';

  @override
  String get settingsPiModelSaved => 'Modello Pi salvato';

  @override
  String get settingsPiModelRequired => 'Il nome del modello è obbligatorio';

  @override
  String get settingsPiInherits =>
      'Pi eredita le impostazioni modello EnvoyMesh';

  @override
  String settingsPiFailed(String error) {
    return 'Non riuscito: $error';
  }

  @override
  String settingsPiClearFailed(String error) {
    return 'Cancellazione non riuscita: $error';
  }

  @override
  String settingsPiProviderCustom(String provider) {
    return '$provider (personalizzato)';
  }

  @override
  String get aiEngineReadonlyHint =>
      'Entrambi i blocchi sono di sola lettura su mobile. Configura sul nodo di casa (Impostazioni → IA → Motore IA).';

  @override
  String get aiEngineBuiltInOpenClaw => 'OpenClaw integrato';

  @override
  String get aiEngineExtBridge => 'Bridge Agente esterno';

  @override
  String get aiEngineModeBoth => 'Integrato + Ext';

  @override
  String get aiEngineModeBuiltIn => 'Solo integrato';

  @override
  String get aiEngineModeExt => 'Solo Ext';

  @override
  String get aiEngineModeNone => 'Nessuno';

  @override
  String get aiEngineRunning => 'In esecuzione';

  @override
  String get aiEngineConfigured => 'Configurato (non in esecuzione)';

  @override
  String get aiEngineDisabled => 'Disabilitato';

  @override
  String get browserTitle => 'Browser';

  @override
  String get browserGo => 'Vai';

  @override
  String get browserBack => 'Indietro';

  @override
  String get browserForward => 'Avanti';

  @override
  String get browserReload => 'Ricarica';

  @override
  String get browserPairFirst =>
      'Non connesso al nodo di casa — associa e riconnetti prima.';

  @override
  String get browserIntegrityFailed =>
      'Controllo integrità contenuto non riuscito — rendering rifiutato';

  @override
  String browserDecodeImageFailed(String error) {
    return 'Decodifica immagine non riuscita: $error';
  }

  @override
  String get browserPhoto => 'Foto';

  @override
  String get browserPhotos => 'Foto';

  @override
  String get browserNoPhotos => 'Nessuna foto.';

  @override
  String get browserHint =>
      'Inserisci un URL envoy:// per navigare i contenuti di un contatto collegato.';

  @override
  String get extSwitchTitle => 'Cambia Ext Agent';

  @override
  String extSwitchTooltip(String name) {
    return 'Cambia Ext Agent ($name)';
  }

  @override
  String extNotRunningChat(String name) {
    return '$name non è in esecuzione — avvialo prima di chattare.';
  }

  @override
  String extSwitchFailed(String error) {
    return 'Cambio non riuscito: $error';
  }

  @override
  String extNotRunning(String name) {
    return '$name non è in esecuzione';
  }

  @override
  String get extChecking => 'Verifica…';

  @override
  String get extCheckAgain => 'Controlla di nuovo';

  @override
  String get audioLoading => 'Caricamento audio…';

  @override
  String get audioUnavailable => 'Audio non disponibile';

  @override
  String get audioVoiceNote => 'Nota vocale';

  @override
  String meLastAttempt(String time) {
    return 'Ultimo tentativo: $time';
  }

  @override
  String get meJustNow => 'proprio ora';

  @override
  String get mePublicIpLabel => 'Host (Tailscale, VPN o IP pubblico)';

  @override
  String get mePublicIpHint => 'es. 100.64.1.2 o home.example.com';

  @override
  String get mePublicIpHelp =>
      'IP Tailscale/VPN del computer di casa o hostname raggiungibile.\nEnvoyGo si collega via WebSocket a host:port (predefinito 3030) — niente SSH sul telefono.\nDopo la LAN, prima del relay.';

  @override
  String get meNetworkDebug => 'Debug di rete';

  @override
  String get meRunNetworkTests => 'Esegui test di rete';

  @override
  String get meTesting => 'Test in corso…';

  @override
  String get meNetworkTestsHint =>
      'Testa tutti i percorsi che EnvoyGo usa per l\'associazione.';

  @override
  String get meSwitchNode => 'Cambia nodo';

  @override
  String get chainsRecentTitle => 'Job di team recenti';

  @override
  String get chainsActiveTitle => 'Job di team attivi';

  @override
  String get chainsLoadFailed => 'Caricamento catene non riuscito';

  @override
  String get chainsNoReports => 'Nessun report';

  @override
  String get chainsEmptyHint =>
      'I job di team sul nodo di casa compariranno qui.\nCreali dall\'UI Social del nodo di casa.';

  @override
  String get chainsNoActive =>
      'Nessuna catena attiva sul nodo di casa.\nAvviane una dall\'UI Social.';

  @override
  String get chainsReportGone => 'Questo report non è più disponibile';

  @override
  String get chainsReportGoneHint =>
      'Potrebbe essere stato rimosso dalla policy GC di 90 giorni.';

  @override
  String get chainsBackToRecent => 'Torna ai job di team recenti';

  @override
  String get chainsLoadReportFailed => 'Caricamento report non riuscito';

  @override
  String get chainsSummary => 'Riepilogo';

  @override
  String get chainsWorkers => 'Worker';

  @override
  String get chainsSubtasks => 'Sottoattività';

  @override
  String get chainsSynthesis => 'Sintesi';

  @override
  String get chainsDuration => 'Durata';

  @override
  String get chainsManageOnSocial =>
      'Setup flotta, offerte e ricette restano sull’UI Social del nodo home. Annulla, ribilancia e pin funzionano anche qui.';

  @override
  String get chainsStartTemplatesSaved => 'Modelli salvati';

  @override
  String get chainsStartTemplatesBuiltin => 'Avvii rapidi';

  @override
  String get chainsStartTitle => 'Avvia un job di team';

  @override
  String get chainsStartFab => 'Nuovo job di team';

  @override
  String get chainsStartIntro =>
      'Descrivi un obiettivo. Il nodo di casa pianifica le sottoattività e assegna i worker Agent Network collegati.';

  @override
  String get chainsStartAssignmentMode => 'Modalità di assegnazione';

  @override
  String get chainsStartModeSkill => 'Per competenza';

  @override
  String get chainsStartModeRole => 'Per ruolo';

  @override
  String get chainsStartModeSkillHint =>
      'I worker sono classificati in base alle competenze corrispondenti.';

  @override
  String get chainsStartModeRoleHint =>
      'Ogni passaggio preferisce un ruolo (PM, programmatore, …).';

  @override
  String get chainsStartTeamStrategy => 'Strategia del team';

  @override
  String get chainsStartTeamStrategyHint =>
      'Come scegliere i worker per questo compito.';

  @override
  String get chainsStrategyBalanced => 'Bilanciata';

  @override
  String get chainsStrategyFastest => 'Più veloce';

  @override
  String get chainsStrategyCheapest => 'Più economica';

  @override
  String get chainsStrategyHighestConfidence => 'Massima confidenza';

  @override
  String get chainsStrategyPrivacyLocal => 'Privacy (locale)';

  @override
  String get chainsStrategyDiverseModel => 'Diversità di modelli';

  @override
  String get chainsStartAvailLease => 'Lease pronto';

  @override
  String get chainsStartAvailLegacy => 'Pronta legacy';

  @override
  String chainsStartReliabilityPct(int pct) {
    return 'Fiducia $pct%';
  }

  @override
  String chainsStartReliabilitySparse(String level, int samples) {
    return '$level · $samples campioni';
  }

  @override
  String get chainsStartReliabilityFallbackExact =>
      'cronologia di questo worker';

  @override
  String get chainsStartReliabilityFallbackPeerRuntimeSkill =>
      'lavoro simile su questo worker';

  @override
  String get chainsStartReliabilityFallbackPeerRuntime =>
      'runtime di questo worker';

  @override
  String get chainsStartReliabilityFallbackRuntimeSkill =>
      'worker con questa competenza';

  @override
  String get chainsStartReliabilityFallbackPrior =>
      'a priori generale (nessuna cronologia per ora)';

  @override
  String get chainsStartGoalLabel => 'Obiettivo';

  @override
  String get chainsStartGoalHint => 'Cosa deve realizzare il team?';

  @override
  String chainsStartGoalTooShort(int min) {
    return 'L\'obiettivo deve contenere almeno $min caratteri';
  }

  @override
  String get chainsStartAttachmentsLabel => 'Allegati';

  @override
  String get chainsStartAttachmentsAdd => 'Aggiungi file';

  @override
  String get chainsStartAttachmentsHint =>
      'Suggerimento: aggiungi un\'etichetta breve per file (es. brief), poi cita [brief] nell\'obiettivo così i worker sanno quale file usare — anche con nomi lunghi o poco chiari.';

  @override
  String chainsStartAttachmentsMax(int max) {
    return 'Puoi allegare fino a $max file';
  }

  @override
  String chainsStartAttachmentTooLarge(String name, int maxMb) {
    return '$name è troppo grande (max $maxMb MB)';
  }

  @override
  String get chainsStartAttachmentUploading => 'Caricamento…';

  @override
  String get chainsStartAttachmentFailed => 'Caricamento non riuscito';

  @override
  String get chainsStartAttachmentLabel => 'Etichetta';

  @override
  String get chainsStartAttachmentLabelHint => 'es. brief, dati vendite';

  @override
  String get chainsStartAttachmentRemove => 'Rimuovi allegato';

  @override
  String get chainsStartPreview => 'Anteprima piano';

  @override
  String get chainsStartPreviewing => 'Pianificazione…';

  @override
  String get chainsStartPreviewFailed => 'Impossibile creare un piano';

  @override
  String get chainsStartNeedPreview =>
      'Visualizza l\'anteprima del piano prima di avviare';

  @override
  String get chainsStartPlanHeading => 'Piano';

  @override
  String get chainsStartNoSubtasks => 'Nessuna sottoattività in questo piano.';

  @override
  String get chainsStartConfirm => 'Avvia job di team';

  @override
  String get chainsStartStarting => 'Avvio…';

  @override
  String get chainsStartStarted => 'Job di team avviato';

  @override
  String get chainsStartFailed => 'Impossibile avviare il job di team';

  @override
  String get chainsStartNoWorkers =>
      'Nessun worker Agent Network raggiungibile. Prima collega i contatti con gli agenti sul nodo di casa.';

  @override
  String get chainsTestNetworkTitle => 'Prova rete agenti';

  @override
  String get chainsTestNetworkHint =>
      'Breve test di laboratorio dei percorsi della rete agenti su questo nodo.';

  @override
  String get chainsTestNetworkRun => 'Avvia test';

  @override
  String get chainsTestNetworkRunning => 'Test in corso…';

  @override
  String get chainsTestNetworkFailed => 'Test di rete non riuscito.';

  @override
  String get chainsSpeculationReviewTitle => 'I risultati non coincidono';

  @override
  String get chainsSpeculationReviewBody =>
      'Due membri del team hanno completato questo passaggio con risultati diversi. Scegli un risultato qui sotto, riassegna il passaggio o continua automaticamente.';

  @override
  String get chainsSpeculationReviewNonePass =>
      'Nessun risultato ha superato i controlli. Scegli il tentativo migliore, riassegna il passaggio o continua automaticamente.';

  @override
  String get chainsSpeculationReviewDisagree =>
      'I due risultati non corrispondono. Scegli un risultato, riassegna il passaggio o continua automaticamente.';

  @override
  String get chainsSpeculationReviewPick => 'Usa questo risultato';

  @override
  String get chainsSpeculationReviewReassign => 'Riassegna passaggio';

  @override
  String get chainsSpeculationReviewAutoResolve => 'Continua automaticamente';

  @override
  String get chainsSpeculationReviewResolved =>
      'Scelta salvata — il lavoro continua.';

  @override
  String get chainsSpeculationReviewFailed =>
      'Impossibile risolvere questo passaggio';

  @override
  String get chainsAssignerStrandedTitle => 'Assigner offline';

  @override
  String get chainsAssignerStrandedBody =>
      'Il computer che esegue questo lavoro di team non risponde più. Annulla il lavoro, oppure continua su questo nodo di casa (avvia una nuova esecuzione con lo stesso obiettivo).';

  @override
  String get chainsAssignerStrandedReclaim => 'Continua qui';

  @override
  String get chainsAssignerStrandedCancel => 'Annulla lavoro';

  @override
  String get chainsAssignerStrandedReclaimed =>
      'Lavoro ripreso su questo nodo di casa.';

  @override
  String get chainsAssignerStrandedRestarted =>
      'Nessuno snapshot a metà — avviata una nuova esecuzione su questo nodo di casa.';

  @override
  String get chainsAssignerStrandedCancelled => 'Lavoro di team annullato.';

  @override
  String get chainsAssignerStrandedFailed =>
      'Impossibile aggiornare questo lavoro';

  @override
  String get chainsSpeculationRolePrimary => 'Primario';

  @override
  String get chainsSpeculationRoleSpeculative => 'Esecuzione di backup';

  @override
  String get chainsSpeculationRoleReplacement => 'Sostituto';

  @override
  String get chainsStepStatePending => 'In attesa';

  @override
  String get chainsStepStateOffered => 'Offerto';

  @override
  String get chainsStepStateAwarded => 'Assegnato';

  @override
  String get chainsStepStateRunning => 'In esecuzione';

  @override
  String get chainsStepStateDone => 'Completato';

  @override
  String get chainsStepStateFailed => 'Non riuscito';

  @override
  String get chainsStepStateCancelled => 'Annullato';

  @override
  String get chainsWorkerEngineFailed =>
      'Il motore IA di un worker non ha completato questo passaggio. Riprova tra poco.';

  @override
  String get chainsReassignUnavailable =>
      'La riassegnazione non è disponibile su questo nodo di casa';

  @override
  String get chainsAssignerAutoLabel => 'Scegli l\'assigner più capace';

  @override
  String get chainsAssignerAutoHint =>
      'Se attivo, il nodo di casa sceglie il peer collegato più forte per pianificare e gestire questo lavoro.';

  @override
  String get chainsSuggestedAssigner => 'Assigner suggerito';

  @override
  String get chainsAssignerPeerLabel => 'Assigner';

  @override
  String get chainsAssignerPeerThisNode => 'Questo nodo di casa (predefinito)';

  @override
  String get chainsAssignerPeerHint =>
      'Opzionale — esegui l\'assigner su un peer collegato invece che su questo nodo di casa.';

  @override
  String get chainsIterationPreviewOwner =>
      'Più round — rivedi ogni bozza prima della pubblicazione.';

  @override
  String get chainsIterationPreviewAuto =>
      'Più round — l\'assigner decide quando fermarsi.';

  @override
  String get chainsSpeculationDualWorkersLabel =>
      'Due worker sui passaggi critici';

  @override
  String get chainsSpeculationDualWorkersHint =>
      'Se i due worker non concordano, il nodo di casa può scegliere automaticamente o chiedere prima a te (vedi impostazioni predefinite del nodo).';

  @override
  String get chainsStartReadinessTitle => 'Prepara i worker';

  @override
  String get chainsStartReadinessJoinOff =>
      'Sul computer di casa: Lavori di team → Gestisci worker → attiva Unisciti alla rete agenti.';

  @override
  String get chainsStartReadinessBond =>
      'Collega i contatti in Scopri (Social o questo telefono), poi chiedi loro di unirsi alla rete agenti.';

  @override
  String get chainsStartReadinessRefresh =>
      'In Social → Lavori di team apri Gestisci worker, aggiorna le schede, poi anteprima di nuovo qui.';

  @override
  String get chainsStepsTitle => 'Passi del lavoro';

  @override
  String get chainsStepsWaitingOn => 'In attesa di:';

  @override
  String get chainsAttachmentHonesty =>
      'I file allegati restano nel vault di questa casa. Quando un worker viene assegnato, riceve una copia di quegli input nel suo spazio lavoro di team — non uno specchio permanente della Libreria.';

  @override
  String get chainsDeliveryTitle => 'Consegna degli input';

  @override
  String get chainsDeliveryRetry => 'Riprova';

  @override
  String get chainsDeliveryRetried => 'Consegna degli input riprovata';

  @override
  String get chainsDeliveryRetryFailed =>
      'Impossibile riprovare la consegna degli input';

  @override
  String get chainsDeliveryPhasePending => 'In attesa';

  @override
  String get chainsDeliveryPhaseTransferring => 'Trasferimento';

  @override
  String get chainsDeliveryPhaseVerified => 'Consegnato';

  @override
  String get chainsDeliveryPhaseFailed => 'Non riuscito';

  @override
  String get chainsInputDeliveryScope => 'Consegna degli input';

  @override
  String get chainsInputDeliveryScopeReferenced => 'Solo referenziati';

  @override
  String get chainsInputDeliveryScopeAll => 'Tutti gli allegati';

  @override
  String get chainsInputDeliveryScopeHint =>
      '«Solo referenziati» (predefinito) invia i file citati come [label] in un passo; se nessuno corrisponde, vengono inviati tutti gli allegati. «Tutti» invia ogni allegato a ciascun worker assegnato.';

  @override
  String get chainsIterationAskOwnerTitle =>
      'Rivedi la bozza prima della pubblicazione';

  @override
  String get chainsIterationAskOwnerBody =>
      'Accetta per pubblicare, oppure continua per un altro giro di raffinamento.';

  @override
  String get chainsIterationAcceptDraft => 'Accetta e pubblica';

  @override
  String get chainsIterationContinue => 'Continua a raffinare';

  @override
  String get chainsIterationAccepted => 'Bozza accettata — pubblicazione';

  @override
  String get chainsIterationContinued =>
      'Avvio di un altro giro di raffinamento';

  @override
  String get chainsIterationResolveFailed =>
      'Impossibile applicare la tua decisione';

  @override
  String get chainsObservedTitle => 'Lavori a cui partecipi';

  @override
  String get chainsObservedHint =>
      'Solo lettura — solo l’assegnatore può gestire questi lavori.';

  @override
  String get chainsObservedReadOnly => 'Solo lettura';

  @override
  String get chainsStartNeedWorkers =>
      'Seleziona almeno un worker online, o visualizza di nuovo l\'anteprima per ripristinare il pool consigliato.';

  @override
  String get chainsStartWorkersHint =>
      'Worker online dal piano. Deseleziona quelli che non vuoi. Deselezionare tutti blocca l\'avvio — visualizza di nuovo l\'anteprima per ripristinare il pool consigliato.';

  @override
  String get chainsStartWorkersHeading => 'Worker';

  @override
  String get chainsStartNoSuggestedWorkers =>
      'Nessun worker suggerito per ora — l\'avvio utilizzerà il pool di scoperta del nodo di casa.';

  @override
  String chainsStartWorkerMatches(int count) {
    return 'corrisponde a $count passaggi';
  }

  @override
  String get chainsStartWorkerOnline => 'Online';

  @override
  String get chainsStartWorkerRelay => 'Online (relay)';

  @override
  String get chainsStartWorkerOffline => 'Offline / sconosciuto';

  @override
  String get chainsActiveGone => 'Questo job di team non è più attivo';

  @override
  String chainsBudgetLine(String spent, String max) {
    return 'Budget $spent / $max USD';
  }

  @override
  String get chainsBudgetWarn =>
      'Avviso budget — considera di aggiungere budget.';

  @override
  String get chainsBudgetExceeded =>
      'Budget superato — il job può rimanere bloccato fino al ribilanciamento.';

  @override
  String chainsPartialCount(int count) {
    return '$count risultati parziali';
  }

  @override
  String get chainsCancelTitle => 'Annullare il job di team?';

  @override
  String get chainsCancelBody =>
      'I worker riceveranno l\'ordine di fermarsi. I risultati parziali già raccolti vengono conservati.';

  @override
  String get chainsCancelConfirm => 'Annulla job';

  @override
  String get chainsCancelDone => 'Job di team annullato';

  @override
  String get chainsCancelReason => 'Annullato da EnvoyGo';

  @override
  String get chainsCancelStep => 'Annulla passo';

  @override
  String get chainsCancelStepTitle => 'Annullare questo passo?';

  @override
  String get chainsCancelStepBody =>
      'Questo passo e quelli che dipendono da esso si fermeranno. I risultati parziali già raccolti vengono conservati.';

  @override
  String get chainsCancelStepFailed => 'Impossibile annullare questo passo';

  @override
  String get chainsReassignStep => 'Riassegna';

  @override
  String get chainsStepCancelled => 'Passo annullato';

  @override
  String get chainsStepReassigned => 'Passo riassegnato';

  @override
  String get chainsReassignFailed => 'Impossibile riassegnare questo passo';

  @override
  String get chainsCancelStepReason => 'Passo annullato da EnvoyGo';

  @override
  String get chainsDetailCancelled => 'Questo job è stato annullato.';

  @override
  String get chainsDetailPublished =>
      'Questo job è terminato e ha pubblicato un rapporto.';

  @override
  String get chainsDetailRecovering => 'Recupero';

  @override
  String chainsAttemptCount(int count) {
    return 'Tentativi: $count';
  }

  @override
  String get chainsExecutionDetails => 'Dettagli di esecuzione';

  @override
  String chainsProvenanceSummaryLine(
    int attempts,
    String worker,
    String state,
  ) {
    return '$attempts tentativo/i · $worker · $state';
  }

  @override
  String chainsLastReason(String reason) {
    return 'Ultimo motivo: $reason';
  }

  @override
  String get chainsTechnicalDetails => 'Dettagli tecnici';

  @override
  String get chainsProvenanceEmpty => 'Nessun dato di provenienza.';

  @override
  String get chainsProvenanceFailed => 'Impossibile caricare la provenienza.';

  @override
  String get chainsArtifactGraphTitle => 'Consegne artefatti';

  @override
  String get chainsArtifactGraphEmpty =>
      'Nessun artefatto intermedio per questo passo.';

  @override
  String get chainsHomesTitle => 'Home in questo job';

  @override
  String get chainsHomesAssigner => 'Home Assigner';

  @override
  String get chainsHomesWorkers => 'Home worker';

  @override
  String get chainsHomesWatchingRemote =>
      'In esecuzione su un altro computer — i progressi compaiono qui.';

  @override
  String get chainsHomesThisHomeAssigner => 'Il nodo home è l’Assigner.';

  @override
  String get chainsRebalanceHeading => 'Aggiungi budget';

  @override
  String get chainsRebalanceHint =>
      'Aumenta il tetto di costo e riprova i passaggi non assegnati.';

  @override
  String get chainsRebalanceAmount => 'USD aggiuntivi';

  @override
  String get chainsRebalanceAction => 'Aggiungi e riprova';

  @override
  String get chainsRebalanceInvalidAmount =>
      'Inserisci un importo in dollari positivo';

  @override
  String get chainsRebalanceDone => 'Budget aggiornato';

  @override
  String get chainsRebalanceFailed => 'Impossibile ribilanciare';

  @override
  String get chainsPin => 'Fissa il rapporto';

  @override
  String get chainsUnpin => 'Rimuovi il rapporto';

  @override
  String get chainsPinDone =>
      'Rapporto fissato (conservato oltre la pulizia dei 90 giorni)';

  @override
  String get chainsUnpinDone => 'Rapporto rimosso';

  @override
  String chainsPublished(String date) {
    return 'Pubblicato $date';
  }

  @override
  String chainsChainId(String id) {
    return 'Catena $id';
  }

  @override
  String get termNone => 'Nessuna sessione terminale';

  @override
  String termAttachFailed(String error) {
    return 'Collegamento terminale non riuscito: $error';
  }

  @override
  String get termCopied => 'Copiato negli appunti';

  @override
  String get termReconnecting => 'Riconnessione…';

  @override
  String get termCopyAll => 'Copia tutto l\'output';

  @override
  String get termPaste => 'Incolla';

  @override
  String get termCloseSession => 'Chiudi sessione';

  @override
  String get chatImagePlaceholder => '[immagine]';

  @override
  String get chatsBotSyncing => 'Sincronizzazione aggiornamenti…';

  @override
  String get chatsBotSavedHint =>
      'Salvato sul nodo di casa. Chatta quando sei pronto.';

  @override
  String get chatsBotNotFound => 'Bot non trovato sul nodo di casa';

  @override
  String get chatAiDisabledAskOwner =>
      'Chiedi al proprietario di casa di abilitare un modello IA per la chat famiglia.';

  @override
  String get chatFamilyAttachNoThread =>
      'Impossibile allegare qui — nessuna chat di famiglia';

  @override
  String chatPhotoSendFailed(String error) {
    return 'Invio della foto non riuscito: $error';
  }

  @override
  String get chatMoreAttach => 'Aggiungi allegato';

  @override
  String get chatAttachPhoto => 'Foto';

  @override
  String get chatAttachFile => 'File';

  @override
  String get chatShareFromVault => 'Condividi dal vault';

  @override
  String get chatNoVaultFilesToShare => 'Nessun file del vault da condividere';

  @override
  String get chatAttachFilesAgent => 'Allega file';

  @override
  String get chatUploading => 'Caricamento…';

  @override
  String get chatSending => 'Invio…';

  @override
  String chatFileTooLarge(String name, String maxMb) {
    return '$name: file troppo grande (max $maxMb MiB)';
  }

  @override
  String get chatAgentAttachOwnerOnly =>
      'Solo il proprietario del nodo può allegare file alle chat agente.';

  @override
  String get chatAttachHomeFile => 'File home';

  @override
  String get chatAttachPhoneFile => 'File telefono';

  @override
  String pairingLoadProfilesFailed(String error) {
    return 'Impossibile caricare i profili esistenti: $error';
  }

  @override
  String pairingFailed(String error) {
    return 'Associazione non riuscita: $error';
  }

  @override
  String get pairingFailedHomeTimeout =>
      'Associazione non completata — il computer di casa non ha risposto in tempo. Tieni EnvoyAI aperto e online, poi scansiona un nuovo QR.';

  @override
  String get pairingFailedHomeUnreachable =>
      'Impossibile raggiungere il computer di casa. Usa la stessa Wi‑Fi di casa, o attendi che l\'app di casa mostri il relay, poi scansiona un nuovo QR.';

  @override
  String get pairingFailedTokenExpired =>
      'Questo QR è scaduto o non valido. Chiedi al proprietario un nuovo QR di associazione.';

  @override
  String get pairingInviteAlreadyUsed =>
      'Questo QR di invito è già stato usato. Chiedi al proprietario di aprire Famiglia → Mostra QR invito, scansiona il nuovo codice e scegli Sono tornato per selezionare il tuo profilo (es. Dad).';

  @override
  String get pairingInProgressTitle => 'Associazione al nodo di casa';

  @override
  String pairingInProgressSubtitle(String owner) {
    return 'Connessione a $owner in corso';
  }

  @override
  String pairingElapsed(String time) {
    return 'Trascorso: $time';
  }

  @override
  String pairingHomeNodeLabel(String peer) {
    return 'Casa: $peer';
  }

  @override
  String get pairingStageInitial => 'Inizializzazione';

  @override
  String get pairingStageInitialHint =>
      'Configurazione di un canale sicuro verso il nodo di casa.';

  @override
  String get pairingStageConnecting => 'Raggiungere casa';

  @override
  String get pairingStageConnectingHint =>
      'Ricerca del nodo di casa nella rete locale e tramite relay.';

  @override
  String get pairingStageHandshaking => 'Handshake';

  @override
  String get pairingStageHandshakingHint =>
      'Scambio delle chiavi — al primo collegamento può richiedere un momento.';

  @override
  String get pairingStageVerifying => 'Verifica';

  @override
  String get pairingStageSlowHint =>
      'Più lento del solito. Assicurati che il nodo di casa sia sulla stessa Wi-Fi o abbia Internet.';

  @override
  String get pairingStageVerySlowHint =>
      'L’associazione richiede molto più tempo del previsto. Verifica che entrambi i dispositivi siano online, quindi annulla e riprova.';

  @override
  String get pairingCancel => 'Annulla associazione';

  @override
  String get pairingCancelConfirmTitle => 'Annullare l’associazione?';

  @override
  String get pairingCancelConfirmBody =>
      'L’handshake verrà interrotto. Potrai riprovare dal codice QR.';

  @override
  String get commonKeepWaiting => 'Continua ad attendere';

  @override
  String get pairingDontCloseApp =>
      'Non chiudere l’app — l’associazione prosegue in background.';

  @override
  String get pairingNowLan => 'Connessione al nodo di casa sulla rete locale…';

  @override
  String get pairingNowP2p =>
      'Creazione di una connessione sicura peer-to-peer…';

  @override
  String get pairingNowRelay => 'Connessione tramite un server relay…';

  @override
  String get pairingStillWorking =>
      'Ancora in corso — la prima connessione può richiedere un paio di minuti. Tieni aperta l\'app.';

  @override
  String get pairingTroubleTitle => 'Ancora problemi?';

  @override
  String get pairingTroubleBody =>
      'Verifica che il nodo di casa sia acceso e online e che questo dispositivo abbia accesso a Internet. Se continua a fallire, annulla e riprova.';

  @override
  String get feedDefaultTitle => 'Post del feed';

  @override
  String get aiDraftSection => 'Sezione bozza';

  @override
  String aiDraftFailed(String reason) {
    return 'Impossibile creare la bozza ($reason)';
  }

  @override
  String authorAvatarNamed(String name) {
    return 'Avatar: $name';
  }

  @override
  String authorPhotoNamed(String name) {
    return 'Foto: $name';
  }

  @override
  String get peopleEnvoyUser => 'Utente Envoy';

  @override
  String get commonEllipsis => '…';

  @override
  String get browserCached => 'In cache';

  @override
  String get browserLoaded => 'Caricato';

  @override
  String get browserNotPublished => 'Non ancora pubblicato';

  @override
  String get browserNotFound => 'Contenuto non trovato';

  @override
  String get browserAccessDenied => 'Accesso negato';

  @override
  String browserPdfLoaded(int chars) {
    return 'PDF caricato ($chars caratteri base64)';
  }

  @override
  String browserUnsupportedType(String mime) {
    return 'Tipo non supportato: $mime';
  }

  @override
  String get browserInterests => 'Interessi';

  @override
  String get browserKnowledge => 'Conoscenze';

  @override
  String get browserCapabilities => 'Capacità';

  @override
  String get connTooltipP2p => 'Connessione P2P tramite hop relay';

  @override
  String get connTooltipRelay => 'Connessione relay — la casa può chiamarti';

  @override
  String connTooltipConnectedVia(String transport) {
    return 'Connesso tramite $transport';
  }

  @override
  String get connBootstrap => 'Bootstrap';

  @override
  String get settingsRunning => 'in esecuzione';

  @override
  String get settingsNotRunning => 'non in esecuzione';

  @override
  String get settingsModelIdHint => 'model-id';

  @override
  String get chainsSections => 'Sezioni';

  @override
  String get chainsWorkerAllocations => 'Allocazioni worker';

  @override
  String chainsAwardedSummary(String status, int awarded, int total) {
    return '$status · $awarded/$total assegnati';
  }

  @override
  String meAttemptN(int n) {
    return 'tentativo $n';
  }

  @override
  String meSecondsAgo(int n) {
    return '$n s fa';
  }

  @override
  String meMinutesAgo(int n) {
    return '$n min fa';
  }

  @override
  String meHoursAgo(int n) {
    return '$n h fa';
  }

  @override
  String meDaysAgo(int n) {
    return '$n g fa';
  }

  @override
  String get termShowKeyboard => 'Mostra tastiera';

  @override
  String get termHideKeyboard => 'Nascondi tastiera';

  @override
  String get termCopySelection => 'Copia selezione';

  @override
  String get pairingImBackHint =>
      'Tocca un nome se è il tuo secondo telefono (Sto tornando).';

  @override
  String connP2pDetail(String detail) {
    return 'P2P ($detail)';
  }

  @override
  String get meConnRefused => 'connessione rifiutata / bloccata';

  @override
  String get meTimeout5s => 'timeout (5 s)';

  @override
  String timeMinutesShort(int n) {
    return '$n min';
  }

  @override
  String timeHoursShort(int n) {
    return '$n h';
  }

  @override
  String timeDaysShort(int n) {
    return '$n g';
  }

  @override
  String get termCtrlSticky => 'Modificatore Ctrl (sticky)';

  @override
  String get termCtrlLetter => 'Ctrl + lettera';

  @override
  String get connStateConnected => 'Connesso';

  @override
  String get connStateConnecting => 'Connessione…';

  @override
  String get connStateDisconnected => 'Disconnesso';

  @override
  String get connStateError => 'Errore';

  @override
  String get chatsDefaultGroup => 'Gruppo';

  @override
  String get chatsDefaultFamilyGroup => 'Gruppo famiglia';

  @override
  String chatsTerminalTitle(String name) {
    return 'Terminale: $name';
  }

  @override
  String get chatsExtAgent => 'Agente Est';

  @override
  String browserBytesCount(int count) {
    return '$count byte';
  }

  @override
  String get commonYouName => 'Tu';

  @override
  String get settingsAiModelEnvoyLocalStandby =>
      'Envoy Local è il provider attivo sul nodo di casa. Tocca per gestire Local, o salva un provider cloud qui sotto come standby.';

  @override
  String get settingsAiModelStrataInUse => 'Strata in uso';

  @override
  String get settingsAiModelStrataStandby =>
      'Strata (grandi modelli locali) è il provider attivo sul computer di casa. Gestiscilo in Impostazioni → IA sul desktop, oppure salva un provider cloud qui sotto per cambiare.';

  @override
  String get settingsEnvoyLocalIntro =>
      'Controlla llama.cpp sul computer di casa. I modelli vengono scaricati lì — mai su questo telefono.';

  @override
  String get settingsEnvoyLocalStatusHeading => 'Stato';

  @override
  String get settingsEnvoyLocalInUse => 'In uso';

  @override
  String get settingsEnvoyLocalNotInUse => 'Non in uso';

  @override
  String get settingsEnvoyLocalStatusDownloading => 'Download in corso…';

  @override
  String get settingsEnvoyLocalStatusDetecting => 'Rilevamento…';

  @override
  String get settingsEnvoyLocalStatusExtracting => 'Estrazione…';

  @override
  String get settingsEnvoyLocalStatusStarting => 'Avvio…';

  @override
  String get settingsEnvoyLocalStatusReady => 'Pronto';

  @override
  String get settingsEnvoyLocalStatusError => 'Errore';

  @override
  String get settingsEnvoyLocalStatusDisabled => 'Disabilitato';

  @override
  String get settingsEnvoyLocalIdleTimeout =>
      'L\'operazione Envoy Local è scaduta dopo 60 minuti. Se un download è bloccato vicino al 100%, prova mirror cinesi o una VPN, quindi riprova — i download parziali vengono ripresi.';

  @override
  String settingsEnvoyLocalRuntime(String status) {
    return 'Runtime: $status';
  }

  @override
  String settingsEnvoyLocalRuntimeVersion(String version) {
    return 'Versione: $version';
  }

  @override
  String settingsEnvoyLocalAccel(String accel) {
    return 'Acceleratore: $accel';
  }

  @override
  String settingsEnvoyLocalHardware(String summary) {
    return 'Questa macchina: $summary';
  }

  @override
  String settingsEnvoyLocalActiveModel(String model) {
    return 'Modello: $model';
  }

  @override
  String settingsEnvoyLocalProgressBytes(String received, String total) {
    return '$received / $total MB';
  }

  @override
  String settingsEnvoyLocalProgressReceived(String received) {
    return '$received MB scaricati';
  }

  @override
  String settingsEnvoyLocalLastError(String error) {
    return 'Ultimo errore: $error';
  }

  @override
  String get settingsEnvoyLocalDownloadRegion =>
      'Regione di download dei modelli';

  @override
  String get settingsEnvoyLocalDownloadRegionHint =>
      'Se i download falliscono, prova mirror cinesi o una VPN per Global.';

  @override
  String settingsEnvoyLocalDownloadRegionEffective(String region) {
    return 'In uso: $region';
  }

  @override
  String get settingsEnvoyLocalRegionAuto => 'Auto (fuso orario / locale)';

  @override
  String get settingsEnvoyLocalRegionCn => 'Cina (ModelScope → hf-mirror)';

  @override
  String get settingsEnvoyLocalRegionGlobal => 'Globale (Hugging Face)';

  @override
  String get settingsEnvoyLocalEnable => 'Scarica e abilita';

  @override
  String get settingsEnvoyLocalEnabling => 'Download in corso…';

  @override
  String get settingsEnvoyLocalStart => 'Avvia Envoy Local';

  @override
  String get settingsEnvoyLocalStarting => 'Avvio…';

  @override
  String get settingsEnvoyLocalStop => 'Ferma Envoy Local';

  @override
  String get settingsEnvoyLocalRestart => 'Riavvia';

  @override
  String get settingsEnvoyLocalCancelDownload => 'Annulla download';

  @override
  String get settingsEnvoyLocalStopHint =>
      'L\'arresto riporta l\'assistente al tuo provider cloud/Ollama se ne è salvato uno.';

  @override
  String get settingsEnvoyLocalRecommended => 'Consigliato';

  @override
  String get settingsEnvoyLocalRecommendedBadge => 'Consigliato';

  @override
  String get settingsEnvoyLocalDownload => 'Scarica';

  @override
  String get settingsEnvoyLocalInstalled => 'Modelli installati';

  @override
  String get settingsEnvoyLocalInstalledHint =>
      'Scaricati sul nodo di casa. Scegli quale rendere attivo.';

  @override
  String get settingsEnvoyLocalNoInstalled =>
      'Nessun modello installato per ora.';

  @override
  String get settingsEnvoyLocalSetActive => 'Imposta come attivo';

  @override
  String get settingsEnvoyLocalActiveBadge => 'Attivo';

  @override
  String get settingsEnvoyLocalInstalledBadge => 'Installato';

  @override
  String get settingsEnvoyLocalCatalog => 'Catalogo';

  @override
  String settingsEnvoyLocalHfError(String error) {
    return 'Ricerca Hugging Face non disponibile: $error';
  }

  @override
  String get settingsEnvoyLocalRefresh => 'Aggiorna';

  @override
  String get settingsEnvoyLocalPhoneNote =>
      'I parametri avanzati del server (dimensione del contesto, layer GPU) restano nell\'UI Social del nodo di casa.';

  @override
  String get ehReviewTitle => 'Rivedi questo turn';

  @override
  String get ehReviewUnavailable =>
      'Nessuna revisione salvata per questo turn precedente.';

  @override
  String get ehReviewFile => 'File';

  @override
  String get ehReviewOpenFile => 'Apri file';

  @override
  String get ehReviewDiffUnavailable =>
      'Nessun diff testuale disponibile per questo file.';

  @override
  String get ehReviewOnly => 'Rilevato nell\'attività · solo revisione';

  @override
  String get ehRevertTitle => 'Ripristinare questo turn?';

  @override
  String get ehRevertBody =>
      'I file torneranno allo stato precedente al turn. Modifiche successive sono protette e interrompono il ripristino.';

  @override
  String get ehRevertAction => 'Ripristina';

  @override
  String get ehRevertComplete =>
      'Le modifiche ai file di questo turn sono state ripristinate.';

  @override
  String get ehRevertUnavailable =>
      'Questo turn non può più essere ripristinato in sicurezza.';

  @override
  String ehRevertConflict(String files) {
    return 'Ripristino interrotto perché questi file sono cambiati dopo: $files';
  }

  @override
  String get ehSearchTranscript => 'Cerca nella trascrizione';

  @override
  String get ehSearchClose => 'Chiudi ricerca';

  @override
  String get ehNoMatches => 'Nessun turn corrispondente';

  @override
  String get ehCopyTurn => 'Copia turn';

  @override
  String get ehShareTurn => 'Condividi turn';

  @override
  String get ehReviewDiff => 'Rivedi diff';

  @override
  String get ehRevertThisTurn => 'Ripristina questo turn';

  @override
  String get ehReviewChanges => 'Rivedi modifiche';

  @override
  String get ehRevertAll => 'Ripristina tutto';

  @override
  String ehChangesCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count file modificati in questo turn',
      one: '1 file modificato in questo turn',
    );
    return '$_temp0';
  }

  @override
  String get ehTrackSubagents => 'Subagents';

  @override
  String ehSubagentsCap(int n) {
    return 'Up to $n';
  }

  @override
  String get ehChangesKeepAll => 'Mantieni tutto';

  @override
  String get ehChangesRevert => 'Ripristina tutto';

  @override
  String get ehChangesHideList => 'Nascondi elenco';

  @override
  String get ehChangesShowList => 'Mostra elenco';

  @override
  String get ehReviewKeepFile => 'Mantieni';

  @override
  String get ehReviewRevertFile => 'Ripristina';

  @override
  String get ehReviewKeptAll => 'Modifiche mantenute.';

  @override
  String ehReviewRevertedFile(String path) {
    return 'Ripristinato $path';
  }

  @override
  String get ehReviewAutoLabel => 'Revisione auto se ≥';

  @override
  String get ehReviewAutoAlways => 'Sempre';

  @override
  String ehQueueTitle(int count) {
    return 'In coda ($count)';
  }

  @override
  String get ehQueueClear => 'Svuota';

  @override
  String get ehQueueBusyHint => 'Invia mette in coda';

  @override
  String get ehQueueFollowUpHint => 'Metti un follow-up in coda…';

  @override
  String get ehInjectTooltip => 'Inietta (annulla + invia)';

  @override
  String ehFilesChangedCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count file modificati',
      one: '1 file modificato',
    );
    return '$_temp0';
  }

  @override
  String get ehEmptyReply =>
      'envoy-harness non ha prodotto una risposta visibile. Il tuo messaggio c’è ancora — riprova o riformula.';

  @override
  String get ehConfigureModelHint =>
      'Configura un modello in Impostazioni → IA.';

  @override
  String get ehReviewKeepFailed => 'Impossibile mantenere le modifiche.';

  @override
  String get ehReviewOpenGitDiff => 'Apri diff git';

  @override
  String get ehDiffBefore => 'Prima';

  @override
  String get ehDiffAfter => 'Dopo';

  @override
  String get ehPermsTooltip => 'Criterio di autorizzazione';

  @override
  String get ehPermsSafe => 'Predefinito (auto-esecuzione sicura)';

  @override
  String get ehPermsAsk => 'Chiedi sempre';

  @override
  String get ehPermsApprove => 'Approva sempre';

  @override
  String ehPermsSet(String mode) {
    return 'Criterio di autorizzazione → $mode.';
  }

  @override
  String get ehPermsNextTurn => ' Vale dal prossimo turno.';

  @override
  String ehPermsFailed(String error) {
    return 'Impossibile impostare il criterio di autorizzazione: $error';
  }

  @override
  String get chainsStatusCancelled => 'Annullato';

  @override
  String get chainsStatusPublished => 'Pubblicato';

  @override
  String get chainsStatusRecovering => 'Recupero…';

  @override
  String get chainsStatusSynthesizing => 'Sintesi';

  @override
  String get chainsStatusRunning => 'In corso';

  @override
  String get chainsStatusWaitingWorkers => 'In attesa di worker';

  @override
  String get chainsStatusBidding => 'Offerte';

  @override
  String get chainsStatusAssigning => 'Assegnazione';

  @override
  String get chainsStatusPlanning => 'Pianificazione';

  @override
  String get ehWorking => 'In corso';

  @override
  String get ehCompleted => 'Completato';

  @override
  String get ehUpdate => 'Aggiornamento';

  @override
  String ehToolLabel(String name) {
    return 'Strumento: $name';
  }

  @override
  String ehMatchCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '$count corrispondenze',
      one: '1 corrispondenza',
    );
    return '$_temp0';
  }

  @override
  String get termMore => 'Altro…';

  @override
  String get termCompactContext => 'Compatta contesto';

  @override
  String get termUpdatePlan => 'Mostra o aggiorna il piano';

  @override
  String get termHarnessStatus => 'Stato harness';

  @override
  String get termPiActions => 'Azioni Pi';

  @override
  String get termHarnessActions => 'Azioni envoy-harness';

  @override
  String get termPreviousCommand => 'Comando precedente';

  @override
  String get termNextCommand => 'Comando successivo';

  @override
  String get termCursorLeft => 'Sposta cursore a sinistra';

  @override
  String get termCursorRight => 'Sposta cursore a destra';

  @override
  String get termEnterKey => 'Tasto Invio';

  @override
  String get chainsCancelFailed => 'Impossibile annullare questo team job.';

  @override
  String get settingsUseForCodingChat => 'Usa per la chat di coding';

  @override
  String get settingsUseForCodingChatHint =>
      'Deprecato — la chat di coding usa sempre Envoy Harness.';

  @override
  String get welcomeSkip => 'Salta';

  @override
  String get welcomeNext => 'Avanti';

  @override
  String get welcomeContinue => 'Continua';

  @override
  String get welcomeSlide1Title => 'Benvenuto in EnvoyGo';

  @override
  String get welcomeSlide1Body =>
      'EnvoyGo è il compagno telefono di EnvoyMesh — chat, contenuti e accesso remoto, mentre la casa resta sul computer.';

  @override
  String get welcomeSlide2Title => 'EnvoyMesh è la tua casa';

  @override
  String get welcomeSlide2Body =>
      'Installa EnvoyMesh su Mac o PC Windows. Quel computer è il tuo nodo home privato — identità, legami e IA restano con te.';

  @override
  String get welcomeSlide3Title => 'Associa con un QR';

  @override
  String get welcomeSlide3Body =>
      'Sul computer apri EnvoyMesh e mostra il QR di associazione. In EnvoyGo: Io → Associa e scansiona. Gli inviti famiglia funzionano allo stesso modo.';

  @override
  String get welcomeSlide4Title => 'Pronto sul telefono, alimentato dalla casa';

  @override
  String get welcomeSlide4Body =>
      'Dopo l’associazione: chat Casa, Feed, Blog e Mercato. Senza associazione puoi comunque Scoprire e chattare sul mesh di questo telefono.';

  @override
  String get welcomeSlideRequiredTitle => 'Associazione necessaria';

  @override
  String get welcomeSlideRequiredBody =>
      'EnvoyGo richiede un computer con EnvoyMesh. Chat, contenuti, file, terminale e IA girano lì — associa il computer per continuare.';

  @override
  String get setupGuidePairRequiredTitle => 'Associa per continuare';

  @override
  String get setupGuidePairRequiredBody =>
      'EnvoyGo è il compagno mobile del tuo computer. Senza un computer associato non c\'è ancora nulla da mostrare qui.';

  @override
  String get setupGuideTitle => 'Come funziona EnvoyGo';

  @override
  String get onboardingProfileTitle => 'Configura il tuo profilo';

  @override
  String get onboardingProfileLede =>
      'Nome e interessi sono il modo in cui gli altri ti trovano — nelle vicinanze e su Internet. Puoi modificarli in Me → Modifica profilo.';

  @override
  String get onboardingProfileInterestsHint =>
      'Aggiungi qualche interesse — gli altri cercano questi.';

  @override
  String get onboardingProfileSkipHint =>
      'Puoi saltare. Finché non aggiungi interessi, gli altri possono trovare questo telefono solo tramite l\'indirizzo di rete, non per argomento.';

  @override
  String get onboardingProfileNameRequired =>
      'Aggiungi un nome visualizzato oppure salta.';

  @override
  String get setupGuideIntro =>
      'EnvoyGo parla con EnvoyMesh sul computer. Associa una volta, poi usa Social, Terminale e Conoscenza dal telefono.';

  @override
  String get setupGuideStep1Title => 'Prepara un computer';

  @override
  String get setupGuideStep1Body =>
      'Serve un Mac o PC Windows sulla stessa rete (o raggiungibile via relay). Diventa il tuo nodo home EnvoyMesh.';

  @override
  String get setupGuideStep2Title => 'Scarica e installa EnvoyMesh';

  @override
  String get setupGuideStep2Body =>
      'Apri la pagina download di EnvoyMesh (GitHub e mirror Cina). Installa e apri EnvoyMesh su quel computer.';

  @override
  String get setupGuideDownloadCta => 'Apri download EnvoyMesh';

  @override
  String get setupGuideStep3Title => 'Mostra il QR di associazione';

  @override
  String get setupGuideStep3Body =>
      'In EnvoyMesh desktop apri l’associazione (o invita un familiare). Tieni il QR a schermo.';

  @override
  String get setupGuideStep4Title => 'Scansiona con EnvoyGo';

  @override
  String get setupGuideStep4Body =>
      'In questa app: Io → Associa (o Associa qui sotto). Consenti la fotocamera, poi scansiona il QR. Puoi anche incollare un link envoy://.';

  @override
  String get setupGuideStep5Title => 'Sei connesso';

  @override
  String get setupGuideStep5Body =>
      'A fine associazione, Social mostra chat e contenuti Casa. L’icona nuvola diventa connesso quando il nodo home è online.';

  @override
  String get setupGuidePhoneOnlyTitle => 'Usare EnvoyGo senza casa';

  @override
  String get setupGuidePhoneOnlyBody =>
      'Puoi aprire Social per chat telefono e Scopri. Associa più tardi da Io quando EnvoyMesh è installato.';

  @override
  String get setupGuideNoHomeTitle => 'Associare più tardi va bene';

  @override
  String get setupGuideNoHomeBody =>
      'Puoi continuare ora e associare quando vuoi da Io → Associa. Chat, contenuti, file, terminale e IA girano sul tuo computer, quindi quelle schermate ti chiederanno prima di associare.';

  @override
  String get setupGuidePairCta => 'Associa ora';

  @override
  String get setupGuidePairLaterCta => 'Associa più tardi';

  @override
  String get setupGuideSkipCta => 'Esplora prima';

  @override
  String get setupGuideDoneCta => 'Ho capito';

  @override
  String get homeConnectionSheetTitle => 'Connessione home';

  @override
  String homeConnectionStatusConnected(String name, String status) {
    return 'Connesso a $name · $status';
  }

  @override
  String get phoneMeshSheetTitle => 'Su questo telefono';

  @override
  String get phoneMeshStatusConnected => 'Connesso';

  @override
  String get phoneMeshStatusConnecting => 'Connessione…';

  @override
  String get phoneMeshStatusError => 'Errore';

  @override
  String get phoneMeshStatusOffline => 'Non pronto';

  @override
  String get phoneMeshDescConnected =>
      'Il mesh del telefono è attivo. Puoi chattare e scoprire su questo telefono senza il nodo home.';

  @override
  String get phoneMeshDescConnectedDiscovering =>
      'Il mesh del telefono è attivo e in annuncio, così altri possono trovarti su questo telefono.';

  @override
  String get phoneMeshDescConnecting =>
      'Avvio del mesh telefono… Potrebbe richiedere un momento.';

  @override
  String get phoneMeshDescOffline =>
      'Il mesh del telefono non è ancora pronto.';

  @override
  String get phoneMeshRetryNow => 'Riprova ora';

  @override
  String get phoneMeshLanHint =>
      'La scoperta nelle vicinanze (stesso Wi‑Fi) è disattivata — su iPhone consenti Rete locale in Impostazioni → EnvoyGo. La ricerca via Internet funziona comunque.';

  @override
  String get phoneMeshDescErrorGeneric =>
      'Il mesh del telefono ha un problema. Esci da Social e rientra, oppure riavvia l’app.';

  @override
  String phoneMeshDescError(String error) {
    return 'Errore mesh telefono: $error';
  }

  @override
  String get envoyAiConversations => 'Conversazioni';

  @override
  String get envoyAiMainConversation => 'Conversazione principale';

  @override
  String envoyAiNewIn(String name) {
    return 'Nuovo messaggio in $name';
  }

  @override
  String get envoyAiOpenConversation => 'Apri';

  @override
  String get envoyAiNewConversation => 'Nuova conversazione';

  @override
  String get envoyAiUntitled => 'Conversazione senza titolo';

  @override
  String get envoyAiRename => 'Rinomina';

  @override
  String get envoyAiDeleteConversation => 'Eliminare questa conversazione?';

  @override
  String get envoyAiDeleteConversationBody =>
      'Verranno eliminati anche i messaggi e le pianificazioni.';

  @override
  String get envoyAiSearching => 'Sto cercando informazioni…';

  @override
  String get envoyAiFiles => 'Sto lavorando con i file…';

  @override
  String get envoyAiBrowsing => 'Sto navigando sul web…';

  @override
  String get envoyAiWorking => 'Ci sto lavorando…';

  @override
  String get envoyAiWriting => 'Sto scrivendo…';

  @override
  String get envoyAiStop => 'Ferma';

  @override
  String get envoyAiStopping => 'Arresto in corso…';

  @override
  String get envoyAiStopped => 'Fermato';

  @override
  String get envoyAiApprovalClosed => 'Già gestito o scaduto';

  @override
  String get envoyAiApprovalFailed =>
      'Impossibile completare l\'operazione. Riprova.';

  @override
  String get envoyAiFileFailed => 'Impossibile aprire il file.';

  @override
  String get envoyAiSchedules => 'Pianificazioni';

  @override
  String get envoyAiSchedulesDesc =>
      'Ricevi promemoria o fai fare qualcosa a EnvoyAI a un\'ora stabilita. Il computer deve essere acceso.';

  @override
  String get envoyAiNoSchedules => 'Non c\'è ancora nulla in programma.';

  @override
  String get envoyAiReminder => 'Promemoria';

  @override
  String get envoyAiTask => 'Attività per EnvoyAI';

  @override
  String get envoyAiKind => 'Tipo';

  @override
  String get envoyAiReminderText => 'Di cosa devo ricordarti?';

  @override
  String get envoyAiTaskText => 'Cosa deve fare EnvoyAI?';

  @override
  String get envoyAiWhen => 'Quando';

  @override
  String get envoyAiRepeat => 'Ripeti';

  @override
  String get envoyAiOnce => 'Una volta';

  @override
  String get envoyAiDaily => 'Ogni giorno';

  @override
  String get envoyAiWeekdays => 'Giorni feriali';

  @override
  String get envoyAiWeekly => 'Ogni settimana';

  @override
  String get envoyAiCustom => 'Si ripete';

  @override
  String envoyAiNextRun(String time) {
    return 'Prossima: $time';
  }

  @override
  String get envoyAiAddSchedule => 'Aggiungi pianificazione';

  @override
  String get envoyAiFutureTime => 'Scegli un orario futuro.';

  @override
  String get envoyAiFailed => 'Qualcosa è andato storto. Riprova.';

  @override
  String get envoyAiThinking => 'Sto pensando…';

  @override
  String get envoyAiApprove => 'Approva';

  @override
  String get envoyAiReject => 'Rifiuta';

  @override
  String get envoyAiApproved => 'Approvato';

  @override
  String get envoyAiRejected => 'Rifiutato';

  @override
  String get envoyAiSources => 'Fonti';

  @override
  String get envoyAiApprovalExpired => 'Scaduta';

  @override
  String get envoyAiApprovalRetry =>
      'Non ha funzionato. Controlla la connessione e riprova.';

  @override
  String get envoyAiShowMore => 'Mostra di più';

  @override
  String get envoyAiShowLess => 'Mostra meno';

  @override
  String get envoyAiYes => 'Sì';

  @override
  String get envoyAiActChatSend => 'Invia un messaggio';

  @override
  String get envoyAiActShareSend => 'Condividi un file';

  @override
  String get envoyAiActNoteCreate => 'Crea una nota';

  @override
  String get envoyAiActObsidian => 'Esporta note in Obsidian';

  @override
  String get envoyAiActNotesMcp => 'Invia note a uno strumento collegato';

  @override
  String get envoyAiActIpfs => 'Pubblica un file su IPFS';

  @override
  String get envoyAiActRevoke => 'Revoca l\'accesso di un agente';

  @override
  String get envoyAiActTaskCancel => 'Annulla un\'attività';

  @override
  String get envoyAiActAutopilot => 'Cerca nuovi amici';

  @override
  String get envoyAiActOther => 'EnvoyAI ha bisogno del tuo consenso';

  @override
  String get envoyAiFTo => 'A';

  @override
  String get envoyAiFMessage => 'Messaggio';

  @override
  String get envoyAiFFile => 'File';

  @override
  String get envoyAiFFiles => 'File';

  @override
  String get envoyAiFContent => 'Contenuto';

  @override
  String get envoyAiFFolder => 'Cartella';

  @override
  String get envoyAiFVisibility => 'Chi può vederlo';

  @override
  String get envoyAiFObsidian => 'Esporta anche in Obsidian';

  @override
  String get envoyAiFMcp => 'Invia anche a uno strumento collegato';

  @override
  String get envoyAiFDestination => 'Destinazione';

  @override
  String get envoyAiFReason => 'Motivo';

  @override
  String get envoyAiFNote => 'Nota';

  @override
  String get envoyAiFMaxReplies => 'Risposte massime';

  @override
  String get envoyAiFAgent => 'Agente';

  @override
  String get envoyAiFTask => 'Attività';

  @override
  String get envoyAiFMode => 'Modalità';

  @override
  String get envoyAiVPublic => 'Tutti';

  @override
  String get envoyAiVFriends => 'Amici';

  @override
  String get envoyAiVPrivate => 'Solo tu';

  @override
  String get envoyAiPostIn => 'Pubblica in';

  @override
  String get envoyAiEditSchedule => 'Modifica pianificazione';

  @override
  String get envoyAiDeleteSchedule => 'Eliminare questa pianificazione?';

  @override
  String envoyAiUnread(int count) {
    return 'Nuovi messaggi: $count';
  }

  @override
  String get envoyAiErrTooManyConversations =>
      'Hai troppe conversazioni. Eliminane prima una vecchia.';

  @override
  String get envoyAiErrConversationGone =>
      'Questa conversazione non esiste più.';

  @override
  String get envoyAiErrTooManySchedules =>
      'Hai troppe pianificazioni. Rimuovine prima una vecchia.';

  @override
  String get envoyAiErrScheduleGone => 'Questa pianificazione non esiste più.';

  @override
  String get envoyAiErrOwnerOnly =>
      'Solo il proprietario di questa casa può farlo.';

  @override
  String get envoyAiApprovals => 'Approvazioni';

  @override
  String get envoyAiNoApprovals => 'Non c\'è nulla da approvare.';

  @override
  String get envoyAiBackToMain => 'Torna alla conversazione principale';

  @override
  String get envoyAiNoPreview =>
      'Questo file non si può visualizzare qui. Salvalo o condividilo per aprirlo in un\'altra app.';

  @override
  String get envoyAiSaved => 'File salvato';

  @override
  String get envoyAiUpdateDesktop =>
      'Aggiorna EnvoyMesh sul computer per gestire le approvazioni qui.';

  @override
  String get envoyAiPlay => 'Riproduci';

  @override
  String get envoyAiPause => 'Pausa';
}
