import 'dart:async';

import 'package:flutter/foundation.dart';
import 'package:flutter/widgets.dart';
import 'package:flutter_localizations/flutter_localizations.dart';
import 'package:intl/intl.dart' as intl;

import 'app_localizations_de.dart';
import 'app_localizations_en.dart';
import 'app_localizations_fr.dart';
import 'app_localizations_it.dart';
import 'app_localizations_ja.dart';
import 'app_localizations_ko.dart';
import 'app_localizations_zh.dart';

// ignore_for_file: type=lint

/// Callers can lookup localized strings with an instance of AppLocalizations
/// returned by `AppLocalizations.of(context)`.
///
/// Applications need to include `AppLocalizations.delegate()` in their app's
/// `localizationDelegates` list, and the locales they support in the app's
/// `supportedLocales` list. For example:
///
/// ```dart
/// import 'l10n/app_localizations.dart';
///
/// return MaterialApp(
///   localizationsDelegates: AppLocalizations.localizationsDelegates,
///   supportedLocales: AppLocalizations.supportedLocales,
///   home: MyApplicationHome(),
/// );
/// ```
///
/// ## Update pubspec.yaml
///
/// Please make sure to update your pubspec.yaml to include the following
/// packages:
///
/// ```yaml
/// dependencies:
///   # Internationalization support.
///   flutter_localizations:
///     sdk: flutter
///   intl: any # Use the pinned version from flutter_localizations
///
///   # Rest of dependencies
/// ```
///
/// ## iOS Applications
///
/// iOS applications define key application metadata, including supported
/// locales, in an Info.plist file that is built into the application bundle.
/// To configure the locales supported by your app, you’ll need to edit this
/// file.
///
/// First, open your project’s ios/Runner.xcworkspace Xcode workspace file.
/// Then, in the Project Navigator, open the Info.plist file under the Runner
/// project’s Runner folder.
///
/// Next, select the Information Property List item, select Add Item from the
/// Editor menu, then select Localizations from the pop-up menu.
///
/// Select and expand the newly-created Localizations item then, for each
/// locale your application supports, add a new item and select the locale
/// you wish to add from the pop-up menu in the Value field. This list should
/// be consistent with the languages listed in the AppLocalizations.supportedLocales
/// property.
abstract class AppLocalizations {
  AppLocalizations(String locale)
    : localeName = intl.Intl.canonicalizedLocale(locale.toString());

  final String localeName;

  static AppLocalizations of(BuildContext context) {
    return Localizations.of<AppLocalizations>(context, AppLocalizations)!;
  }

  static const LocalizationsDelegate<AppLocalizations> delegate =
      _AppLocalizationsDelegate();

  /// A list of this localizations delegate along with the default localizations
  /// delegates.
  ///
  /// Returns a list of localizations delegates containing this delegate along with
  /// GlobalMaterialLocalizations.delegates.
  ///
  /// Additional delegates can be added by appending to this list in
  /// MaterialApp. This list does not have to be used at all if a custom list
  /// of delegates is preferred or required.
  static const List<LocalizationsDelegate<dynamic>> localizationsDelegates =
      <LocalizationsDelegate<dynamic>>[
        delegate,
        ...GlobalMaterialLocalizations.delegates,
      ];

  /// A list of this localizations delegate's supported locales.
  static const List<Locale> supportedLocales = <Locale>[
    Locale('en'),
    Locale('de'),
    Locale('fr'),
    Locale('it'),
    Locale('ja'),
    Locale('ko'),
    Locale('zh'),
  ];

  /// No description provided for @appTitle.
  ///
  /// In en, this message translates to:
  /// **'EnvoyGo'**
  String get appTitle;

  /// No description provided for @navChats.
  ///
  /// In en, this message translates to:
  /// **'Chats'**
  String get navChats;

  /// No description provided for @navInbox.
  ///
  /// In en, this message translates to:
  /// **'Inbox'**
  String get navInbox;

  /// No description provided for @navContent.
  ///
  /// In en, this message translates to:
  /// **'Content'**
  String get navContent;

  /// No description provided for @navSocial.
  ///
  /// In en, this message translates to:
  /// **'Social'**
  String get navSocial;

  /// No description provided for @navCoding.
  ///
  /// In en, this message translates to:
  /// **'Coding'**
  String get navCoding;

  /// No description provided for @codingHomePlaceholder.
  ///
  /// In en, this message translates to:
  /// **'Coding tasks from your home will appear here.'**
  String get codingHomePlaceholder;

  /// No description provided for @codingNewTaskTitle.
  ///
  /// In en, this message translates to:
  /// **'New task'**
  String get codingNewTaskTitle;

  /// No description provided for @codingNewTaskDesc.
  ///
  /// In en, this message translates to:
  /// **'Pick a coding agent, model, and project folder. The agent stays fixed for this task unless you change it later.'**
  String get codingNewTaskDesc;

  /// No description provided for @codingHarnessLabel.
  ///
  /// In en, this message translates to:
  /// **'Agent'**
  String get codingHarnessLabel;

  /// No description provided for @codingModelLabel.
  ///
  /// In en, this message translates to:
  /// **'Model'**
  String get codingModelLabel;

  /// No description provided for @codingModelHint.
  ///
  /// In en, this message translates to:
  /// **'This agent’s own login and default model'**
  String get codingModelHint;

  /// No description provided for @codingModelLoading.
  ///
  /// In en, this message translates to:
  /// **'Loading models…'**
  String get codingModelLoading;

  /// No description provided for @codingModelEmptyOption.
  ///
  /// In en, this message translates to:
  /// **'Agent default'**
  String get codingModelEmptyOption;

  /// No description provided for @codingProviderLabel.
  ///
  /// In en, this message translates to:
  /// **'Provider'**
  String get codingProviderLabel;

  /// No description provided for @codingProviderNone.
  ///
  /// In en, this message translates to:
  /// **'Agent login / default'**
  String get codingProviderNone;

  /// No description provided for @codingProviderOpenai.
  ///
  /// In en, this message translates to:
  /// **'OpenAI-compatible'**
  String get codingProviderOpenai;

  /// No description provided for @codingProviderAnthropic.
  ///
  /// In en, this message translates to:
  /// **'Anthropic-compatible'**
  String get codingProviderAnthropic;

  /// No description provided for @codingProviderHint.
  ///
  /// In en, this message translates to:
  /// **'Leave empty to use this agent’s own login. OpenAI-compatible or Anthropic-compatible needs an endpoint and a model id you type in.'**
  String get codingProviderHint;

  /// No description provided for @codingEndpointLabel.
  ///
  /// In en, this message translates to:
  /// **'Endpoint'**
  String get codingEndpointLabel;

  /// No description provided for @codingEndpointHint.
  ///
  /// In en, this message translates to:
  /// **'https://api.example.com/v1'**
  String get codingEndpointHint;

  /// No description provided for @codingApiKeyLabel.
  ///
  /// In en, this message translates to:
  /// **'API key'**
  String get codingApiKeyLabel;

  /// No description provided for @codingApiKeyHint.
  ///
  /// In en, this message translates to:
  /// **'Stored on your home computer for this task'**
  String get codingApiKeyHint;

  /// No description provided for @codingProjectSettingsTitle.
  ///
  /// In en, this message translates to:
  /// **'Project settings'**
  String get codingProjectSettingsTitle;

  /// No description provided for @codingProjectSettingsDesc.
  ///
  /// In en, this message translates to:
  /// **'Name and default coding agent for new tasks in this project. Existing tasks keep their own agent.'**
  String get codingProjectSettingsDesc;

  /// No description provided for @codingProjectSettingsSave.
  ///
  /// In en, this message translates to:
  /// **'Save'**
  String get codingProjectSettingsSave;

  /// No description provided for @codingProjectNameLabel.
  ///
  /// In en, this message translates to:
  /// **'Name'**
  String get codingProjectNameLabel;

  /// No description provided for @codingTaskAgentTitle.
  ///
  /// In en, this message translates to:
  /// **'Agent settings'**
  String get codingTaskAgentTitle;

  /// No description provided for @codingTaskAgentDesc.
  ///
  /// In en, this message translates to:
  /// **'This task only. Other tasks keep their agent. The project default is used only when you create a new task.'**
  String get codingTaskAgentDesc;

  /// No description provided for @codingTaskAgentSave.
  ///
  /// In en, this message translates to:
  /// **'Save'**
  String get codingTaskAgentSave;

  /// No description provided for @codingTaskAgentSwitchHint.
  ///
  /// In en, this message translates to:
  /// **'Switching the agent starts this task over with the new agent. Earlier messages stay with the previous one.'**
  String get codingTaskAgentSwitchHint;

  /// No description provided for @codingStartTask.
  ///
  /// In en, this message translates to:
  /// **'Start task'**
  String get codingStartTask;

  /// No description provided for @codingPiConsoleHint.
  ///
  /// In en, this message translates to:
  /// **'Local coding agent'**
  String get codingPiConsoleHint;

  /// No description provided for @codingEmptyTitle.
  ///
  /// In en, this message translates to:
  /// **'No tasks yet'**
  String get codingEmptyTitle;

  /// No description provided for @codingEmptyHint.
  ///
  /// In en, this message translates to:
  /// **'Start a coding task on your home computer.'**
  String get codingEmptyHint;

  /// No description provided for @codingHomeEmptyProjects.
  ///
  /// In en, this message translates to:
  /// **'Add a project to start. Then create a task under that project.'**
  String get codingHomeEmptyProjects;

  /// No description provided for @codingHomeAddProjectHint.
  ///
  /// In en, this message translates to:
  /// **'Register a folder on your home computer.'**
  String get codingHomeAddProjectHint;

  /// No description provided for @codingHomeNewTaskHint.
  ///
  /// In en, this message translates to:
  /// **'Pick a project and coding agent.'**
  String get codingHomeNewTaskHint;

  /// No description provided for @codingAddProjectTitle.
  ///
  /// In en, this message translates to:
  /// **'Add project'**
  String get codingAddProjectTitle;

  /// No description provided for @codingAddProjectDesc.
  ///
  /// In en, this message translates to:
  /// **'Register a folder as a project and choose its default coding agent.'**
  String get codingAddProjectDesc;

  /// No description provided for @codingAddProjectConfirm.
  ///
  /// In en, this message translates to:
  /// **'Add project'**
  String get codingAddProjectConfirm;

  /// No description provided for @codingAddProjectCta.
  ///
  /// In en, this message translates to:
  /// **'Add project'**
  String get codingAddProjectCta;

  /// No description provided for @codingRemoveFromCoding.
  ///
  /// In en, this message translates to:
  /// **'Remove from Coding'**
  String get codingRemoveFromCoding;

  /// No description provided for @codingRemoveProjectTitle.
  ///
  /// In en, this message translates to:
  /// **'Remove project from Coding?'**
  String get codingRemoveProjectTitle;

  /// No description provided for @codingRemoveProjectBody.
  ///
  /// In en, this message translates to:
  /// **'Remove “{title}” from Coding? Tasks under it leave Coding too. Your folder and files on disk are not deleted.'**
  String codingRemoveProjectBody(String title);

  /// No description provided for @codingCancelTurn.
  ///
  /// In en, this message translates to:
  /// **'Cancel'**
  String get codingCancelTurn;

  /// No description provided for @codingGated.
  ///
  /// In en, this message translates to:
  /// **'Coding isn’t available for this profile.'**
  String get codingGated;

  /// No description provided for @codingSectionProjects.
  ///
  /// In en, this message translates to:
  /// **'Projects'**
  String get codingSectionProjects;

  /// No description provided for @codingSectionTasks.
  ///
  /// In en, this message translates to:
  /// **'Tasks'**
  String get codingSectionTasks;

  /// No description provided for @codingHistoryAll.
  ///
  /// In en, this message translates to:
  /// **'All'**
  String get codingHistoryAll;

  /// No description provided for @codingHistoryNeedsYou.
  ///
  /// In en, this message translates to:
  /// **'Action'**
  String get codingHistoryNeedsYou;

  /// No description provided for @codingHistoryRecent.
  ///
  /// In en, this message translates to:
  /// **'Recent'**
  String get codingHistoryRecent;

  /// No description provided for @codingHistoryArchived.
  ///
  /// In en, this message translates to:
  /// **'Archived'**
  String get codingHistoryArchived;

  /// No description provided for @codingHistoryAllTasks.
  ///
  /// In en, this message translates to:
  /// **'All tasks'**
  String get codingHistoryAllTasks;

  /// No description provided for @codingSearchTitle.
  ///
  /// In en, this message translates to:
  /// **'Search Coding'**
  String get codingSearchTitle;

  /// No description provided for @codingSearchHint.
  ///
  /// In en, this message translates to:
  /// **'Projects, tasks, actions…'**
  String get codingSearchHint;

  /// No description provided for @codingSearchEmpty.
  ///
  /// In en, this message translates to:
  /// **'No matches.'**
  String get codingSearchEmpty;

  /// No description provided for @codingViewSearchKindAction.
  ///
  /// In en, this message translates to:
  /// **'Action'**
  String get codingViewSearchKindAction;

  /// No description provided for @codingSessionDrawerTitle.
  ///
  /// In en, this message translates to:
  /// **'Switch task'**
  String get codingSessionDrawerTitle;

  /// No description provided for @codingMoreActions.
  ///
  /// In en, this message translates to:
  /// **'More'**
  String get codingMoreActions;

  /// No description provided for @codingViewByProject.
  ///
  /// In en, this message translates to:
  /// **'Group by project'**
  String get codingViewByProject;

  /// No description provided for @codingViewAsList.
  ///
  /// In en, this message translates to:
  /// **'Show as list'**
  String get codingViewAsList;

  /// No description provided for @meOpenCodingHint.
  ///
  /// In en, this message translates to:
  /// **'Projects and coding tasks on your home computer'**
  String get meOpenCodingHint;

  /// No description provided for @codingSectionEnvoyHarness.
  ///
  /// In en, this message translates to:
  /// **'Envoy Harness'**
  String get codingSectionEnvoyHarness;

  /// No description provided for @codingSectionExtAgent.
  ///
  /// In en, this message translates to:
  /// **'Ext Agent'**
  String get codingSectionExtAgent;

  /// No description provided for @codingArchive.
  ///
  /// In en, this message translates to:
  /// **'Archive'**
  String get codingArchive;

  /// No description provided for @codingUnarchive.
  ///
  /// In en, this message translates to:
  /// **'Unarchive'**
  String get codingUnarchive;

  /// No description provided for @codingComposerModelHint.
  ///
  /// In en, this message translates to:
  /// **'Model'**
  String get codingComposerModelHint;

  /// No description provided for @codingModeAsk.
  ///
  /// In en, this message translates to:
  /// **'Ask'**
  String get codingModeAsk;

  /// No description provided for @codingModePlan.
  ///
  /// In en, this message translates to:
  /// **'Plan'**
  String get codingModePlan;

  /// No description provided for @codingModeCode.
  ///
  /// In en, this message translates to:
  /// **'Code'**
  String get codingModeCode;

  /// No description provided for @codingModeFast.
  ///
  /// In en, this message translates to:
  /// **'Fast'**
  String get codingModeFast;

  /// No description provided for @codingModeThink.
  ///
  /// In en, this message translates to:
  /// **'Think'**
  String get codingModeThink;

  /// No description provided for @codingImportSession.
  ///
  /// In en, this message translates to:
  /// **'Import session'**
  String get codingImportSession;

  /// No description provided for @codingPermSafe.
  ///
  /// In en, this message translates to:
  /// **'Safe default'**
  String get codingPermSafe;

  /// No description provided for @codingPermAsk.
  ///
  /// In en, this message translates to:
  /// **'Ask every time'**
  String get codingPermAsk;

  /// No description provided for @codingPermFull.
  ///
  /// In en, this message translates to:
  /// **'Full access (no ask)'**
  String get codingPermFull;

  /// No description provided for @codingAttachFile.
  ///
  /// In en, this message translates to:
  /// **'Attach file'**
  String get codingAttachFile;

  /// No description provided for @codingSchedulesTitle.
  ///
  /// In en, this message translates to:
  /// **'Scheduler'**
  String get codingSchedulesTitle;

  /// No description provided for @codingSchedulerActionFailed.
  ///
  /// In en, this message translates to:
  /// **'That didn’t work. Try again.'**
  String get codingSchedulerActionFailed;

  /// No description provided for @codingSchedulerListFailed.
  ///
  /// In en, this message translates to:
  /// **'Couldn’t load the scheduler. Try again.'**
  String get codingSchedulerListFailed;

  /// No description provided for @codingSchedulerNew.
  ///
  /// In en, this message translates to:
  /// **'Start a new task'**
  String get codingSchedulerNew;

  /// No description provided for @codingSchedulerEmpty.
  ///
  /// In en, this message translates to:
  /// **'Nothing scheduled yet. Schedule a task from its menu, or start a new one.'**
  String get codingSchedulerEmpty;

  /// No description provided for @codingSchedulerKindNew.
  ///
  /// In en, this message translates to:
  /// **'Starts a new task'**
  String get codingSchedulerKindNew;

  /// No description provided for @codingSchedulerKindContinue.
  ///
  /// In en, this message translates to:
  /// **'Continues this task'**
  String get codingSchedulerKindContinue;

  /// No description provided for @codingSchedulerDesc.
  ///
  /// In en, this message translates to:
  /// **'Run a prompt on a schedule. Continue a task you already have, or start a new one. Not Team jobs.'**
  String get codingSchedulerDesc;

  /// No description provided for @codingSchedulerTitle.
  ///
  /// In en, this message translates to:
  /// **'Scheduler'**
  String get codingSchedulerTitle;

  /// No description provided for @codingScheduleCreate.
  ///
  /// In en, this message translates to:
  /// **'Start a new task'**
  String get codingScheduleCreate;

  /// No description provided for @codingScheduleRunNow.
  ///
  /// In en, this message translates to:
  /// **'Run now'**
  String get codingScheduleRunNow;

  /// No description provided for @codingHarnessMinimax.
  ///
  /// In en, this message translates to:
  /// **'MiniMax Code'**
  String get codingHarnessMinimax;

  /// No description provided for @codingHarnessChecking.
  ///
  /// In en, this message translates to:
  /// **'Checking…'**
  String get codingHarnessChecking;

  /// No description provided for @codingHarnessNotReady.
  ///
  /// In en, this message translates to:
  /// **'Not ready'**
  String get codingHarnessNotReady;

  /// No description provided for @codingHarnessProbeUnknown.
  ///
  /// In en, this message translates to:
  /// **'Check install'**
  String get codingHarnessProbeUnknown;

  /// No description provided for @codingHarnessProbeHint.
  ///
  /// In en, this message translates to:
  /// **'Only agents that are ready on this home computer are listed. Install or check others in Settings → AI → Coding tools.'**
  String get codingHarnessProbeHint;

  /// No description provided for @codingHarnessNoneReady.
  ///
  /// In en, this message translates to:
  /// **'No ready agents yet. Install one in Settings → AI → Coding tools.'**
  String get codingHarnessNoneReady;

  /// No description provided for @codingHarnessHowToFix.
  ///
  /// In en, this message translates to:
  /// **'How to fix'**
  String get codingHarnessHowToFix;

  /// No description provided for @codingHarnessResolveTitle.
  ///
  /// In en, this message translates to:
  /// **'Set up {name}'**
  String codingHarnessResolveTitle(String name);

  /// No description provided for @codingHarnessResolveBody.
  ///
  /// In en, this message translates to:
  /// **'{name} isn’t ready on your home computer yet. Follow the steps below, then tap Refresh.'**
  String codingHarnessResolveBody(String name);

  /// No description provided for @codingHarnessInstallCmd.
  ///
  /// In en, this message translates to:
  /// **'Install command (run on home computer)'**
  String get codingHarnessInstallCmd;

  /// No description provided for @codingHarnessFirstRunCmd.
  ///
  /// In en, this message translates to:
  /// **'First-run command (run on home computer)'**
  String get codingHarnessFirstRunCmd;

  /// No description provided for @codingHarnessCopyCmd.
  ///
  /// In en, this message translates to:
  /// **'Copy command'**
  String get codingHarnessCopyCmd;

  /// No description provided for @codingHarnessCmdCopied.
  ///
  /// In en, this message translates to:
  /// **'Command copied'**
  String get codingHarnessCmdCopied;

  /// No description provided for @codingHarnessOpenDocs.
  ///
  /// In en, this message translates to:
  /// **'Open docs'**
  String get codingHarnessOpenDocs;

  /// No description provided for @codingHarnessOurGap.
  ///
  /// In en, this message translates to:
  /// **'This is a product limit — there is nothing to install on your computer for this agent.'**
  String get codingHarnessOurGap;

  /// No description provided for @codingAgentsSettingsTitle.
  ///
  /// In en, this message translates to:
  /// **'Coding tools'**
  String get codingAgentsSettingsTitle;

  /// No description provided for @codingAgentsSettingsIntro.
  ///
  /// In en, this message translates to:
  /// **'Envoy is built into EnvoyMesh for Coding. Pi and other tools are optional CLIs on your home computer — Coding just uses them when Ready. This page only checks Ready / Not ready.'**
  String get codingAgentsSettingsIntro;

  /// No description provided for @codingAgentsRecheck.
  ///
  /// In en, this message translates to:
  /// **'Check again'**
  String get codingAgentsRecheck;

  /// No description provided for @codingAgentsPiSettings.
  ///
  /// In en, this message translates to:
  /// **'Pi settings'**
  String get codingAgentsPiSettings;

  /// No description provided for @codingAgentsOnMachine.
  ///
  /// In en, this message translates to:
  /// **'On this machine · {ready}/{total} ready'**
  String codingAgentsOnMachine(int ready, int total);

  /// No description provided for @codingAgentsGroupBuiltIn.
  ///
  /// In en, this message translates to:
  /// **'In EnvoyMesh · {ready}/{total} ready'**
  String codingAgentsGroupBuiltIn(int ready, int total);

  /// No description provided for @codingAgentsGroupOptional.
  ///
  /// In en, this message translates to:
  /// **'Optional · {ready}/{total} ready'**
  String codingAgentsGroupOptional(int ready, int total);

  /// No description provided for @codingAgentsGroupExternal.
  ///
  /// In en, this message translates to:
  /// **'Used by Coding (not part of EnvoyMesh) · {ready}/{total} ready'**
  String codingAgentsGroupExternal(int ready, int total);

  /// No description provided for @codingAgentsExternalHint.
  ///
  /// In en, this message translates to:
  /// **'Install and sign in to these CLIs yourself. EnvoyMesh does not configure them — it only runs them when you pick one in Coding.'**
  String get codingAgentsExternalHint;

  /// No description provided for @codingStatusIdle.
  ///
  /// In en, this message translates to:
  /// **'Idle'**
  String get codingStatusIdle;

  /// No description provided for @codingExtHarnessHint.
  ///
  /// In en, this message translates to:
  /// **'Runs on your home computer via Ext Agent.'**
  String get codingExtHarnessHint;

  /// No description provided for @codingExtEmpty.
  ///
  /// In en, this message translates to:
  /// **'Ask {name} about this project. Each message runs as a one-shot CLI ask.'**
  String codingExtEmpty(String name);

  /// No description provided for @codingExtPlaceholder.
  ///
  /// In en, this message translates to:
  /// **'Message {name}…'**
  String codingExtPlaceholder(String name);

  /// No description provided for @codingExtNeedsInstall.
  ///
  /// In en, this message translates to:
  /// **'Install'**
  String get codingExtNeedsInstall;

  /// No description provided for @codingExtInstallHint.
  ///
  /// In en, this message translates to:
  /// **'Install {name} on your home computer to use it here.'**
  String codingExtInstallHint(String name);

  /// No description provided for @codingExtReady.
  ///
  /// In en, this message translates to:
  /// **'Ready'**
  String get codingExtReady;

  /// No description provided for @codingExtCheckInstall.
  ///
  /// In en, this message translates to:
  /// **'Check install'**
  String get codingExtCheckInstall;

  /// No description provided for @codingExtThinking.
  ///
  /// In en, this message translates to:
  /// **'Working…'**
  String get codingExtThinking;

  /// No description provided for @codingExtEmptyReply.
  ///
  /// In en, this message translates to:
  /// **'(empty reply)'**
  String get codingExtEmptyReply;

  /// No description provided for @codingExtSendFailed.
  ///
  /// In en, this message translates to:
  /// **'Failed to reach Ext Agent: {error}'**
  String codingExtSendFailed(String error);

  /// No description provided for @codingOpenReview.
  ///
  /// In en, this message translates to:
  /// **'Open review'**
  String get codingOpenReview;

  /// No description provided for @codingInviteReview.
  ///
  /// In en, this message translates to:
  /// **'Invite peer to review'**
  String get codingInviteReview;

  /// No description provided for @codingInviteReviewTitle.
  ///
  /// In en, this message translates to:
  /// **'Invite peer to review'**
  String get codingInviteReviewTitle;

  /// No description provided for @codingInviteReviewDesc.
  ///
  /// In en, this message translates to:
  /// **'Send a chat invite so a bonded friend can open “{title}” in read-only review mode.'**
  String codingInviteReviewDesc(String title);

  /// No description provided for @codingInviteReviewNoDirect.
  ///
  /// In en, this message translates to:
  /// **'No direct-bonded contacts yet. Bond with a friend first.'**
  String get codingInviteReviewNoDirect;

  /// No description provided for @codingInviteReviewSend.
  ///
  /// In en, this message translates to:
  /// **'Send invite'**
  String get codingInviteReviewSend;

  /// No description provided for @codingInviteReviewSending.
  ///
  /// In en, this message translates to:
  /// **'Sending…'**
  String get codingInviteReviewSending;

  /// No description provided for @codingInviteReviewSent.
  ///
  /// In en, this message translates to:
  /// **'Review invite sent.'**
  String get codingInviteReviewSent;

  /// No description provided for @codingInviteReviewFailed.
  ///
  /// In en, this message translates to:
  /// **'Couldn’t send the review invite. Try again.'**
  String get codingInviteReviewFailed;

  /// No description provided for @codingInviteReviewBondDenied.
  ///
  /// In en, this message translates to:
  /// **'That contact isn’t eligible for a review invite.'**
  String get codingInviteReviewBondDenied;

  /// No description provided for @codingInviteReviewOpenOnOwnerHome.
  ///
  /// In en, this message translates to:
  /// **'Open on the owner’s home node to review this task.'**
  String get codingInviteReviewOpenOnOwnerHome;

  /// No description provided for @codingRunMeshWork.
  ///
  /// In en, this message translates to:
  /// **'Run in Coding'**
  String get codingRunMeshWork;

  /// No description provided for @codingRunMeshWorkFailed.
  ///
  /// In en, this message translates to:
  /// **'Couldn’t start Coding from this work invite. Try again.'**
  String get codingRunMeshWorkFailed;

  /// No description provided for @codingInviteMeshWork.
  ///
  /// In en, this message translates to:
  /// **'Send Coding work to a friend'**
  String get codingInviteMeshWork;

  /// No description provided for @codingInviteMeshWorkTitle.
  ///
  /// In en, this message translates to:
  /// **'Send Coding work to a friend'**
  String get codingInviteMeshWorkTitle;

  /// No description provided for @codingInviteMeshWorkDesc.
  ///
  /// In en, this message translates to:
  /// **'Your friend can run this prompt in Coding on their home node. Task: “{title}”.'**
  String codingInviteMeshWorkDesc(String title);

  /// No description provided for @codingInviteMeshWorkPrompt.
  ///
  /// In en, this message translates to:
  /// **'Work prompt'**
  String get codingInviteMeshWorkPrompt;

  /// No description provided for @codingInviteMeshWorkNoDirect.
  ///
  /// In en, this message translates to:
  /// **'No direct-bonded contacts yet. Bond with a friend first.'**
  String get codingInviteMeshWorkNoDirect;

  /// No description provided for @codingInviteMeshWorkSent.
  ///
  /// In en, this message translates to:
  /// **'Coding work invite sent.'**
  String get codingInviteMeshWorkSent;

  /// No description provided for @codingInviteMeshWorkFailed.
  ///
  /// In en, this message translates to:
  /// **'Couldn’t send the work invite. Try again.'**
  String get codingInviteMeshWorkFailed;

  /// No description provided for @codingInviteMeshWorkBondDenied.
  ///
  /// In en, this message translates to:
  /// **'That contact isn’t eligible for a work invite.'**
  String get codingInviteMeshWorkBondDenied;

  /// No description provided for @codingMeshWorkTitle.
  ///
  /// In en, this message translates to:
  /// **'Mesh work'**
  String get codingMeshWorkTitle;

  /// No description provided for @codingMeshWorkDesc.
  ///
  /// In en, this message translates to:
  /// **'Pending prompts from bond chat or local queue. Run opens a Coding task on your home node.'**
  String get codingMeshWorkDesc;

  /// No description provided for @codingMeshWorkEmpty.
  ///
  /// In en, this message translates to:
  /// **'No pending items. Send an invite from a task, or accept one in chat.'**
  String get codingMeshWorkEmpty;

  /// No description provided for @codingMeshWorkListFailed.
  ///
  /// In en, this message translates to:
  /// **'Couldn’t load work items. Try again.'**
  String get codingMeshWorkListFailed;

  /// No description provided for @codingMeshWorkActionFailed.
  ///
  /// In en, this message translates to:
  /// **'That didn’t work. Try again.'**
  String get codingMeshWorkActionFailed;

  /// No description provided for @codingMeshWorkDismiss.
  ///
  /// In en, this message translates to:
  /// **'Dismiss'**
  String get codingMeshWorkDismiss;

  /// No description provided for @codingMeshWorkUntitled.
  ///
  /// In en, this message translates to:
  /// **'Coding work'**
  String get codingMeshWorkUntitled;

  /// No description provided for @codingMeshWorkSourceBond.
  ///
  /// In en, this message translates to:
  /// **'From a friend'**
  String get codingMeshWorkSourceBond;

  /// No description provided for @codingMeshWorkRunning.
  ///
  /// In en, this message translates to:
  /// **'Running…'**
  String get codingMeshWorkRunning;

  /// No description provided for @codingPermsUnavailable.
  ///
  /// In en, this message translates to:
  /// **'Perms unavailable'**
  String get codingPermsUnavailable;

  /// No description provided for @codingReviewOnlyBanner.
  ///
  /// In en, this message translates to:
  /// **'Review only — timeline and changes; tools and revert are disabled.'**
  String get codingReviewOnlyBanner;

  /// No description provided for @codingHeartbeatAdd.
  ///
  /// In en, this message translates to:
  /// **'Schedule this task…'**
  String get codingHeartbeatAdd;

  /// No description provided for @codingHeartbeatAddTitle.
  ///
  /// In en, this message translates to:
  /// **'Schedule this task'**
  String get codingHeartbeatAddTitle;

  /// No description provided for @codingHeartbeatAddDesc.
  ///
  /// In en, this message translates to:
  /// **'On a schedule, send a prompt to “{title}”. This continues the task you already have.'**
  String codingHeartbeatAddDesc(String title);

  /// No description provided for @codingHeartbeatDefaultName.
  ///
  /// In en, this message translates to:
  /// **'Scheduled · {title}'**
  String codingHeartbeatDefaultName(String title);

  /// No description provided for @codingHeartbeatDefaultPrompt.
  ///
  /// In en, this message translates to:
  /// **'Check progress on this task and continue useful next steps.'**
  String get codingHeartbeatDefaultPrompt;

  /// No description provided for @codingHeartbeatName.
  ///
  /// In en, this message translates to:
  /// **'Name'**
  String get codingHeartbeatName;

  /// No description provided for @codingHeartbeatSchedule.
  ///
  /// In en, this message translates to:
  /// **'Schedule'**
  String get codingHeartbeatSchedule;

  /// No description provided for @codingHeartbeatPreset5m.
  ///
  /// In en, this message translates to:
  /// **'5m'**
  String get codingHeartbeatPreset5m;

  /// No description provided for @codingHeartbeatPreset15m.
  ///
  /// In en, this message translates to:
  /// **'15m'**
  String get codingHeartbeatPreset15m;

  /// No description provided for @codingHeartbeatPreset1h.
  ///
  /// In en, this message translates to:
  /// **'1h'**
  String get codingHeartbeatPreset1h;

  /// No description provided for @codingHeartbeatPresetDaily.
  ///
  /// In en, this message translates to:
  /// **'Daily'**
  String get codingHeartbeatPresetDaily;

  /// No description provided for @codingHeartbeatPresetCustom.
  ///
  /// In en, this message translates to:
  /// **'Custom'**
  String get codingHeartbeatPresetCustom;

  /// No description provided for @codingHeartbeatPrompt.
  ///
  /// In en, this message translates to:
  /// **'Prompt'**
  String get codingHeartbeatPrompt;

  /// No description provided for @codingHeartbeatEnabled.
  ///
  /// In en, this message translates to:
  /// **'Enable now'**
  String get codingHeartbeatEnabled;

  /// No description provided for @codingHeartbeatSave.
  ///
  /// In en, this message translates to:
  /// **'Save'**
  String get codingHeartbeatSave;

  /// No description provided for @codingHeartbeatSaving.
  ///
  /// In en, this message translates to:
  /// **'Saving…'**
  String get codingHeartbeatSaving;

  /// No description provided for @codingHeartbeatSaved.
  ///
  /// In en, this message translates to:
  /// **'Saved.'**
  String get codingHeartbeatSaved;

  /// No description provided for @codingHeartbeatSaveFailed.
  ///
  /// In en, this message translates to:
  /// **'Couldn’t save. Try again.'**
  String get codingHeartbeatSaveFailed;

  /// No description provided for @codingHeartbeatInvalidCron.
  ///
  /// In en, this message translates to:
  /// **'Enter a valid 5-field cron (UTC).'**
  String get codingHeartbeatInvalidCron;

  /// No description provided for @codingHeartbeatListTitle.
  ///
  /// In en, this message translates to:
  /// **'Heartbeats'**
  String get codingHeartbeatListTitle;

  /// No description provided for @codingHeartbeatListDesc.
  ///
  /// In en, this message translates to:
  /// **'Scheduled prompts for existing Coding tasks. Not Team jobs.'**
  String get codingHeartbeatListDesc;

  /// No description provided for @codingHeartbeatEmpty.
  ///
  /// In en, this message translates to:
  /// **'No heartbeats yet. Add one from a task menu.'**
  String get codingHeartbeatEmpty;

  /// No description provided for @codingHeartbeatListFailed.
  ///
  /// In en, this message translates to:
  /// **'Couldn’t load heartbeats. Try again.'**
  String get codingHeartbeatListFailed;

  /// No description provided for @codingHeartbeatActionFailed.
  ///
  /// In en, this message translates to:
  /// **'That heartbeat action didn’t work. Try again.'**
  String get codingHeartbeatActionFailed;

  /// No description provided for @codingHeartbeatOn.
  ///
  /// In en, this message translates to:
  /// **'On'**
  String get codingHeartbeatOn;

  /// No description provided for @codingHeartbeatOff.
  ///
  /// In en, this message translates to:
  /// **'Paused'**
  String get codingHeartbeatOff;

  /// No description provided for @codingHeartbeatRuns.
  ///
  /// In en, this message translates to:
  /// **'{n} runs'**
  String codingHeartbeatRuns(int n);

  /// No description provided for @codingHeartbeatPause.
  ///
  /// In en, this message translates to:
  /// **'Pause'**
  String get codingHeartbeatPause;

  /// No description provided for @codingHeartbeatResume.
  ///
  /// In en, this message translates to:
  /// **'Resume'**
  String get codingHeartbeatResume;

  /// No description provided for @codingHeartbeatRunNow.
  ///
  /// In en, this message translates to:
  /// **'Run now'**
  String get codingHeartbeatRunNow;

  /// No description provided for @codingHeartbeatDelete.
  ///
  /// In en, this message translates to:
  /// **'Delete'**
  String get codingHeartbeatDelete;

  /// No description provided for @piEmptyTitle.
  ///
  /// In en, this message translates to:
  /// **'Pi — your local coding agent'**
  String get piEmptyTitle;

  /// No description provided for @piEmptyBody.
  ///
  /// In en, this message translates to:
  /// **'Ask Pi to write code, refactor a file, explain an error, or run a shell command. Pi runs on your home computer — it does not access your mesh contacts or knowledge.'**
  String get piEmptyBody;

  /// No description provided for @piPromptPlaceholder.
  ///
  /// In en, this message translates to:
  /// **'Ask Pi to code, refactor, or explain…'**
  String get piPromptPlaceholder;

  /// No description provided for @piThinking.
  ///
  /// In en, this message translates to:
  /// **'Pi is thinking…'**
  String get piThinking;

  /// No description provided for @piSend.
  ///
  /// In en, this message translates to:
  /// **'Send'**
  String get piSend;

  /// No description provided for @piAllow.
  ///
  /// In en, this message translates to:
  /// **'Allow'**
  String get piAllow;

  /// No description provided for @piDeny.
  ///
  /// In en, this message translates to:
  /// **'Deny'**
  String get piDeny;

  /// No description provided for @piProposalTitle.
  ///
  /// In en, this message translates to:
  /// **'Pi wants to: {title}'**
  String piProposalTitle(String title);

  /// No description provided for @piProposalTimedOut.
  ///
  /// In en, this message translates to:
  /// **'Tool request timed out (Pi skipped it).'**
  String get piProposalTimedOut;

  /// No description provided for @piProposalRespondFailed.
  ///
  /// In en, this message translates to:
  /// **'Failed to deliver response: {error}'**
  String piProposalRespondFailed(String error);

  /// No description provided for @piSendFailed.
  ///
  /// In en, this message translates to:
  /// **'Failed to reach Pi: {error}'**
  String piSendFailed(String error);

  /// No description provided for @piDisabledHint.
  ///
  /// In en, this message translates to:
  /// **'Pi is disabled. Enable it in Settings → AI.'**
  String get piDisabledHint;

  /// No description provided for @piNotInstalledHint.
  ///
  /// In en, this message translates to:
  /// **'Pi is not installed on your home computer. Install the Pi CLI to use it.'**
  String get piNotInstalledHint;

  /// No description provided for @piErrorHint.
  ///
  /// In en, this message translates to:
  /// **'Pi is not ready: {error}'**
  String piErrorHint(String error);

  /// No description provided for @piStartingHint.
  ///
  /// In en, this message translates to:
  /// **'Pi is starting — try again in a moment.'**
  String get piStartingHint;

  /// No description provided for @piStartAction.
  ///
  /// In en, this message translates to:
  /// **'Start Pi'**
  String get piStartAction;

  /// No description provided for @piStateReady.
  ///
  /// In en, this message translates to:
  /// **'Ready'**
  String get piStateReady;

  /// No description provided for @piStateStarting.
  ///
  /// In en, this message translates to:
  /// **'Starting'**
  String get piStateStarting;

  /// No description provided for @piStateDisabled.
  ///
  /// In en, this message translates to:
  /// **'Disabled'**
  String get piStateDisabled;

  /// No description provided for @piStateNotInstalled.
  ///
  /// In en, this message translates to:
  /// **'Not installed'**
  String get piStateNotInstalled;

  /// No description provided for @piStateError.
  ///
  /// In en, this message translates to:
  /// **'Error'**
  String get piStateError;

  /// No description provided for @piStateStopped.
  ///
  /// In en, this message translates to:
  /// **'Stopped'**
  String get piStateStopped;

  /// No description provided for @socialContextPhone.
  ///
  /// In en, this message translates to:
  /// **'On this phone'**
  String get socialContextPhone;

  /// No description provided for @socialContextHome.
  ///
  /// In en, this message translates to:
  /// **'Home'**
  String get socialContextHome;

  /// No description provided for @socialContextSheetTitle.
  ///
  /// In en, this message translates to:
  /// **'Social identity'**
  String get socialContextSheetTitle;

  /// No description provided for @socialContextPhoneSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Independent mesh persona on this device'**
  String get socialContextPhoneSubtitle;

  /// No description provided for @socialContextHomeSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Use your home node (thin client)'**
  String get socialContextHomeSubtitle;

  /// No description provided for @socialContextNoHome.
  ///
  /// In en, this message translates to:
  /// **'No home paired yet — pair a computer to use Home Social.'**
  String get socialContextNoHome;

  /// No description provided for @socialHomeOnlyTitle.
  ///
  /// In en, this message translates to:
  /// **'Available on Home'**
  String get socialHomeOnlyTitle;

  /// No description provided for @socialHomeOnlyBody.
  ///
  /// In en, this message translates to:
  /// **'Switch Social identity to a paired home computer for this feature. On this phone supports chats, contacts, and discover.'**
  String get socialHomeOnlyBody;

  /// No description provided for @socialPhoneMeshStarting.
  ///
  /// In en, this message translates to:
  /// **'Starting phone mesh…'**
  String get socialPhoneMeshStarting;

  /// No description provided for @crossPersonaSuggestionsTitle.
  ///
  /// In en, this message translates to:
  /// **'Also know them on this phone?'**
  String get crossPersonaSuggestionsTitle;

  /// No description provided for @crossPersonaSuggestionsSubtitle.
  ///
  /// In en, this message translates to:
  /// **'People you already bonded on Home. Saying Hello starts a separate bond on this phone — chats stay separate.'**
  String get crossPersonaSuggestionsSubtitle;

  /// No description provided for @crossPersonaFromHome.
  ///
  /// In en, this message translates to:
  /// **'Bonded on Home'**
  String get crossPersonaFromHome;

  /// No description provided for @crossPersonaFromPhone.
  ///
  /// In en, this message translates to:
  /// **'Bonded on this phone'**
  String get crossPersonaFromPhone;

  /// No description provided for @crossPersonaSayHello.
  ///
  /// In en, this message translates to:
  /// **'Say Hello'**
  String get crossPersonaSayHello;

  /// No description provided for @crossPersonaDismiss.
  ///
  /// In en, this message translates to:
  /// **'Dismiss'**
  String get crossPersonaDismiss;

  /// No description provided for @crossPersonaHelloSent.
  ///
  /// In en, this message translates to:
  /// **'Hello sent. They still need to accept on this identity.'**
  String get crossPersonaHelloSent;

  /// No description provided for @crossPersonaHelloFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not send Hello.'**
  String get crossPersonaHelloFailed;

  /// No description provided for @navTerminal.
  ///
  /// In en, this message translates to:
  /// **'Terminals'**
  String get navTerminal;

  /// No description provided for @navKnowledge.
  ///
  /// In en, this message translates to:
  /// **'Knowledge'**
  String get navKnowledge;

  /// No description provided for @navMe.
  ///
  /// In en, this message translates to:
  /// **'Me'**
  String get navMe;

  /// No description provided for @contentExplore.
  ///
  /// In en, this message translates to:
  /// **'Explore'**
  String get contentExplore;

  /// No description provided for @socialDiscover.
  ///
  /// In en, this message translates to:
  /// **'Discover'**
  String get socialDiscover;

  /// No description provided for @marketTitle.
  ///
  /// In en, this message translates to:
  /// **'Market'**
  String get marketTitle;

  /// No description provided for @marketPaneBrowse.
  ///
  /// In en, this message translates to:
  /// **'Browse'**
  String get marketPaneBrowse;

  /// No description provided for @marketPaneShop.
  ///
  /// In en, this message translates to:
  /// **'My Shop'**
  String get marketPaneShop;

  /// No description provided for @marketBrowseEmptyTitle.
  ///
  /// In en, this message translates to:
  /// **'No peer listings yet'**
  String get marketBrowseEmptyTitle;

  /// No description provided for @marketBrowseEmptyDesc.
  ///
  /// In en, this message translates to:
  /// **'Listings from friends and strangers appear when peers answer your search, or after bonded friends publish. Try a keyword, or open My Shop.'**
  String get marketBrowseEmptyDesc;

  /// No description provided for @marketSearchPlaceholder.
  ///
  /// In en, this message translates to:
  /// **'Search books, electronics, tags…'**
  String get marketSearchPlaceholder;

  /// No description provided for @marketSearchSubmit.
  ///
  /// In en, this message translates to:
  /// **'Search'**
  String get marketSearchSubmit;

  /// No description provided for @marketSearchIdleHint.
  ///
  /// In en, this message translates to:
  /// **'Try a keyword, or tap a suggestion below.'**
  String get marketSearchIdleHint;

  /// No description provided for @marketSearchNoResults.
  ///
  /// In en, this message translates to:
  /// **'No listings matched “{query}”.'**
  String marketSearchNoResults(String query);

  /// No description provided for @marketChipBooks.
  ///
  /// In en, this message translates to:
  /// **'Books'**
  String get marketChipBooks;

  /// No description provided for @marketChipElectronics.
  ///
  /// In en, this message translates to:
  /// **'Electronics'**
  String get marketChipElectronics;

  /// No description provided for @marketChipClothing.
  ///
  /// In en, this message translates to:
  /// **'Clothing'**
  String get marketChipClothing;

  /// No description provided for @marketChipHome.
  ///
  /// In en, this message translates to:
  /// **'Home'**
  String get marketChipHome;

  /// No description provided for @marketChipDigital.
  ///
  /// In en, this message translates to:
  /// **'Digital'**
  String get marketChipDigital;

  /// No description provided for @marketClearHistory.
  ///
  /// In en, this message translates to:
  /// **'Clear history'**
  String get marketClearHistory;

  /// No description provided for @marketHistoryCleared.
  ///
  /// In en, this message translates to:
  /// **'Search history cleared.'**
  String get marketHistoryCleared;

  /// No description provided for @marketMessageSeller.
  ///
  /// In en, this message translates to:
  /// **'Message seller'**
  String get marketMessageSeller;

  /// No description provided for @marketSellerLabel.
  ///
  /// In en, this message translates to:
  /// **'Seller'**
  String get marketSellerLabel;

  /// No description provided for @marketShareLink.
  ///
  /// In en, this message translates to:
  /// **'Copy link'**
  String get marketShareLink;

  /// No description provided for @marketShareCopied.
  ///
  /// In en, this message translates to:
  /// **'Share link copied.'**
  String get marketShareCopied;

  /// No description provided for @marketInquireDefault.
  ///
  /// In en, this message translates to:
  /// **'Hi — interested in “{title}”. Is it still available?'**
  String marketInquireDefault(String title);

  /// No description provided for @marketInquireSent.
  ///
  /// In en, this message translates to:
  /// **'Message sent. Opening chat…'**
  String get marketInquireSent;

  /// No description provided for @marketNotConnected.
  ///
  /// In en, this message translates to:
  /// **'Not connected to home — pair to view your shop.'**
  String get marketNotConnected;

  /// No description provided for @marketNoListings.
  ///
  /// In en, this message translates to:
  /// **'No listings yet. Tap Add from photo to create one, or edit on Social.'**
  String get marketNoListings;

  /// No description provided for @marketUntitled.
  ///
  /// In en, this message translates to:
  /// **'Untitled listing'**
  String get marketUntitled;

  /// No description provided for @marketVisibilityPublicShort.
  ///
  /// In en, this message translates to:
  /// **'Public'**
  String get marketVisibilityPublicShort;

  /// No description provided for @marketVisibilityBondsShort.
  ///
  /// In en, this message translates to:
  /// **'Bonds only'**
  String get marketVisibilityBondsShort;

  /// No description provided for @marketStatusActive.
  ///
  /// In en, this message translates to:
  /// **'For sale'**
  String get marketStatusActive;

  /// No description provided for @marketStatusReserved.
  ///
  /// In en, this message translates to:
  /// **'Reserved'**
  String get marketStatusReserved;

  /// No description provided for @marketStatusSold.
  ///
  /// In en, this message translates to:
  /// **'Sold'**
  String get marketStatusSold;

  /// No description provided for @marketStatusWithdrawn.
  ///
  /// In en, this message translates to:
  /// **'Withdrawn'**
  String get marketStatusWithdrawn;

  /// No description provided for @marketTagsLabel.
  ///
  /// In en, this message translates to:
  /// **'Tags'**
  String get marketTagsLabel;

  /// No description provided for @marketEditOnSocialHint.
  ///
  /// In en, this message translates to:
  /// **'You can also create and edit listings on the home-node Social Market tab.'**
  String get marketEditOnSocialHint;

  /// No description provided for @marketCaptureAddFromPhoto.
  ///
  /// In en, this message translates to:
  /// **'Add from photo'**
  String get marketCaptureAddFromPhoto;

  /// No description provided for @marketCaptureCamera.
  ///
  /// In en, this message translates to:
  /// **'Take photo'**
  String get marketCaptureCamera;

  /// No description provided for @marketCaptureGallery.
  ///
  /// In en, this message translates to:
  /// **'Choose from gallery'**
  String get marketCaptureGallery;

  /// No description provided for @marketCaptureNotesTitle.
  ///
  /// In en, this message translates to:
  /// **'Describe the item'**
  String get marketCaptureNotesTitle;

  /// No description provided for @marketCaptureNotesHint.
  ///
  /// In en, this message translates to:
  /// **'Title on the first line, then details…'**
  String get marketCaptureNotesHint;

  /// No description provided for @marketCaptureContinue.
  ///
  /// In en, this message translates to:
  /// **'Continue'**
  String get marketCaptureContinue;

  /// No description provided for @marketCaptureReviewTitle.
  ///
  /// In en, this message translates to:
  /// **'Review listing'**
  String get marketCaptureReviewTitle;

  /// No description provided for @marketCaptureTitleLabel.
  ///
  /// In en, this message translates to:
  /// **'Title'**
  String get marketCaptureTitleLabel;

  /// No description provided for @marketCaptureDescriptionLabel.
  ///
  /// In en, this message translates to:
  /// **'Description'**
  String get marketCaptureDescriptionLabel;

  /// No description provided for @marketCapturePriceLabel.
  ///
  /// In en, this message translates to:
  /// **'Price'**
  String get marketCapturePriceLabel;

  /// No description provided for @marketCaptureCurrencyLabel.
  ///
  /// In en, this message translates to:
  /// **'Currency'**
  String get marketCaptureCurrencyLabel;

  /// No description provided for @marketCaptureVisibilityLabel.
  ///
  /// In en, this message translates to:
  /// **'Who can find this'**
  String get marketCaptureVisibilityLabel;

  /// No description provided for @marketCapturePublish.
  ///
  /// In en, this message translates to:
  /// **'Publish'**
  String get marketCapturePublish;

  /// No description provided for @marketCapturePublished.
  ///
  /// In en, this message translates to:
  /// **'Listing published on your home node.'**
  String get marketCapturePublished;

  /// No description provided for @marketCaptureTitleRequired.
  ///
  /// In en, this message translates to:
  /// **'Add a title before publishing.'**
  String get marketCaptureTitleRequired;

  /// No description provided for @marketSellerSuggestedReply.
  ///
  /// In en, this message translates to:
  /// **'Suggested reply from listing'**
  String get marketSellerSuggestedReply;

  /// No description provided for @marketMarkReserved.
  ///
  /// In en, this message translates to:
  /// **'Mark reserved'**
  String get marketMarkReserved;

  /// No description provided for @marketMarkSold.
  ///
  /// In en, this message translates to:
  /// **'Mark sold'**
  String get marketMarkSold;

  /// No description provided for @marketMarkAvailable.
  ///
  /// In en, this message translates to:
  /// **'Mark available'**
  String get marketMarkAvailable;

  /// No description provided for @marketRelist.
  ///
  /// In en, this message translates to:
  /// **'Relist'**
  String get marketRelist;

  /// No description provided for @marketStatusUpdated.
  ///
  /// In en, this message translates to:
  /// **'Listing status updated.'**
  String get marketStatusUpdated;

  /// No description provided for @marketPaymentHint.
  ///
  /// In en, this message translates to:
  /// **'Agree payment with the seller outside EnvoyMesh — Envoy doesn’t hold money.'**
  String get marketPaymentHint;

  /// No description provided for @marketBlockSeller.
  ///
  /// In en, this message translates to:
  /// **'Block'**
  String get marketBlockSeller;

  /// No description provided for @marketReportSeller.
  ///
  /// In en, this message translates to:
  /// **'Report'**
  String get marketReportSeller;

  /// No description provided for @marketConfirmBlock.
  ///
  /// In en, this message translates to:
  /// **'Block this seller? Their listings will hide from your Browse.'**
  String get marketConfirmBlock;

  /// No description provided for @marketConfirmReport.
  ///
  /// In en, this message translates to:
  /// **'Report and block this seller? This stays on your node (no central review yet).'**
  String get marketConfirmReport;

  /// No description provided for @marketFilterCategory.
  ///
  /// In en, this message translates to:
  /// **'Category'**
  String get marketFilterCategory;

  /// No description provided for @marketFilterAnyCategory.
  ///
  /// In en, this message translates to:
  /// **'Any category'**
  String get marketFilterAnyCategory;

  /// No description provided for @marketFilterMinPrice.
  ///
  /// In en, this message translates to:
  /// **'Min price'**
  String get marketFilterMinPrice;

  /// No description provided for @marketFilterMaxPrice.
  ///
  /// In en, this message translates to:
  /// **'Max price'**
  String get marketFilterMaxPrice;

  /// No description provided for @marketFilterCurrency.
  ///
  /// In en, this message translates to:
  /// **'Currency'**
  String get marketFilterCurrency;

  /// No description provided for @termEmptyHint.
  ///
  /// In en, this message translates to:
  /// **'Start a Pi coding session or a shell terminal on your home node.'**
  String get termEmptyHint;

  /// No description provided for @commonCancel.
  ///
  /// In en, this message translates to:
  /// **'Cancel'**
  String get commonCancel;

  /// No description provided for @commonConfirm.
  ///
  /// In en, this message translates to:
  /// **'Confirm'**
  String get commonConfirm;

  /// No description provided for @homeFolderDrives.
  ///
  /// In en, this message translates to:
  /// **'Drives'**
  String get homeFolderDrives;

  /// No description provided for @homeFolderComputer.
  ///
  /// In en, this message translates to:
  /// **'Computer'**
  String get homeFolderComputer;

  /// No description provided for @homeFolderHome.
  ///
  /// In en, this message translates to:
  /// **'Home'**
  String get homeFolderHome;

  /// No description provided for @homeFolderParent.
  ///
  /// In en, this message translates to:
  /// **'↑ Parent folder'**
  String get homeFolderParent;

  /// No description provided for @homeFolderNoSubfolders.
  ///
  /// In en, this message translates to:
  /// **'No subfolders'**
  String get homeFolderNoSubfolders;

  /// No description provided for @commonSave.
  ///
  /// In en, this message translates to:
  /// **'Save'**
  String get commonSave;

  /// No description provided for @commonDelete.
  ///
  /// In en, this message translates to:
  /// **'Delete'**
  String get commonDelete;

  /// No description provided for @commonRetry.
  ///
  /// In en, this message translates to:
  /// **'Retry'**
  String get commonRetry;

  /// No description provided for @commonClose.
  ///
  /// In en, this message translates to:
  /// **'Close'**
  String get commonClose;

  /// No description provided for @commonLoading.
  ///
  /// In en, this message translates to:
  /// **'Loading…'**
  String get commonLoading;

  /// No description provided for @commonError.
  ///
  /// In en, this message translates to:
  /// **'Something went wrong'**
  String get commonError;

  /// No description provided for @commonReconnect.
  ///
  /// In en, this message translates to:
  /// **'Reconnect'**
  String get commonReconnect;

  /// No description provided for @commonSwitch.
  ///
  /// In en, this message translates to:
  /// **'Switch'**
  String get commonSwitch;

  /// No description provided for @commonPair.
  ///
  /// In en, this message translates to:
  /// **'Pair'**
  String get commonPair;

  /// No description provided for @commonUnpair.
  ///
  /// In en, this message translates to:
  /// **'Unpair'**
  String get commonUnpair;

  /// No description provided for @commonCreate.
  ///
  /// In en, this message translates to:
  /// **'Create'**
  String get commonCreate;

  /// No description provided for @commonRename.
  ///
  /// In en, this message translates to:
  /// **'Rename'**
  String get commonRename;

  /// No description provided for @languageTitle.
  ///
  /// In en, this message translates to:
  /// **'Language'**
  String get languageTitle;

  /// No description provided for @languageSubtitle.
  ///
  /// In en, this message translates to:
  /// **'App language for menus and labels'**
  String get languageSubtitle;

  /// No description provided for @languageSystem.
  ///
  /// In en, this message translates to:
  /// **'System default'**
  String get languageSystem;

  /// No description provided for @languageSystemDesc.
  ///
  /// In en, this message translates to:
  /// **'Follow the device language'**
  String get languageSystemDesc;

  /// No description provided for @meConnectedNode.
  ///
  /// In en, this message translates to:
  /// **'Connected Node'**
  String get meConnectedNode;

  /// No description provided for @meNotConnected.
  ///
  /// In en, this message translates to:
  /// **'Not connected'**
  String get meNotConnected;

  /// No description provided for @meNotConnectedHint.
  ///
  /// In en, this message translates to:
  /// **'Pair with a home node to get started'**
  String get meNotConnectedHint;

  /// No description provided for @meReconnect.
  ///
  /// In en, this message translates to:
  /// **'Reconnect'**
  String get meReconnect;

  /// No description provided for @meSwitch.
  ///
  /// In en, this message translates to:
  /// **'Switch'**
  String get meSwitch;

  /// No description provided for @meRepair.
  ///
  /// In en, this message translates to:
  /// **'Re-pair'**
  String get meRepair;

  /// No description provided for @meReconnectNow.
  ///
  /// In en, this message translates to:
  /// **'Reconnect now'**
  String get meReconnectNow;

  /// No description provided for @meUnpair.
  ///
  /// In en, this message translates to:
  /// **'Unpair'**
  String get meUnpair;

  /// No description provided for @meBrowser.
  ///
  /// In en, this message translates to:
  /// **'Browser'**
  String get meBrowser;

  /// No description provided for @meBrowserHint.
  ///
  /// In en, this message translates to:
  /// **'Open envoy:// pages — or use the Content tab for My Site'**
  String get meBrowserHint;

  /// No description provided for @meMyShop.
  ///
  /// In en, this message translates to:
  /// **'My Shop'**
  String get meMyShop;

  /// No description provided for @meMyShopHint.
  ///
  /// In en, this message translates to:
  /// **'Browse listings and add from photo on your phone'**
  String get meMyShopHint;

  /// No description provided for @meAiEngine.
  ///
  /// In en, this message translates to:
  /// **'AI Engine'**
  String get meAiEngine;

  /// No description provided for @meAiEngineHint.
  ///
  /// In en, this message translates to:
  /// **'Bridge + OpenClaw toggles. Tap to configure.'**
  String get meAiEngineHint;

  /// No description provided for @meRecentTeamJobs.
  ///
  /// In en, this message translates to:
  /// **'Recent team jobs'**
  String get meRecentTeamJobs;

  /// No description provided for @meRecentTeamJobsHint.
  ///
  /// In en, this message translates to:
  /// **'Browse finished multi-agent jobs'**
  String get meRecentTeamJobsHint;

  /// No description provided for @meActiveTeamJobs.
  ///
  /// In en, this message translates to:
  /// **'Active team jobs'**
  String get meActiveTeamJobs;

  /// No description provided for @meActiveTeamJobsHint.
  ///
  /// In en, this message translates to:
  /// **'Watch running team jobs'**
  String get meActiveTeamJobsHint;

  /// No description provided for @mePairNewNode.
  ///
  /// In en, this message translates to:
  /// **'Pair New Node'**
  String get mePairNewNode;

  /// No description provided for @mePairNewNodeHint.
  ///
  /// In en, this message translates to:
  /// **'Add another home node'**
  String get mePairNewNodeHint;

  /// No description provided for @meSettings.
  ///
  /// In en, this message translates to:
  /// **'Settings'**
  String get meSettings;

  /// No description provided for @autonomySummaryTitle.
  ///
  /// In en, this message translates to:
  /// **'While you were away'**
  String get autonomySummaryTitle;

  /// No description provided for @autonomySummarySubtitle.
  ///
  /// In en, this message translates to:
  /// **'What EnvoyAI did in the background'**
  String get autonomySummarySubtitle;

  /// No description provided for @autonomySummaryHint.
  ///
  /// In en, this message translates to:
  /// **'Headlines from your home node’s autonomy digest — same facts as asking “what did you do?”'**
  String get autonomySummaryHint;

  /// No description provided for @autonomySummaryRefresh.
  ///
  /// In en, this message translates to:
  /// **'Refresh'**
  String get autonomySummaryRefresh;

  /// No description provided for @autonomySummaryEmpty.
  ///
  /// In en, this message translates to:
  /// **'No background autonomy yet today.'**
  String get autonomySummaryEmpty;

  /// No description provided for @autonomySummaryOffline.
  ///
  /// In en, this message translates to:
  /// **'Connect to your home node to see this summary.'**
  String get autonomySummaryOffline;

  /// No description provided for @autonomySummaryUnavailable.
  ///
  /// In en, this message translates to:
  /// **'Digest isn’t available right now.'**
  String get autonomySummaryUnavailable;

  /// No description provided for @meAiModel.
  ///
  /// In en, this message translates to:
  /// **'AI Model'**
  String get meAiModel;

  /// No description provided for @meEnvoyLocal.
  ///
  /// In en, this message translates to:
  /// **'Envoy Local'**
  String get meEnvoyLocal;

  /// No description provided for @meEnvoyLocalHint.
  ///
  /// In en, this message translates to:
  /// **'Home-node local model (download & start on the computer)'**
  String get meEnvoyLocalHint;

  /// No description provided for @mePiAgent.
  ///
  /// In en, this message translates to:
  /// **'Coding tools'**
  String get mePiAgent;

  /// No description provided for @mePiAgentHint.
  ///
  /// In en, this message translates to:
  /// **'Built-in Envoy plus optional Pi and external CLIs Coding can use'**
  String get mePiAgentHint;

  /// No description provided for @meDarkMode.
  ///
  /// In en, this message translates to:
  /// **'Dark mode'**
  String get meDarkMode;

  /// No description provided for @meDarkModeHint.
  ///
  /// In en, this message translates to:
  /// **'Follow system setting'**
  String get meDarkModeHint;

  /// No description provided for @mePushNotifications.
  ///
  /// In en, this message translates to:
  /// **'Push notifications'**
  String get mePushNotifications;

  /// No description provided for @meMobileNode.
  ///
  /// In en, this message translates to:
  /// **'Mobile node on this phone'**
  String get meMobileNode;

  /// No description provided for @meMobileNodeHint.
  ///
  /// In en, this message translates to:
  /// **'Use this phone as its own EnvoyMesh peer: nearby discovery and phone-to-phone chat without a home node. Off by default while it is still being investigated.'**
  String get meMobileNodeHint;

  /// No description provided for @mePushNotificationsHint.
  ///
  /// In en, this message translates to:
  /// **'Alerts when the app is in the background'**
  String get mePushNotificationsHint;

  /// No description provided for @meUnpairDevice.
  ///
  /// In en, this message translates to:
  /// **'Unpair This Device'**
  String get meUnpairDevice;

  /// No description provided for @meUnpairDeviceHint.
  ///
  /// In en, this message translates to:
  /// **'Disconnect and remove all data'**
  String get meUnpairDeviceHint;

  /// No description provided for @meUnpairConfirmTitle.
  ///
  /// In en, this message translates to:
  /// **'Unpair?'**
  String get meUnpairConfirmTitle;

  /// No description provided for @meUnpairConfirmBody.
  ///
  /// In en, this message translates to:
  /// **'This removes the pairing and local chats for this home node on this device.'**
  String get meUnpairConfirmBody;

  /// No description provided for @meUnpairedSnack.
  ///
  /// In en, this message translates to:
  /// **'Unpaired. Local chats and data removed.'**
  String get meUnpairedSnack;

  /// No description provided for @meUnpairFailed.
  ///
  /// In en, this message translates to:
  /// **'Unpair failed: {error}'**
  String meUnpairFailed(String error);

  /// No description provided for @meEditProfile.
  ///
  /// In en, this message translates to:
  /// **'Edit profile'**
  String get meEditProfile;

  /// No description provided for @meProfileUpdateFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not update profile: {error}'**
  String meProfileUpdateFailed(String error);

  /// No description provided for @mePublicAccess.
  ///
  /// In en, this message translates to:
  /// **'Direct home address'**
  String get mePublicAccess;

  /// No description provided for @mePort.
  ///
  /// In en, this message translates to:
  /// **'Port'**
  String get mePort;

  /// No description provided for @mePublicAccessSaved.
  ///
  /// In en, this message translates to:
  /// **'Direct address saved — reconnecting…'**
  String get mePublicAccessSaved;

  /// No description provided for @meFamilyProfile.
  ///
  /// In en, this message translates to:
  /// **'Family profile'**
  String get meFamilyProfile;

  /// No description provided for @meFamilyProfileHint.
  ///
  /// In en, this message translates to:
  /// **'Family · Chats and Me'**
  String get meFamilyProfileHint;

  /// No description provided for @mePreferences.
  ///
  /// In en, this message translates to:
  /// **'Preferences'**
  String get mePreferences;

  /// No description provided for @meViewEditProfile.
  ///
  /// In en, this message translates to:
  /// **'View & edit profile'**
  String get meViewEditProfile;

  /// No description provided for @meEditNameAvatar.
  ///
  /// In en, this message translates to:
  /// **'Edit name & avatar'**
  String get meEditNameAvatar;

  /// No description provided for @meDisplayName.
  ///
  /// In en, this message translates to:
  /// **'Display name'**
  String get meDisplayName;

  /// No description provided for @meAvatarColor.
  ///
  /// In en, this message translates to:
  /// **'Avatar color (hex)'**
  String get meAvatarColor;

  /// No description provided for @meMorePaired.
  ///
  /// In en, this message translates to:
  /// **'+{count} more paired'**
  String meMorePaired(int count);

  /// No description provided for @meSessionExpired.
  ///
  /// In en, this message translates to:
  /// **'Session expired for {name}'**
  String meSessionExpired(String name);

  /// No description provided for @meDisconnectedFrom.
  ///
  /// In en, this message translates to:
  /// **'Disconnected from {name}'**
  String meDisconnectedFrom(String name);

  /// No description provided for @meUnpairConfirmBodyNamed.
  ///
  /// In en, this message translates to:
  /// **'This will disconnect and remove all local chats and data for {name}.'**
  String meUnpairConfirmBodyNamed(String name);

  /// No description provided for @meTeamJobs.
  ///
  /// In en, this message translates to:
  /// **'Team jobs'**
  String get meTeamJobs;

  /// No description provided for @meStartTeamJobHint.
  ///
  /// In en, this message translates to:
  /// **'Preview a plan and launch on the home node'**
  String get meStartTeamJobHint;

  /// No description provided for @meAiModelHint.
  ///
  /// In en, this message translates to:
  /// **'Provider used for the assistant on this home node'**
  String get meAiModelHint;

  /// No description provided for @mePiAgentHintLong.
  ///
  /// In en, this message translates to:
  /// **'See built-in Envoy and whether optional Pi or external CLIs Coding can use are Ready'**
  String get mePiAgentHintLong;

  /// No description provided for @mePushNotificationsHintLong.
  ///
  /// In en, this message translates to:
  /// **'Get notified about new messages, contact requests, and approvals when the app is in the background.'**
  String get mePushNotificationsHintLong;

  /// No description provided for @meRecentTeamJobsHintLong.
  ///
  /// In en, this message translates to:
  /// **'View job reports published on the home node'**
  String get meRecentTeamJobsHintLong;

  /// No description provided for @meActiveTeamJobsHintLong.
  ///
  /// In en, this message translates to:
  /// **'Monitor in-progress team jobs on the home node'**
  String get meActiveTeamJobsHintLong;

  /// No description provided for @inboxTitle.
  ///
  /// In en, this message translates to:
  /// **'Inbox'**
  String get inboxTitle;

  /// No description provided for @inboxEmpty.
  ///
  /// In en, this message translates to:
  /// **'No notifications yet'**
  String get inboxEmpty;

  /// No description provided for @inboxEmptyHint.
  ///
  /// In en, this message translates to:
  /// **'Bond requests and feed updates will show up here'**
  String get inboxEmptyHint;

  /// No description provided for @contentFeed.
  ///
  /// In en, this message translates to:
  /// **'Feed'**
  String get contentFeed;

  /// No description provided for @contentBlog.
  ///
  /// In en, this message translates to:
  /// **'Blog'**
  String get contentBlog;

  /// No description provided for @contentPeople.
  ///
  /// In en, this message translates to:
  /// **'People'**
  String get contentPeople;

  /// No description provided for @contentMyFiles.
  ///
  /// In en, this message translates to:
  /// **'My Files'**
  String get contentMyFiles;

  /// No description provided for @contentKnowledge.
  ///
  /// In en, this message translates to:
  /// **'Knowledge'**
  String get contentKnowledge;

  /// No description provided for @knowledgeTitle.
  ///
  /// In en, this message translates to:
  /// **'Knowledge'**
  String get knowledgeTitle;

  /// No description provided for @knowledgeLede.
  ///
  /// In en, this message translates to:
  /// **'Your vault knowledge base — notes under notes/ power EnvoyAI. Documents stay as originals.'**
  String get knowledgeLede;

  /// No description provided for @knowledgePanelBrowse.
  ///
  /// In en, this message translates to:
  /// **'Browse'**
  String get knowledgePanelBrowse;

  /// No description provided for @knowledgePanelAsk.
  ///
  /// In en, this message translates to:
  /// **'Ask'**
  String get knowledgePanelAsk;

  /// No description provided for @knowledgePanelPlugins.
  ///
  /// In en, this message translates to:
  /// **'Plugins'**
  String get knowledgePanelPlugins;

  /// No description provided for @knowledgePanelSetup.
  ///
  /// In en, this message translates to:
  /// **'Setup'**
  String get knowledgePanelSetup;

  /// No description provided for @knowledgeAskHint.
  ///
  /// In en, this message translates to:
  /// **'Answers use notes and documents on this node. Peers only see what you Publish.'**
  String get knowledgeAskHint;

  /// No description provided for @knowledgeAskHeading.
  ///
  /// In en, this message translates to:
  /// **'Ask your vault'**
  String get knowledgeAskHeading;

  /// No description provided for @knowledgeAskLabel.
  ///
  /// In en, this message translates to:
  /// **'Question'**
  String get knowledgeAskLabel;

  /// No description provided for @knowledgeAskPlaceholder.
  ///
  /// In en, this message translates to:
  /// **'What did I write about onboarding?'**
  String get knowledgeAskPlaceholder;

  /// No description provided for @knowledgeAskSubmit.
  ///
  /// In en, this message translates to:
  /// **'Ask'**
  String get knowledgeAskSubmit;

  /// No description provided for @knowledgeAskBusy.
  ///
  /// In en, this message translates to:
  /// **'Searching…'**
  String get knowledgeAskBusy;

  /// No description provided for @knowledgeAskAnswerHeading.
  ///
  /// In en, this message translates to:
  /// **'Answer'**
  String get knowledgeAskAnswerHeading;

  /// No description provided for @knowledgeAskEmptyAnswer.
  ///
  /// In en, this message translates to:
  /// **'No answer returned. Check Setup → enable vault knowledge and rebuild the index.'**
  String get knowledgeAskEmptyAnswer;

  /// No description provided for @knowledgeAskContinueEnvoyAi.
  ///
  /// In en, this message translates to:
  /// **'Open in EnvoyAI'**
  String get knowledgeAskContinueEnvoyAi;

  /// No description provided for @knowledgeAskEnvoyAiHint.
  ///
  /// In en, this message translates to:
  /// **'For multi-turn chat with tools, continue in EnvoyAI.'**
  String get knowledgeAskEnvoyAiHint;

  /// No description provided for @knowledgeLibraryHeading.
  ///
  /// In en, this message translates to:
  /// **'Your files'**
  String get knowledgeLibraryHeading;

  /// No description provided for @knowledgeLibraryCaption.
  ///
  /// In en, this message translates to:
  /// **'Notes, documents, and what you’ve published.'**
  String get knowledgeLibraryCaption;

  /// No description provided for @knowledgeEmbedGateTitleNeeded.
  ///
  /// In en, this message translates to:
  /// **'Embedding model required'**
  String get knowledgeEmbedGateTitleNeeded;

  /// No description provided for @knowledgeEmbedGateTitleDownloading.
  ///
  /// In en, this message translates to:
  /// **'Downloading embedding model…'**
  String get knowledgeEmbedGateTitleDownloading;

  /// No description provided for @knowledgeEmbedGateTitleError.
  ///
  /// In en, this message translates to:
  /// **'Embedding setup failed'**
  String get knowledgeEmbedGateTitleError;

  /// No description provided for @knowledgeEmbedGateBodyNeeded.
  ///
  /// In en, this message translates to:
  /// **'Vault Ask needs a local embedding model on your home node. Browse works without it. Download starts automatically when the app launches — you can also start or retry from Setup.'**
  String get knowledgeEmbedGateBodyNeeded;

  /// No description provided for @knowledgeEmbedGateBodyDownloading.
  ///
  /// In en, this message translates to:
  /// **'Download is running on your home node (started with the app). You can leave this screen; Ask unlocks when the embedder is ready.'**
  String get knowledgeEmbedGateBodyDownloading;

  /// No description provided for @knowledgeEmbedGateBodyError.
  ///
  /// In en, this message translates to:
  /// **'The embedding runtime or model could not be installed on the home node. Retry the download, or fix Setup on the desktop app. Browse still works.'**
  String get knowledgeEmbedGateBodyError;

  /// No description provided for @knowledgeEmbedGateDownload.
  ///
  /// In en, this message translates to:
  /// **'Download on home'**
  String get knowledgeEmbedGateDownload;

  /// No description provided for @knowledgeEmbedGateDownloading.
  ///
  /// In en, this message translates to:
  /// **'Downloading…'**
  String get knowledgeEmbedGateDownloading;

  /// No description provided for @knowledgeEmbedGateRetry.
  ///
  /// In en, this message translates to:
  /// **'Retry download'**
  String get knowledgeEmbedGateRetry;

  /// No description provided for @knowledgeEmbedGateOpenSetup.
  ///
  /// In en, this message translates to:
  /// **'Open Setup'**
  String get knowledgeEmbedGateOpenSetup;

  /// No description provided for @knowledgeEmbedGateBackgroundHint.
  ///
  /// In en, this message translates to:
  /// **'Safe to keep using other parts of the app while this finishes.'**
  String get knowledgeEmbedGateBackgroundHint;

  /// No description provided for @knowledgeEmbedGateStripNeeded.
  ///
  /// In en, this message translates to:
  /// **'Ask needs an embedding model on home — Browse still works'**
  String get knowledgeEmbedGateStripNeeded;

  /// No description provided for @knowledgeEmbedGateStripDownloading.
  ///
  /// In en, this message translates to:
  /// **'Embedding model downloading on home — Ask waits; Browse works'**
  String get knowledgeEmbedGateStripDownloading;

  /// No description provided for @knowledgeEmbedGateStripError.
  ///
  /// In en, this message translates to:
  /// **'Embedding setup failed on home — retry in Setup. Browse still works'**
  String get knowledgeEmbedGateStripError;

  /// No description provided for @knowledgeEmbedGateDownloadStarted.
  ///
  /// In en, this message translates to:
  /// **'Embedding download started on home'**
  String get knowledgeEmbedGateDownloadStarted;

  /// No description provided for @knowledgeEmbedGateBlockedToast.
  ///
  /// In en, this message translates to:
  /// **'Finish embedding setup before asking the vault.'**
  String get knowledgeEmbedGateBlockedToast;

  /// No description provided for @knowledgeEmbedGatePhaseDetecting.
  ///
  /// In en, this message translates to:
  /// **'Detecting platform…'**
  String get knowledgeEmbedGatePhaseDetecting;

  /// No description provided for @knowledgeEmbedGatePhaseDownloadingRuntime.
  ///
  /// In en, this message translates to:
  /// **'Downloading llama.cpp runtime…'**
  String get knowledgeEmbedGatePhaseDownloadingRuntime;

  /// No description provided for @knowledgeEmbedGatePhaseExtracting.
  ///
  /// In en, this message translates to:
  /// **'Extracting runtime…'**
  String get knowledgeEmbedGatePhaseExtracting;

  /// No description provided for @knowledgeEmbedGatePhaseDownloadingModel.
  ///
  /// In en, this message translates to:
  /// **'Downloading embedding model…'**
  String get knowledgeEmbedGatePhaseDownloadingModel;

  /// No description provided for @knowledgeEmbedGatePhaseStarting.
  ///
  /// In en, this message translates to:
  /// **'Starting embedder…'**
  String get knowledgeEmbedGatePhaseStarting;

  /// No description provided for @knowledgeEmbedGatePhaseDownloading.
  ///
  /// In en, this message translates to:
  /// **'Downloading…'**
  String get knowledgeEmbedGatePhaseDownloading;

  /// No description provided for @knowledgeEmbedGateStepsAria.
  ///
  /// In en, this message translates to:
  /// **'Embedding install steps'**
  String get knowledgeEmbedGateStepsAria;

  /// No description provided for @knowledgePluginsLede.
  ///
  /// In en, this message translates to:
  /// **'Optional connectors. Notion needs an MCP URL — not the Notion app.'**
  String get knowledgePluginsLede;

  /// No description provided for @knowledgePluginsObsidianTitle.
  ///
  /// In en, this message translates to:
  /// **'Obsidian'**
  String get knowledgePluginsObsidianTitle;

  /// No description provided for @knowledgePluginsObsidianDesc.
  ///
  /// In en, this message translates to:
  /// **'Enrich vault notes. Desktop app optional.'**
  String get knowledgePluginsObsidianDesc;

  /// No description provided for @knowledgePluginsNotionTitle.
  ///
  /// In en, this message translates to:
  /// **'Notion (via MCP)'**
  String get knowledgePluginsNotionTitle;

  /// No description provided for @knowledgePluginsNotionDesc.
  ///
  /// In en, this message translates to:
  /// **'Browse and search via MCP. Soft-fails without a URL.'**
  String get knowledgePluginsNotionDesc;

  /// No description provided for @knowledgePluginsMcpUrl.
  ///
  /// In en, this message translates to:
  /// **'MCP server URL'**
  String get knowledgePluginsMcpUrl;

  /// No description provided for @knowledgePluginsMcpTool.
  ///
  /// In en, this message translates to:
  /// **'Search tool name'**
  String get knowledgePluginsMcpTool;

  /// No description provided for @knowledgePluginsSyncNow.
  ///
  /// In en, this message translates to:
  /// **'Sync now'**
  String get knowledgePluginsSyncNow;

  /// No description provided for @knowledgePluginsLinkedVaultLabel.
  ///
  /// In en, this message translates to:
  /// **'Linked Obsidian vault path(s)'**
  String get knowledgePluginsLinkedVaultLabel;

  /// No description provided for @knowledgePluginsLinkedVaultHint.
  ///
  /// In en, this message translates to:
  /// **'/path/to/ObsidianVault'**
  String get knowledgePluginsLinkedVaultHint;

  /// No description provided for @knowledgePluginsLinkedVaultEmpty.
  ///
  /// In en, this message translates to:
  /// **'No linked vaults yet.'**
  String get knowledgePluginsLinkedVaultEmpty;

  /// No description provided for @knowledgePluginsLinkedVaultRemove.
  ///
  /// In en, this message translates to:
  /// **'Remove'**
  String get knowledgePluginsLinkedVaultRemove;

  /// No description provided for @knowledgePluginsLinkedVaultAdd.
  ///
  /// In en, this message translates to:
  /// **'Add vault folder…'**
  String get knowledgePluginsLinkedVaultAdd;

  /// No description provided for @knowledgePluginsLinkedVaultPickTitle.
  ///
  /// In en, this message translates to:
  /// **'Choose Obsidian vault folder'**
  String get knowledgePluginsLinkedVaultPickTitle;

  /// No description provided for @knowledgePluginsLinkedVaultHelper.
  ///
  /// In en, this message translates to:
  /// **'Vaults from Obsidian on this home computer are linked automatically. Remove a row to unlink (it will not auto-link again). Add vault folder… for more.'**
  String get knowledgePluginsLinkedVaultHelper;

  /// No description provided for @knowledgePluginsOpenObsidian.
  ///
  /// In en, this message translates to:
  /// **'Open Obsidian'**
  String get knowledgePluginsOpenObsidian;

  /// No description provided for @knowledgePluginsOpenNotion.
  ///
  /// In en, this message translates to:
  /// **'Open Notion'**
  String get knowledgePluginsOpenNotion;

  /// No description provided for @knowledgePluginsOpeningApp.
  ///
  /// In en, this message translates to:
  /// **'Opening…'**
  String get knowledgePluginsOpeningApp;

  /// No description provided for @knowledgePluginsOpenAppFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not open the app on this computer.'**
  String get knowledgePluginsOpenAppFailed;

  /// No description provided for @knowledgePluginsOpenedWebsite.
  ///
  /// In en, this message translates to:
  /// **'App not installed locally — opened the official website on the home computer.'**
  String get knowledgePluginsOpenedWebsite;

  /// No description provided for @knowledgePluginsDownloadObsidian.
  ///
  /// In en, this message translates to:
  /// **'Download Obsidian'**
  String get knowledgePluginsDownloadObsidian;

  /// No description provided for @knowledgePluginsDownloadNotion.
  ///
  /// In en, this message translates to:
  /// **'Download Notion'**
  String get knowledgePluginsDownloadNotion;

  /// No description provided for @knowledgePluginsLinkedVaultAutoOne.
  ///
  /// In en, this message translates to:
  /// **'Linked Obsidian vault found on this computer.'**
  String get knowledgePluginsLinkedVaultAutoOne;

  /// No description provided for @knowledgePluginsLinkedVaultAutoMany.
  ///
  /// In en, this message translates to:
  /// **'Linked {count} Obsidian vaults found on this computer.'**
  String knowledgePluginsLinkedVaultAutoMany(int count);

  /// No description provided for @knowledgeHubImportObsidianAll.
  ///
  /// In en, this message translates to:
  /// **'Import all linked'**
  String get knowledgeHubImportObsidianAll;

  /// No description provided for @knowledgeHubImportNotionVisible.
  ///
  /// In en, this message translates to:
  /// **'Import visible cards'**
  String get knowledgeHubImportNotionVisible;

  /// No description provided for @knowledgeHubExportToObsidian.
  ///
  /// In en, this message translates to:
  /// **'Export to Obsidian'**
  String get knowledgeHubExportToObsidian;

  /// No description provided for @knowledgeHubExportToNotion.
  ///
  /// In en, this message translates to:
  /// **'Export to Notion/MCP'**
  String get knowledgeHubExportToNotion;

  /// No description provided for @knowledgeHubImportObsidianOk.
  ///
  /// In en, this message translates to:
  /// **'Imported {count} Obsidian note(s)'**
  String knowledgeHubImportObsidianOk(int count);

  /// No description provided for @knowledgeHubImportNotionOk.
  ///
  /// In en, this message translates to:
  /// **'Imported {count} Notion/MCP note(s)'**
  String knowledgeHubImportNotionOk(int count);

  /// No description provided for @knowledgeHubExportObsidianOk.
  ///
  /// In en, this message translates to:
  /// **'Exported {count} note(s) to Obsidian'**
  String knowledgeHubExportObsidianOk(int count);

  /// No description provided for @knowledgeHubExportNotionOk.
  ///
  /// In en, this message translates to:
  /// **'Exported {count} note(s) via MCP'**
  String knowledgeHubExportNotionOk(int count);

  /// No description provided for @knowledgeHubImportFailed.
  ///
  /// In en, this message translates to:
  /// **'Import failed'**
  String get knowledgeHubImportFailed;

  /// No description provided for @knowledgeHubExportFailed.
  ///
  /// In en, this message translates to:
  /// **'Export failed'**
  String get knowledgeHubExportFailed;

  /// No description provided for @knowledgeHubImportMcpEmpty.
  ///
  /// In en, this message translates to:
  /// **'No live MCP cards to import — refresh Browse'**
  String get knowledgeHubImportMcpEmpty;

  /// No description provided for @knowledgeHubExportEmpty.
  ///
  /// In en, this message translates to:
  /// **'No vault Markdown notes to export'**
  String get knowledgeHubExportEmpty;

  /// No description provided for @knowledgeHubShareVaultOnly.
  ///
  /// In en, this message translates to:
  /// **'Share works for vault files only — import first'**
  String get knowledgeHubShareVaultOnly;

  /// No description provided for @knowledgeHubMcpListError.
  ///
  /// In en, this message translates to:
  /// **'MCP list: {error}'**
  String knowledgeHubMcpListError(String error);

  /// No description provided for @knowledgeSetupHint.
  ///
  /// In en, this message translates to:
  /// **'Index status and retrieval. Chat models stay in Me → AI Model.'**
  String get knowledgeSetupHint;

  /// No description provided for @knowledgeSetupEmbeddingHint.
  ///
  /// In en, this message translates to:
  /// **'Embeddings use Envoy Local on this device. For OpenAI or Ollama, open Settings → AI on your home computer.'**
  String get knowledgeSetupEmbeddingHint;

  /// No description provided for @knowledgeSetupEnabled.
  ///
  /// In en, this message translates to:
  /// **'Enable vault knowledge'**
  String get knowledgeSetupEnabled;

  /// No description provided for @knowledgeSetupStatusHint.
  ///
  /// In en, this message translates to:
  /// **'Tap Rebuild to refresh the vector index.'**
  String get knowledgeSetupStatusHint;

  /// No description provided for @knowledgeSetupReindex.
  ///
  /// In en, this message translates to:
  /// **'Rebuild index'**
  String get knowledgeSetupReindex;

  /// No description provided for @knowledgeSetupReindexDone.
  ///
  /// In en, this message translates to:
  /// **'Reindex started'**
  String get knowledgeSetupReindexDone;

  /// No description provided for @knowledgeSetupReindexConfirm.
  ///
  /// In en, this message translates to:
  /// **'Rebuild the vault vector index on the home node?'**
  String get knowledgeSetupReindexConfirm;

  /// No description provided for @knowledgeSetupTestEmbedding.
  ///
  /// In en, this message translates to:
  /// **'Test embedding'**
  String get knowledgeSetupTestEmbedding;

  /// No description provided for @knowledgeSetupTestEmbeddingBusy.
  ///
  /// In en, this message translates to:
  /// **'Testing…'**
  String get knowledgeSetupTestEmbeddingBusy;

  /// No description provided for @knowledgeSetupTestEmbeddingOk.
  ///
  /// In en, this message translates to:
  /// **'Embedding OK — {dimensions} dims in {latencyMs} ms'**
  String knowledgeSetupTestEmbeddingOk(int dimensions, int latencyMs);

  /// No description provided for @knowledgeSetupTestEmbeddingFail.
  ///
  /// In en, this message translates to:
  /// **'Embedding failed: {error}'**
  String knowledgeSetupTestEmbeddingFail(String error);

  /// No description provided for @knowledgeSetupRagMode.
  ///
  /// In en, this message translates to:
  /// **'Retrieval mode'**
  String get knowledgeSetupRagMode;

  /// No description provided for @knowledgeSetupRagHybrid.
  ///
  /// In en, this message translates to:
  /// **'Hybrid'**
  String get knowledgeSetupRagHybrid;

  /// No description provided for @knowledgeSetupRagVector.
  ///
  /// In en, this message translates to:
  /// **'Vector'**
  String get knowledgeSetupRagVector;

  /// No description provided for @knowledgeSetupRagLexical.
  ///
  /// In en, this message translates to:
  /// **'Lexical'**
  String get knowledgeSetupRagLexical;

  /// No description provided for @knowledgeSetupSnippetLimit.
  ///
  /// In en, this message translates to:
  /// **'Vault snippets per answer'**
  String get knowledgeSetupSnippetLimit;

  /// No description provided for @knowledgeBrowseIndexIndexingProgress.
  ///
  /// In en, this message translates to:
  /// **'Indexing {processed}/{total}…'**
  String knowledgeBrowseIndexIndexingProgress(int processed, int total);

  /// No description provided for @knowledgeHubOpenPlugins.
  ///
  /// In en, this message translates to:
  /// **'Open Plugins'**
  String get knowledgeHubOpenPlugins;

  /// No description provided for @knowledgeNoteNewTitle.
  ///
  /// In en, this message translates to:
  /// **'New note'**
  String get knowledgeNoteNewTitle;

  /// No description provided for @knowledgeNoteEditTitle.
  ///
  /// In en, this message translates to:
  /// **'Edit note'**
  String get knowledgeNoteEditTitle;

  /// No description provided for @knowledgeNoteFilename.
  ///
  /// In en, this message translates to:
  /// **'Filename'**
  String get knowledgeNoteFilename;

  /// No description provided for @knowledgeNoteFilenameRequired.
  ///
  /// In en, this message translates to:
  /// **'Enter a note filename'**
  String get knowledgeNoteFilenameRequired;

  /// No description provided for @knowledgeNoteContent.
  ///
  /// In en, this message translates to:
  /// **'Markdown'**
  String get knowledgeNoteContent;

  /// No description provided for @knowledgeNoteSensitivity.
  ///
  /// In en, this message translates to:
  /// **'Visibility'**
  String get knowledgeNoteSensitivity;

  /// No description provided for @knowledgeNotePrivate.
  ///
  /// In en, this message translates to:
  /// **'Private'**
  String get knowledgeNotePrivate;

  /// No description provided for @knowledgeNoteFriends.
  ///
  /// In en, this message translates to:
  /// **'Friends'**
  String get knowledgeNoteFriends;

  /// No description provided for @knowledgeNotePublished.
  ///
  /// In en, this message translates to:
  /// **'Published'**
  String get knowledgeNotePublished;

  /// No description provided for @knowledgeNoteAlsoBlog.
  ///
  /// In en, this message translates to:
  /// **'Also publish as blog'**
  String get knowledgeNoteAlsoBlog;

  /// No description provided for @knowledgeFilePreview.
  ///
  /// In en, this message translates to:
  /// **'Preview'**
  String get knowledgeFilePreview;

  /// No description provided for @knowledgeFileOpenOnHome.
  ///
  /// In en, this message translates to:
  /// **'Open on home'**
  String get knowledgeFileOpenOnHome;

  /// No description provided for @knowledgeFileOpenedOnHome.
  ///
  /// In en, this message translates to:
  /// **'Opened on the home computer'**
  String get knowledgeFileOpenedOnHome;

  /// No description provided for @knowledgeFilePublish.
  ///
  /// In en, this message translates to:
  /// **'Publish'**
  String get knowledgeFilePublish;

  /// No description provided for @knowledgeFileMakePrivate.
  ///
  /// In en, this message translates to:
  /// **'Make private'**
  String get knowledgeFileMakePrivate;

  /// No description provided for @knowledgeBrowseImportAndPublish.
  ///
  /// In en, this message translates to:
  /// **'Import and publish'**
  String get knowledgeBrowseImportAndPublish;

  /// No description provided for @knowledgeBrowsePublishImportOnly.
  ///
  /// In en, this message translates to:
  /// **'Import this note into the vault first, then you can publish it.'**
  String get knowledgeBrowsePublishImportOnly;

  /// No description provided for @knowledgeBrowsePublishImportNoDoc.
  ///
  /// In en, this message translates to:
  /// **'Imported, but could not publish yet — try Publish again from the imported note.'**
  String get knowledgeBrowsePublishImportNoDoc;

  /// No description provided for @knowledgeBrowseImportedAndPublished.
  ///
  /// In en, this message translates to:
  /// **'Imported and published'**
  String get knowledgeBrowseImportedAndPublished;

  /// No description provided for @knowledgeBrowsePublishImportHint.
  ///
  /// In en, this message translates to:
  /// **'Import into vault and publish for mesh discovery'**
  String get knowledgeBrowsePublishImportHint;

  /// No description provided for @knowledgeFileMore.
  ///
  /// In en, this message translates to:
  /// **'More actions'**
  String get knowledgeFileMore;

  /// No description provided for @knowledgeFileConvert.
  ///
  /// In en, this message translates to:
  /// **'Convert to Markdown note'**
  String get knowledgeFileConvert;

  /// No description provided for @knowledgeFileConvertOk.
  ///
  /// In en, this message translates to:
  /// **'Saved Markdown note {path}'**
  String knowledgeFileConvertOk(String path);

  /// No description provided for @knowledgeFileConvertFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not convert to Markdown'**
  String get knowledgeFileConvertFailed;

  /// No description provided for @knowledgeFileDeleteTitle.
  ///
  /// In en, this message translates to:
  /// **'Delete file?'**
  String get knowledgeFileDeleteTitle;

  /// No description provided for @knowledgeFileDeleteBody.
  ///
  /// In en, this message translates to:
  /// **'Delete “{title}” from the home vault?'**
  String knowledgeFileDeleteBody(String title);

  /// No description provided for @knowledgeFileDeleteConfirm.
  ///
  /// In en, this message translates to:
  /// **'Delete'**
  String get knowledgeFileDeleteConfirm;

  /// No description provided for @meKnowledge.
  ///
  /// In en, this message translates to:
  /// **'Knowledge setup'**
  String get meKnowledge;

  /// No description provided for @meKnowledgeHint.
  ///
  /// In en, this message translates to:
  /// **'Index and retrieval for vault Ask'**
  String get meKnowledgeHint;

  /// No description provided for @meKnowledgePlugins.
  ///
  /// In en, this message translates to:
  /// **'Knowledge plugins'**
  String get meKnowledgePlugins;

  /// No description provided for @meKnowledgePluginsHint.
  ///
  /// In en, this message translates to:
  /// **'Obsidian link and Notion/MCP'**
  String get meKnowledgePluginsHint;

  /// No description provided for @knowledgeBrowseFilterAll.
  ///
  /// In en, this message translates to:
  /// **'All'**
  String get knowledgeBrowseFilterAll;

  /// No description provided for @knowledgeBrowseFiltersLabel.
  ///
  /// In en, this message translates to:
  /// **'SHOW'**
  String get knowledgeBrowseFiltersLabel;

  /// No description provided for @knowledgeBrowseFilterNotes.
  ///
  /// In en, this message translates to:
  /// **'Notes'**
  String get knowledgeBrowseFilterNotes;

  /// No description provided for @knowledgeBrowseFilterObsidian.
  ///
  /// In en, this message translates to:
  /// **'Obsidian'**
  String get knowledgeBrowseFilterObsidian;

  /// No description provided for @knowledgeBrowseFilterNotion.
  ///
  /// In en, this message translates to:
  /// **'Notion'**
  String get knowledgeBrowseFilterNotion;

  /// No description provided for @knowledgeBrowseFilterBlog.
  ///
  /// In en, this message translates to:
  /// **'Blog'**
  String get knowledgeBrowseFilterBlog;

  /// No description provided for @knowledgeBrowseFilterDocuments.
  ///
  /// In en, this message translates to:
  /// **'Documents'**
  String get knowledgeBrowseFilterDocuments;

  /// No description provided for @knowledgeBrowseFilterPublished.
  ///
  /// In en, this message translates to:
  /// **'Published'**
  String get knowledgeBrowseFilterPublished;

  /// No description provided for @knowledgeBrowseIndexReady.
  ///
  /// In en, this message translates to:
  /// **'{count} indexed'**
  String knowledgeBrowseIndexReady(int count);

  /// No description provided for @knowledgeBrowseIndexReadyLinked.
  ///
  /// In en, this message translates to:
  /// **'{count} indexed · {linked} linked Obsidian'**
  String knowledgeBrowseIndexReadyLinked(int count, int linked);

  /// No description provided for @knowledgeBrowseIndexIndexing.
  ///
  /// In en, this message translates to:
  /// **'Indexing…'**
  String get knowledgeBrowseIndexIndexing;

  /// No description provided for @knowledgeBrowseIndexEmpty.
  ///
  /// In en, this message translates to:
  /// **'Index empty'**
  String get knowledgeBrowseIndexEmpty;

  /// No description provided for @knowledgeBrowseIndexChipHint.
  ///
  /// In en, this message translates to:
  /// **'Open Knowledge → Setup to manage the index.'**
  String get knowledgeBrowseIndexChipHint;

  /// No description provided for @contentNewPost.
  ///
  /// In en, this message translates to:
  /// **'New post'**
  String get contentNewPost;

  /// No description provided for @chatsTitle.
  ///
  /// In en, this message translates to:
  /// **'Chats'**
  String get chatsTitle;

  /// No description provided for @chatsEmpty.
  ///
  /// In en, this message translates to:
  /// **'No conversations yet'**
  String get chatsEmpty;

  /// No description provided for @chatsEmptyHint.
  ///
  /// In en, this message translates to:
  /// **'Pair with your home node to get started.'**
  String get chatsEmptyHint;

  /// No description provided for @chatsSearchHint.
  ///
  /// In en, this message translates to:
  /// **'Search chats…'**
  String get chatsSearchHint;

  /// No description provided for @pairingScanTitle.
  ///
  /// In en, this message translates to:
  /// **'Scan QR'**
  String get pairingScanTitle;

  /// No description provided for @pairingConfirmTitle.
  ///
  /// In en, this message translates to:
  /// **'Confirm pairing'**
  String get pairingConfirmTitle;

  /// No description provided for @pairingFamilyInvite.
  ///
  /// In en, this message translates to:
  /// **'Family invite'**
  String get pairingFamilyInvite;

  /// No description provided for @pairingOwnerPair.
  ///
  /// In en, this message translates to:
  /// **'Owner pairing'**
  String get pairingOwnerPair;

  /// No description provided for @engagementLike.
  ///
  /// In en, this message translates to:
  /// **'Like'**
  String get engagementLike;

  /// No description provided for @engagementUnlike.
  ///
  /// In en, this message translates to:
  /// **'Unlike'**
  String get engagementUnlike;

  /// No description provided for @engagementComment.
  ///
  /// In en, this message translates to:
  /// **'Comment'**
  String get engagementComment;

  /// No description provided for @engagementRemoveComment.
  ///
  /// In en, this message translates to:
  /// **'Remove comment?'**
  String get engagementRemoveComment;

  /// No description provided for @engagementRemove.
  ///
  /// In en, this message translates to:
  /// **'Remove'**
  String get engagementRemove;

  /// No description provided for @feedDelete.
  ///
  /// In en, this message translates to:
  /// **'Delete'**
  String get feedDelete;

  /// No description provided for @blogDelete.
  ///
  /// In en, this message translates to:
  /// **'Delete'**
  String get blogDelete;

  /// No description provided for @blogTitle.
  ///
  /// In en, this message translates to:
  /// **'Blog'**
  String get blogTitle;

  /// No description provided for @blogEmpty.
  ///
  /// In en, this message translates to:
  /// **'No posts yet. Write your first blog post.'**
  String get blogEmpty;

  /// No description provided for @blogHint.
  ///
  /// In en, this message translates to:
  /// **'Longer posts you publish on the mesh.'**
  String get blogHint;

  /// No description provided for @feedTitle.
  ///
  /// In en, this message translates to:
  /// **'Feed'**
  String get feedTitle;

  /// No description provided for @feedComposeTitle.
  ///
  /// In en, this message translates to:
  /// **'New Feed post'**
  String get feedComposeTitle;

  /// No description provided for @commonBack.
  ///
  /// In en, this message translates to:
  /// **'Back'**
  String get commonBack;

  /// No description provided for @commonAccept.
  ///
  /// In en, this message translates to:
  /// **'Accept'**
  String get commonAccept;

  /// No description provided for @commonDecline.
  ///
  /// In en, this message translates to:
  /// **'Decline'**
  String get commonDecline;

  /// No description provided for @commonDismiss.
  ///
  /// In en, this message translates to:
  /// **'Dismiss'**
  String get commonDismiss;

  /// No description provided for @commonOpen.
  ///
  /// In en, this message translates to:
  /// **'Open'**
  String get commonOpen;

  /// No description provided for @commonRefresh.
  ///
  /// In en, this message translates to:
  /// **'Refresh'**
  String get commonRefresh;

  /// No description provided for @commonEdit.
  ///
  /// In en, this message translates to:
  /// **'Edit'**
  String get commonEdit;

  /// No description provided for @commonPost.
  ///
  /// In en, this message translates to:
  /// **'Post'**
  String get commonPost;

  /// No description provided for @commonPosting.
  ///
  /// In en, this message translates to:
  /// **'Posting…'**
  String get commonPosting;

  /// No description provided for @commonPublish.
  ///
  /// In en, this message translates to:
  /// **'Publish'**
  String get commonPublish;

  /// No description provided for @commonShare.
  ///
  /// In en, this message translates to:
  /// **'Share'**
  String get commonShare;

  /// No description provided for @commonSend.
  ///
  /// In en, this message translates to:
  /// **'Send'**
  String get commonSend;

  /// No description provided for @commonClear.
  ///
  /// In en, this message translates to:
  /// **'Clear'**
  String get commonClear;

  /// No description provided for @commonInvite.
  ///
  /// In en, this message translates to:
  /// **'Invite'**
  String get commonInvite;

  /// No description provided for @commonJoin.
  ///
  /// In en, this message translates to:
  /// **'Join'**
  String get commonJoin;

  /// No description provided for @commonYou.
  ///
  /// In en, this message translates to:
  /// **'You'**
  String get commonYou;

  /// No description provided for @commonUnknown.
  ///
  /// In en, this message translates to:
  /// **'Unknown'**
  String get commonUnknown;

  /// No description provided for @commonCopied.
  ///
  /// In en, this message translates to:
  /// **'Copied to clipboard'**
  String get commonCopied;

  /// No description provided for @commonNotConnectedHome.
  ///
  /// In en, this message translates to:
  /// **'Not connected to home node'**
  String get commonNotConnectedHome;

  /// No description provided for @commonSaving.
  ///
  /// In en, this message translates to:
  /// **'Saving…'**
  String get commonSaving;

  /// No description provided for @commonGenerating.
  ///
  /// In en, this message translates to:
  /// **'Generating…'**
  String get commonGenerating;

  /// No description provided for @commonHide.
  ///
  /// In en, this message translates to:
  /// **'Hide'**
  String get commonHide;

  /// No description provided for @commonAdd.
  ///
  /// In en, this message translates to:
  /// **'Add'**
  String get commonAdd;

  /// No description provided for @commonRemove.
  ///
  /// In en, this message translates to:
  /// **'Remove'**
  String get commonRemove;

  /// No description provided for @commonSearch.
  ///
  /// In en, this message translates to:
  /// **'Search'**
  String get commonSearch;

  /// No description provided for @connOffline.
  ///
  /// In en, this message translates to:
  /// **'Offline'**
  String get connOffline;

  /// No description provided for @connDirect.
  ///
  /// In en, this message translates to:
  /// **'Direct'**
  String get connDirect;

  /// No description provided for @connP2p.
  ///
  /// In en, this message translates to:
  /// **'P2P'**
  String get connP2p;

  /// No description provided for @connRelay.
  ///
  /// In en, this message translates to:
  /// **'Relay'**
  String get connRelay;

  /// No description provided for @connLanDirect.
  ///
  /// In en, this message translates to:
  /// **'LAN (Direct)'**
  String get connLanDirect;

  /// No description provided for @connPublicDirect.
  ///
  /// In en, this message translates to:
  /// **'Public IP (Direct)'**
  String get connPublicDirect;

  /// No description provided for @connRelayWs.
  ///
  /// In en, this message translates to:
  /// **'Relay WebSocket'**
  String get connRelayWs;

  /// No description provided for @connTooltipDirect.
  ///
  /// In en, this message translates to:
  /// **'Direct connection'**
  String get connTooltipDirect;

  /// No description provided for @connTooltipConnecting.
  ///
  /// In en, this message translates to:
  /// **'Connecting…'**
  String get connTooltipConnecting;

  /// No description provided for @connTooltipOffline.
  ///
  /// In en, this message translates to:
  /// **'Not connected'**
  String get connTooltipOffline;

  /// No description provided for @connTooltipError.
  ///
  /// In en, this message translates to:
  /// **'Connection error'**
  String get connTooltipError;

  /// No description provided for @homeErrorUnauthorized.
  ///
  /// In en, this message translates to:
  /// **'Session expired — scan the home QR again.'**
  String get homeErrorUnauthorized;

  /// No description provided for @homeErrorTransport.
  ///
  /// In en, this message translates to:
  /// **'Can\'t reach your home computer. Try the same Wi‑Fi, or check that the home app is running.'**
  String get homeErrorTransport;

  /// No description provided for @homeErrorNoCandidates.
  ///
  /// In en, this message translates to:
  /// **'No way to reach home yet. Add a public address, or open the home app on the same network.'**
  String get homeErrorNoCandidates;

  /// No description provided for @homeErrorOffline.
  ///
  /// In en, this message translates to:
  /// **'You\'re offline. Reconnect when you have network again.'**
  String get homeErrorOffline;

  /// No description provided for @homeErrorGeneric.
  ///
  /// In en, this message translates to:
  /// **'Couldn\'t connect to home. Try again in a moment.'**
  String get homeErrorGeneric;

  /// No description provided for @homeOfflineBannerTitle.
  ///
  /// In en, this message translates to:
  /// **'Home is unreachable'**
  String get homeOfflineBannerTitle;

  /// No description provided for @homeOfflineBannerSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Tap for details and reconnect'**
  String get homeOfflineBannerSubtitle;

  /// No description provided for @homeOfflineBannerReconnecting.
  ///
  /// In en, this message translates to:
  /// **'Reconnecting to home…'**
  String get homeOfflineBannerReconnecting;

  /// No description provided for @meHomeFiles.
  ///
  /// In en, this message translates to:
  /// **'Home files'**
  String get meHomeFiles;

  /// No description provided for @meHomeFilesHint.
  ///
  /// In en, this message translates to:
  /// **'Browse files on your home computer'**
  String get meHomeFilesHint;

  /// No description provided for @meSectionDailyTools.
  ///
  /// In en, this message translates to:
  /// **'Daily tools'**
  String get meSectionDailyTools;

  /// No description provided for @meSectionHomeAi.
  ///
  /// In en, this message translates to:
  /// **'Home & AI'**
  String get meSectionHomeAi;

  /// No description provided for @meSectionAccount.
  ///
  /// In en, this message translates to:
  /// **'Account'**
  String get meSectionAccount;

  /// No description provided for @meOwnerProfileHint.
  ///
  /// In en, this message translates to:
  /// **'Owner · full home tools'**
  String get meOwnerProfileHint;

  /// No description provided for @meCodingMovedTip.
  ///
  /// In en, this message translates to:
  /// **'Coding moved here from the bottom bar. Open it anytime from Me.'**
  String get meCodingMovedTip;

  /// No description provided for @meCodingMovedTipDismiss.
  ///
  /// In en, this message translates to:
  /// **'Got it'**
  String get meCodingMovedTipDismiss;

  /// No description provided for @meThemeLight.
  ///
  /// In en, this message translates to:
  /// **'Light'**
  String get meThemeLight;

  /// No description provided for @meThemeDark.
  ///
  /// In en, this message translates to:
  /// **'Dark'**
  String get meThemeDark;

  /// No description provided for @meThemeSystem.
  ///
  /// In en, this message translates to:
  /// **'System'**
  String get meThemeSystem;

  /// No description provided for @meThemeTitle.
  ///
  /// In en, this message translates to:
  /// **'Appearance'**
  String get meThemeTitle;

  /// No description provided for @codingNotReadySummary.
  ///
  /// In en, this message translates to:
  /// **'{count} more agents aren’t ready on this computer.'**
  String codingNotReadySummary(int count);

  /// No description provided for @codingOpenCodingTools.
  ///
  /// In en, this message translates to:
  /// **'Open Coding tools'**
  String get codingOpenCodingTools;

  /// No description provided for @codingGatedFamilyHint.
  ///
  /// In en, this message translates to:
  /// **'Ask the home owner to turn on Coding for your profile in Family settings.'**
  String get codingGatedFamilyHint;

  /// No description provided for @knowledgeEmptyTitle.
  ///
  /// In en, this message translates to:
  /// **'No knowledge yet'**
  String get knowledgeEmptyTitle;

  /// No description provided for @knowledgeEmptyBody.
  ///
  /// In en, this message translates to:
  /// **'Notes and library items from your home node appear here. Create a note to get started.'**
  String get knowledgeEmptyBody;

  /// No description provided for @knowledgeEmptyCta.
  ///
  /// In en, this message translates to:
  /// **'New note'**
  String get knowledgeEmptyCta;

  /// No description provided for @termEmptyTitle.
  ///
  /// In en, this message translates to:
  /// **'No terminals yet'**
  String get termEmptyTitle;

  /// No description provided for @termEmptyBody.
  ///
  /// In en, this message translates to:
  /// **'Open a shell on your home computer from here. Coding agents live under Me → Coding.'**
  String get termEmptyBody;

  /// No description provided for @termEmptyCta.
  ///
  /// In en, this message translates to:
  /// **'New terminal'**
  String get termEmptyCta;

  /// No description provided for @inboxIntroApprove.
  ///
  /// In en, this message translates to:
  /// **'Approve'**
  String get inboxIntroApprove;

  /// No description provided for @inboxIntroDecline.
  ///
  /// In en, this message translates to:
  /// **'Decline'**
  String get inboxIntroDecline;

  /// No description provided for @inboxIntroEmptyReal.
  ///
  /// In en, this message translates to:
  /// **'No intro proposals waiting.'**
  String get inboxIntroEmptyReal;

  /// No description provided for @inboxIntroApproveFailed.
  ///
  /// In en, this message translates to:
  /// **'Couldn\'t approve that intro. Try again.'**
  String get inboxIntroApproveFailed;

  /// No description provided for @inboxIntroHelloFailed.
  ///
  /// In en, this message translates to:
  /// **'Intro approved, but the hello message didn\'t send. Try Say Hello from Explore.'**
  String get inboxIntroHelloFailed;

  /// No description provided for @inboxIntroDeclineFailed.
  ///
  /// In en, this message translates to:
  /// **'Couldn\'t decline that intro. Try again.'**
  String get inboxIntroDeclineFailed;

  /// No description provided for @chatsSectionAi.
  ///
  /// In en, this message translates to:
  /// **'AI'**
  String get chatsSectionAi;

  /// No description provided for @chatsSectionCoding.
  ///
  /// In en, this message translates to:
  /// **'Coding'**
  String get chatsSectionCoding;

  /// No description provided for @chatsCodingPi.
  ///
  /// In en, this message translates to:
  /// **'Pi'**
  String get chatsCodingPi;

  /// No description provided for @chatsCodingPiHint.
  ///
  /// In en, this message translates to:
  /// **'Coding Agent (terminal)'**
  String get chatsCodingPiHint;

  /// No description provided for @chatsCodingEh.
  ///
  /// In en, this message translates to:
  /// **'Envoy'**
  String get chatsCodingEh;

  /// No description provided for @chatsCodingEhHint.
  ///
  /// In en, this message translates to:
  /// **'Coding Agent (chat)'**
  String get chatsCodingEhHint;

  /// No description provided for @chatsEhNew.
  ///
  /// In en, this message translates to:
  /// **'New coding chat'**
  String get chatsEhNew;

  /// No description provided for @chatsEhRemoveTitle.
  ///
  /// In en, this message translates to:
  /// **'Remove coding chat?'**
  String get chatsEhRemoveTitle;

  /// No description provided for @chatsEhRemoveBody.
  ///
  /// In en, this message translates to:
  /// **'Remove “{name}” from your Coding list? The chat history on the home node will be deleted.'**
  String chatsEhRemoveBody(String name);

  /// No description provided for @chatsEhThinking.
  ///
  /// In en, this message translates to:
  /// **'Envoy is thinking…'**
  String get chatsEhThinking;

  /// No description provided for @chatsEhPromptHint.
  ///
  /// In en, this message translates to:
  /// **'Ask Envoy to code, refactor, or explain…'**
  String get chatsEhPromptHint;

  /// No description provided for @chatsSectionFamily.
  ///
  /// In en, this message translates to:
  /// **'Family'**
  String get chatsSectionFamily;

  /// No description provided for @chatsSectionContacts.
  ///
  /// In en, this message translates to:
  /// **'Contacts'**
  String get chatsSectionContacts;

  /// No description provided for @chatsSectionHomeContacts.
  ///
  /// In en, this message translates to:
  /// **'Home contacts'**
  String get chatsSectionHomeContacts;

  /// No description provided for @chatsSectionPhoneContacts.
  ///
  /// In en, this message translates to:
  /// **'On this phone'**
  String get chatsSectionPhoneContacts;

  /// No description provided for @chatsSectionGroups.
  ///
  /// In en, this message translates to:
  /// **'Groups'**
  String get chatsSectionGroups;

  /// No description provided for @chatsSectionTerminals.
  ///
  /// In en, this message translates to:
  /// **'Terminals'**
  String get chatsSectionTerminals;

  /// No description provided for @chatsFabNew.
  ///
  /// In en, this message translates to:
  /// **'New'**
  String get chatsFabNew;

  /// No description provided for @chatsCreateBot.
  ///
  /// In en, this message translates to:
  /// **'Create Bot'**
  String get chatsCreateBot;

  /// No description provided for @chatsCreateBotHint.
  ///
  /// In en, this message translates to:
  /// **'AI character on your home node'**
  String get chatsCreateBotHint;

  /// No description provided for @chatsNewPi.
  ///
  /// In en, this message translates to:
  /// **'New Pi'**
  String get chatsNewPi;

  /// No description provided for @chatsNewPiHint.
  ///
  /// In en, this message translates to:
  /// **'Start a Pi coding terminal'**
  String get chatsNewPiHint;

  /// No description provided for @chatsNewEnvoy.
  ///
  /// In en, this message translates to:
  /// **'New Envoy'**
  String get chatsNewEnvoy;

  /// No description provided for @chatsNewEnvoyHint.
  ///
  /// In en, this message translates to:
  /// **'Start Envoy Harness TUI'**
  String get chatsNewEnvoyHint;

  /// No description provided for @ehChooseProjectTitle.
  ///
  /// In en, this message translates to:
  /// **'Choose Envoy project folder'**
  String get ehChooseProjectTitle;

  /// No description provided for @ehChangeProjectTitle.
  ///
  /// In en, this message translates to:
  /// **'Change Envoy project folder'**
  String get ehChangeProjectTitle;

  /// No description provided for @ehChooseProjectDesc.
  ///
  /// In en, this message translates to:
  /// **'Envoy runs in this folder (reads AGENTS.md, edits files, runs shell).'**
  String get ehChooseProjectDesc;

  /// No description provided for @ehStartWithProject.
  ///
  /// In en, this message translates to:
  /// **'Start'**
  String get ehStartWithProject;

  /// No description provided for @ehRestartWithProject.
  ///
  /// In en, this message translates to:
  /// **'Restart Envoy here'**
  String get ehRestartWithProject;

  /// No description provided for @ehEnsuringTerminal.
  ///
  /// In en, this message translates to:
  /// **'Starting Envoy TUI…'**
  String get ehEnsuringTerminal;

  /// No description provided for @ehPermissionTitle.
  ///
  /// In en, this message translates to:
  /// **'Tool permission'**
  String get ehPermissionTitle;

  /// No description provided for @ehPermissionAllow.
  ///
  /// In en, this message translates to:
  /// **'Allow'**
  String get ehPermissionAllow;

  /// No description provided for @ehPermissionDeny.
  ///
  /// In en, this message translates to:
  /// **'Deny'**
  String get ehPermissionDeny;

  /// No description provided for @ehQuestionTitle.
  ///
  /// In en, this message translates to:
  /// **'Envoy needs your input'**
  String get ehQuestionTitle;

  /// No description provided for @ehRecommended.
  ///
  /// In en, this message translates to:
  /// **'Recommended'**
  String get ehRecommended;

  /// No description provided for @ehSlashWhileBusy.
  ///
  /// In en, this message translates to:
  /// **'Finish or /cancel the current turn first.'**
  String get ehSlashWhileBusy;

  /// No description provided for @ehChatReset.
  ///
  /// In en, this message translates to:
  /// **'Started a new chat for this project.'**
  String get ehChatReset;

  /// No description provided for @ehTurnCancelled.
  ///
  /// In en, this message translates to:
  /// **'Turn cancelled.'**
  String get ehTurnCancelled;

  /// No description provided for @ehStatusRefreshed.
  ///
  /// In en, this message translates to:
  /// **'Status refreshed.'**
  String get ehStatusRefreshed;

  /// No description provided for @ehNoPeers.
  ///
  /// In en, this message translates to:
  /// **'No peer cluster configured.'**
  String get ehNoPeers;

  /// No description provided for @ehSearchUsage.
  ///
  /// In en, this message translates to:
  /// **'Usage: /search <term> — search this conversation.'**
  String get ehSearchUsage;

  /// No description provided for @ehSearchNoMatches.
  ///
  /// In en, this message translates to:
  /// **'No matches for “{term}”.'**
  String ehSearchNoMatches(String term);

  /// No description provided for @ehModelShow.
  ///
  /// In en, this message translates to:
  /// **'Active model: {model}'**
  String ehModelShow(String model);

  /// No description provided for @ehModelUnknown.
  ///
  /// In en, this message translates to:
  /// **'No model configured — set one in Settings → AI.'**
  String get ehModelUnknown;

  /// No description provided for @ehProjectCurrent.
  ///
  /// In en, this message translates to:
  /// **'Project folder: {path}'**
  String ehProjectCurrent(String path);

  /// No description provided for @ehProjectUnset.
  ///
  /// In en, this message translates to:
  /// **'No project folder set — use /cd <path>.'**
  String get ehProjectUnset;

  /// No description provided for @ehProjectSet.
  ///
  /// In en, this message translates to:
  /// **'Project folder → {path}'**
  String ehProjectSet(String path);

  /// No description provided for @ehProjectSetUnknown.
  ///
  /// In en, this message translates to:
  /// **'Project folder updated.'**
  String get ehProjectSetUnknown;

  /// No description provided for @ehProjectSetFailed.
  ///
  /// In en, this message translates to:
  /// **'Failed to set project folder: {error}'**
  String ehProjectSetFailed(String error);

  /// No description provided for @ehConfigureModel.
  ///
  /// In en, this message translates to:
  /// **'Configure a model in Settings → AI.'**
  String get ehConfigureModel;

  /// No description provided for @ehNotReady.
  ///
  /// In en, this message translates to:
  /// **'envoy-harness is not ready.'**
  String get ehNotReady;

  /// No description provided for @termQuickHelp.
  ///
  /// In en, this message translates to:
  /// **'/help'**
  String get termQuickHelp;

  /// No description provided for @termQuickCancel.
  ///
  /// In en, this message translates to:
  /// **'/cancel'**
  String get termQuickCancel;

  /// No description provided for @chatsNewTerminal.
  ///
  /// In en, this message translates to:
  /// **'New Terminal'**
  String get chatsNewTerminal;

  /// No description provided for @chatsNewTerminalHint.
  ///
  /// In en, this message translates to:
  /// **'Open a shell on the home node'**
  String get chatsNewTerminalHint;

  /// No description provided for @chatsNewGroup.
  ///
  /// In en, this message translates to:
  /// **'New Group Chat'**
  String get chatsNewGroup;

  /// No description provided for @chatsNewGroupHint.
  ///
  /// In en, this message translates to:
  /// **'Mesh group with bonded contacts'**
  String get chatsNewGroupHint;

  /// No description provided for @chatsNewFamilyGroup.
  ///
  /// In en, this message translates to:
  /// **'New Family Group'**
  String get chatsNewFamilyGroup;

  /// No description provided for @chatsNewFamilyGroupHint.
  ///
  /// In en, this message translates to:
  /// **'Local group with family members'**
  String get chatsNewFamilyGroupHint;

  /// No description provided for @chatsDeleteBotTitle.
  ///
  /// In en, this message translates to:
  /// **'Delete bot?'**
  String get chatsDeleteBotTitle;

  /// No description provided for @chatsDeleteBotBody.
  ///
  /// In en, this message translates to:
  /// **'Remove “{name}” from your home node? This cannot be undone.'**
  String chatsDeleteBotBody(String name);

  /// No description provided for @chatsBotOptions.
  ///
  /// In en, this message translates to:
  /// **'Bot options'**
  String get chatsBotOptions;

  /// No description provided for @chatsEditBot.
  ///
  /// In en, this message translates to:
  /// **'Edit Bot'**
  String get chatsEditBot;

  /// No description provided for @chatsBotNameRequired.
  ///
  /// In en, this message translates to:
  /// **'Bot name is required'**
  String get chatsBotNameRequired;

  /// No description provided for @chatsBotPromptRequired.
  ///
  /// In en, this message translates to:
  /// **'Personality / System prompt is required'**
  String get chatsBotPromptRequired;

  /// No description provided for @chatsBotName.
  ///
  /// In en, this message translates to:
  /// **'Bot name'**
  String get chatsBotName;

  /// No description provided for @chatsBotNameHint.
  ///
  /// In en, this message translates to:
  /// **'e.g. Luna the Librarian'**
  String get chatsBotNameHint;

  /// No description provided for @chatsBotPrompt.
  ///
  /// In en, this message translates to:
  /// **'Personality / System prompt'**
  String get chatsBotPrompt;

  /// No description provided for @chatsBotPromptHint.
  ///
  /// In en, this message translates to:
  /// **'Write as the character (“You are …”). Avoid “Luna is …” or “I am an AI…”. Reshaped on save.'**
  String get chatsBotPromptHint;

  /// No description provided for @chatsBotDesc.
  ///
  /// In en, this message translates to:
  /// **'Short description (optional)'**
  String get chatsBotDesc;

  /// No description provided for @chatsBotDescHint.
  ///
  /// In en, this message translates to:
  /// **'One short line for the chat list. Leave blank to auto-fill from the personality.'**
  String get chatsBotDescHint;

  /// No description provided for @chatsAvatarColor.
  ///
  /// In en, this message translates to:
  /// **'Avatar color'**
  String get chatsAvatarColor;

  /// No description provided for @chatsShellHint.
  ///
  /// In en, this message translates to:
  /// **'Shell (e.g. zsh, bash)'**
  String get chatsShellHint;

  /// No description provided for @chatsCwdHint.
  ///
  /// In en, this message translates to:
  /// **'Working directory (optional)'**
  String get chatsCwdHint;

  /// No description provided for @chatsPiTitle.
  ///
  /// In en, this message translates to:
  /// **'Start Pi'**
  String get chatsPiTitle;

  /// No description provided for @chatsPiBody.
  ///
  /// In en, this message translates to:
  /// **'Choose a project folder on the home computer to open the Pi coding terminal.'**
  String get chatsPiBody;

  /// No description provided for @chatsPiFolder.
  ///
  /// In en, this message translates to:
  /// **'Project folder'**
  String get chatsPiFolder;

  /// No description provided for @chatsPiFolderHint.
  ///
  /// In en, this message translates to:
  /// **'/Users/you/project'**
  String get chatsPiFolderHint;

  /// No description provided for @chatsPiFolderRequired.
  ///
  /// In en, this message translates to:
  /// **'Enter a project folder path.'**
  String get chatsPiFolderRequired;

  /// No description provided for @chatsGroupName.
  ///
  /// In en, this message translates to:
  /// **'Group name'**
  String get chatsGroupName;

  /// No description provided for @chatsNoFamilyMembers.
  ///
  /// In en, this message translates to:
  /// **'No other family members yet.'**
  String get chatsNoFamilyMembers;

  /// No description provided for @chatVoiceCall.
  ///
  /// In en, this message translates to:
  /// **'Voice call'**
  String get chatVoiceCall;

  /// No description provided for @chatVideoCall.
  ///
  /// In en, this message translates to:
  /// **'Video call'**
  String get chatVideoCall;

  /// No description provided for @chatPublishedContent.
  ///
  /// In en, this message translates to:
  /// **'Published content'**
  String get chatPublishedContent;

  /// No description provided for @chatClearThread.
  ///
  /// In en, this message translates to:
  /// **'Clear thread'**
  String get chatClearThread;

  /// No description provided for @chatClearThreadTitle.
  ///
  /// In en, this message translates to:
  /// **'Clear thread?'**
  String get chatClearThreadTitle;

  /// No description provided for @chatClearThreadBody.
  ///
  /// In en, this message translates to:
  /// **'All messages in this thread will be deleted.'**
  String get chatClearThreadBody;

  /// No description provided for @chatAiManual.
  ///
  /// In en, this message translates to:
  /// **'Manual'**
  String get chatAiManual;

  /// No description provided for @chatAiAssistant.
  ///
  /// In en, this message translates to:
  /// **'Assistant'**
  String get chatAiAssistant;

  /// No description provided for @chatAiAuto.
  ///
  /// In en, this message translates to:
  /// **'Auto'**
  String get chatAiAuto;

  /// No description provided for @chatAiManualTooltip.
  ///
  /// In en, this message translates to:
  /// **'Manual: type yourself'**
  String get chatAiManualTooltip;

  /// No description provided for @chatAiAssistantTooltip.
  ///
  /// In en, this message translates to:
  /// **'Assistant: AI suggests drafts'**
  String get chatAiAssistantTooltip;

  /// No description provided for @chatAiAutoTooltip.
  ///
  /// In en, this message translates to:
  /// **'Auto-reply: AI responds automatically'**
  String get chatAiAutoTooltip;

  /// No description provided for @chatAgentMode.
  ///
  /// In en, this message translates to:
  /// **'Agent'**
  String get chatAgentMode;

  /// No description provided for @chatAgentModeOffTooltip.
  ///
  /// In en, this message translates to:
  /// **'Agent Mode off — Assist uses public knowledge only'**
  String get chatAgentModeOffTooltip;

  /// No description provided for @chatAgentModeOnTooltip.
  ///
  /// In en, this message translates to:
  /// **'Agent Mode on — OpenClaw may use home files, private knowledge, and tools'**
  String get chatAgentModeOnTooltip;

  /// No description provided for @chatAgentModeConfirmTitle.
  ///
  /// In en, this message translates to:
  /// **'Enable Agent Mode for this chat?'**
  String get chatAgentModeConfirmTitle;

  /// No description provided for @chatAgentModeConfirmBody.
  ///
  /// In en, this message translates to:
  /// **'Agent Mode uses EnvoyAI/OpenClaw and can read local files, private knowledge, and run tools on your home node. Only enable for contacts you fully trust.'**
  String get chatAgentModeConfirmBody;

  /// No description provided for @chatAgentModeConfirmEnable.
  ///
  /// In en, this message translates to:
  /// **'Enable Agent Mode'**
  String get chatAgentModeConfirmEnable;

  /// No description provided for @chatSuggestedReply.
  ///
  /// In en, this message translates to:
  /// **'Suggested reply'**
  String get chatSuggestedReply;

  /// No description provided for @chatSuggestedReplyUse.
  ///
  /// In en, this message translates to:
  /// **'Use'**
  String get chatSuggestedReplyUse;

  /// No description provided for @chatSuggestedReplyDismiss.
  ///
  /// In en, this message translates to:
  /// **'Dismiss'**
  String get chatSuggestedReplyDismiss;

  /// No description provided for @chatDeleteMessageTitle.
  ///
  /// In en, this message translates to:
  /// **'Delete message?'**
  String get chatDeleteMessageTitle;

  /// No description provided for @chatNoMessages.
  ///
  /// In en, this message translates to:
  /// **'No messages yet'**
  String get chatNoMessages;

  /// No description provided for @chatTypeMessage.
  ///
  /// In en, this message translates to:
  /// **'Type a message…'**
  String get chatTypeMessage;

  /// No description provided for @chatRecordVoice.
  ///
  /// In en, this message translates to:
  /// **'Record voice note'**
  String get chatRecordVoice;

  /// No description provided for @chatStopRecording.
  ///
  /// In en, this message translates to:
  /// **'Stop recording'**
  String get chatStopRecording;

  /// No description provided for @chatInviteToGroup.
  ///
  /// In en, this message translates to:
  /// **'Invite to Group'**
  String get chatInviteToGroup;

  /// No description provided for @chatNoContactsInvite.
  ///
  /// In en, this message translates to:
  /// **'No contacts to invite.'**
  String get chatNoContactsInvite;

  /// No description provided for @chatInvitedSnack.
  ///
  /// In en, this message translates to:
  /// **'{name} invited'**
  String chatInvitedSnack(String name);

  /// No description provided for @chatVoiceSending.
  ///
  /// In en, this message translates to:
  /// **'Sending voice note…'**
  String get chatVoiceSending;

  /// No description provided for @chatVoiceSent.
  ///
  /// In en, this message translates to:
  /// **'Voice note sent'**
  String get chatVoiceSent;

  /// No description provided for @chatVoiceRecording.
  ///
  /// In en, this message translates to:
  /// **'Recording'**
  String get chatVoiceRecording;

  /// No description provided for @chatVoiceReady.
  ///
  /// In en, this message translates to:
  /// **'Ready to send'**
  String get chatVoiceReady;

  /// No description provided for @chatVoiceCancel.
  ///
  /// In en, this message translates to:
  /// **'Cancel'**
  String get chatVoiceCancel;

  /// No description provided for @chatVoiceSend.
  ///
  /// In en, this message translates to:
  /// **'Send'**
  String get chatVoiceSend;

  /// No description provided for @chatVoiceSendHint.
  ///
  /// In en, this message translates to:
  /// **'Tap Send when done · Cancel to discard'**
  String get chatVoiceSendHint;

  /// No description provided for @chatVoiceReadyHint.
  ///
  /// In en, this message translates to:
  /// **'Send failed · Tap Send to retry · Cancel to discard'**
  String get chatVoiceReadyHint;

  /// No description provided for @chatVoiceSendFailed.
  ///
  /// In en, this message translates to:
  /// **'Failed to send voice note'**
  String get chatVoiceSendFailed;

  /// No description provided for @chatSentFile.
  ///
  /// In en, this message translates to:
  /// **'Sent a file'**
  String get chatSentFile;

  /// No description provided for @chatSentVoice.
  ///
  /// In en, this message translates to:
  /// **'Sent a voice message'**
  String get chatSentVoice;

  /// No description provided for @chatDeliverySent.
  ///
  /// In en, this message translates to:
  /// **'Sent'**
  String get chatDeliverySent;

  /// No description provided for @chatDeliveryDelivered.
  ///
  /// In en, this message translates to:
  /// **'Delivered'**
  String get chatDeliveryDelivered;

  /// No description provided for @chatDeliveryFailed.
  ///
  /// In en, this message translates to:
  /// **'Not delivered'**
  String get chatDeliveryFailed;

  /// No description provided for @chatMicDenied.
  ///
  /// In en, this message translates to:
  /// **'Microphone permission denied'**
  String get chatMicDenied;

  /// No description provided for @chatRecordFailed.
  ///
  /// In en, this message translates to:
  /// **'Failed to start recording'**
  String get chatRecordFailed;

  /// No description provided for @chatCallFailed.
  ///
  /// In en, this message translates to:
  /// **'Failed to start call'**
  String get chatCallFailed;

  /// No description provided for @chatAiDisabled.
  ///
  /// In en, this message translates to:
  /// **'AI model is disabled. Enable a model provider in Settings → AI.'**
  String get chatAiDisabled;

  /// No description provided for @chatAiDisabledFamily.
  ///
  /// In en, this message translates to:
  /// **'AI is unavailable for this family profile.'**
  String get chatAiDisabledFamily;

  /// No description provided for @inboxPublishedUpdates.
  ///
  /// In en, this message translates to:
  /// **'Published updates'**
  String get inboxPublishedUpdates;

  /// No description provided for @inboxPublishedEmpty.
  ///
  /// In en, this message translates to:
  /// **'No publish notifications yet. When a bonded contact publishes web content, it will show up here.'**
  String get inboxPublishedEmpty;

  /// No description provided for @inboxPendingIntros.
  ///
  /// In en, this message translates to:
  /// **'Pending intros'**
  String get inboxPendingIntros;

  /// No description provided for @inboxPendingEmpty.
  ///
  /// In en, this message translates to:
  /// **'No pending introductions'**
  String get inboxPendingEmpty;

  /// No description provided for @inboxWantsToConnect.
  ///
  /// In en, this message translates to:
  /// **'Wants to connect'**
  String get inboxWantsToConnect;

  /// No description provided for @pairingInvalidQr.
  ///
  /// In en, this message translates to:
  /// **'Invalid pairing QR code'**
  String get pairingInvalidQr;

  /// No description provided for @pairingPasteUri.
  ///
  /// In en, this message translates to:
  /// **'Or paste pairing URI'**
  String get pairingPasteUri;

  /// No description provided for @pairingUriHint.
  ///
  /// In en, this message translates to:
  /// **'envoy://pair?… or envoy://invite?…'**
  String get pairingUriHint;

  /// No description provided for @pairingNeedHomeHint.
  ///
  /// In en, this message translates to:
  /// **'Setting up your own home? Install EnvoyMesh on a Mac or Windows PC first, then scan its QR. Joining family? Scan their invite — no PC install needed.'**
  String get pairingNeedHomeHint;

  /// No description provided for @pairRequiredBody.
  ///
  /// In en, this message translates to:
  /// **'EnvoyGo is the phone companion for your computer — chat, content, files, terminal, knowledge and AI all run there. Install EnvoyMesh on a Mac or Windows PC and scan its QR, or join a family home with their invite (no PC install needed).'**
  String get pairRequiredBody;

  /// No description provided for @pairingDownloadEnvoyMesh.
  ///
  /// In en, this message translates to:
  /// **'EnvoyMesh desktop downloads'**
  String get pairingDownloadEnvoyMesh;

  /// No description provided for @pairingJoinFamily.
  ///
  /// In en, this message translates to:
  /// **'Join Family'**
  String get pairingJoinFamily;

  /// No description provided for @pairingConnectTo.
  ///
  /// In en, this message translates to:
  /// **'Connect to {name}?'**
  String pairingConnectTo(String name);

  /// No description provided for @pairingWelcomeFamily.
  ///
  /// In en, this message translates to:
  /// **'Welcome to the {name} family!'**
  String pairingWelcomeFamily(String name);

  /// No description provided for @pairingImNew.
  ///
  /// In en, this message translates to:
  /// **'I\'m new'**
  String get pairingImNew;

  /// No description provided for @pairingImBack.
  ///
  /// In en, this message translates to:
  /// **'I\'m back'**
  String get pairingImBack;

  /// No description provided for @pairingDisplayNameOptional.
  ///
  /// In en, this message translates to:
  /// **'Display name (optional)'**
  String get pairingDisplayNameOptional;

  /// No description provided for @pairingYourName.
  ///
  /// In en, this message translates to:
  /// **'Your name'**
  String get pairingYourName;

  /// No description provided for @pairingAvatarColor.
  ///
  /// In en, this message translates to:
  /// **'Avatar color'**
  String get pairingAvatarColor;

  /// No description provided for @pairingOwnerNameHint.
  ///
  /// In en, this message translates to:
  /// **'Shown as your owner profile name on this node'**
  String get pairingOwnerNameHint;

  /// No description provided for @pairingCopyError.
  ///
  /// In en, this message translates to:
  /// **'Copy error'**
  String get pairingCopyError;

  /// No description provided for @pairingRetryMembers.
  ///
  /// In en, this message translates to:
  /// **'Retry loading members'**
  String get pairingRetryMembers;

  /// No description provided for @pairingWhoAreYou.
  ///
  /// In en, this message translates to:
  /// **'Who are you?'**
  String get pairingWhoAreYou;

  /// No description provided for @pairingAlreadyOnHome.
  ///
  /// In en, this message translates to:
  /// **'Already on this home'**
  String get pairingAlreadyOnHome;

  /// No description provided for @pairingSelectProfile.
  ///
  /// In en, this message translates to:
  /// **'Select your profile'**
  String get pairingSelectProfile;

  /// No description provided for @pairingNoMembersFirst.
  ///
  /// In en, this message translates to:
  /// **'No family members yet — you will be the first.'**
  String get pairingNoMembersFirst;

  /// No description provided for @pairingNoExistingProfiles.
  ///
  /// In en, this message translates to:
  /// **'No existing family profiles yet. Switch to \"I\'m new\" to create one.'**
  String get pairingNoExistingProfiles;

  /// No description provided for @pairingNameRequired.
  ///
  /// In en, this message translates to:
  /// **'Please enter your name'**
  String get pairingNameRequired;

  /// No description provided for @pairingSelectRequired.
  ///
  /// In en, this message translates to:
  /// **'Please select your profile'**
  String get pairingSelectRequired;

  /// No description provided for @pairingLanAvailable.
  ///
  /// In en, this message translates to:
  /// **'LAN: available'**
  String get pairingLanAvailable;

  /// No description provided for @pairingRelayAvailable.
  ///
  /// In en, this message translates to:
  /// **'Relay: available'**
  String get pairingRelayAvailable;

  /// No description provided for @pairingPeer.
  ///
  /// In en, this message translates to:
  /// **'Peer: {peer}'**
  String pairingPeer(String peer);

  /// No description provided for @pairingNameHintDad.
  ///
  /// In en, this message translates to:
  /// **'e.g. Dad'**
  String get pairingNameHintDad;

  /// No description provided for @pairingNameHintMom.
  ///
  /// In en, this message translates to:
  /// **'e.g. Mom, Alex'**
  String get pairingNameHintMom;

  /// No description provided for @pairingChooseUniqueName.
  ///
  /// In en, this message translates to:
  /// **'Choose a name that is not already used below.'**
  String get pairingChooseUniqueName;

  /// No description provided for @pairingSameNameHint.
  ///
  /// In en, this message translates to:
  /// **'Use the same name you created on your first phone.'**
  String get pairingSameNameHint;

  /// No description provided for @pairingTapIfSecondPhone.
  ///
  /// In en, this message translates to:
  /// **'Tap a name if this is your second phone (I\'m back).'**
  String get pairingTapIfSecondPhone;

  /// No description provided for @feedEmptyTitle.
  ///
  /// In en, this message translates to:
  /// **'Your circle is quiet'**
  String get feedEmptyTitle;

  /// No description provided for @feedEmptyHint.
  ///
  /// In en, this message translates to:
  /// **'No posts yet. Share an update with your bonded contacts.'**
  String get feedEmptyHint;

  /// No description provided for @feedHint.
  ///
  /// In en, this message translates to:
  /// **'Updates from you and bonded contacts.'**
  String get feedHint;

  /// No description provided for @feedDeleteTitle.
  ///
  /// In en, this message translates to:
  /// **'Delete post?'**
  String get feedDeleteTitle;

  /// No description provided for @feedDeleteBody.
  ///
  /// In en, this message translates to:
  /// **'This cannot be undone.'**
  String get feedDeleteBody;

  /// No description provided for @blogPairHint.
  ///
  /// In en, this message translates to:
  /// **'Pair with a home node to write and manage Blog posts.'**
  String get blogPairHint;

  /// No description provided for @blogConnectHint.
  ///
  /// In en, this message translates to:
  /// **'Connect to a home node to manage Blog.'**
  String get blogConnectHint;

  /// No description provided for @blogDeleteTitle.
  ///
  /// In en, this message translates to:
  /// **'Delete post?'**
  String get blogDeleteTitle;

  /// No description provided for @blogDeleteBody.
  ///
  /// In en, this message translates to:
  /// **'Delete “{title}”? This cannot be undone.'**
  String blogDeleteBody(String title);

  /// No description provided for @feedWhatsOnMind.
  ///
  /// In en, this message translates to:
  /// **'What\'s on your mind?'**
  String get feedWhatsOnMind;

  /// No description provided for @feedShareHint.
  ///
  /// In en, this message translates to:
  /// **'Share an update with bonded contacts…'**
  String get feedShareHint;

  /// No description provided for @feedPhotos.
  ///
  /// In en, this message translates to:
  /// **'Photos'**
  String get feedPhotos;

  /// No description provided for @feedVisibility.
  ///
  /// In en, this message translates to:
  /// **'Visibility'**
  String get feedVisibility;

  /// No description provided for @feedVisBonded.
  ///
  /// In en, this message translates to:
  /// **'Bonded contacts'**
  String get feedVisBonded;

  /// No description provided for @feedVisSelected.
  ///
  /// In en, this message translates to:
  /// **'Selected contacts'**
  String get feedVisSelected;

  /// No description provided for @feedVisOnlyMe.
  ///
  /// In en, this message translates to:
  /// **'Only me'**
  String get feedVisOnlyMe;

  /// No description provided for @feedNeedTextOrPhoto.
  ///
  /// In en, this message translates to:
  /// **'Add text or at least one photo'**
  String get feedNeedTextOrPhoto;

  /// No description provided for @feedNeedContact.
  ///
  /// In en, this message translates to:
  /// **'Select at least one contact'**
  String get feedNeedContact;

  /// No description provided for @feedSelectedHint.
  ///
  /// In en, this message translates to:
  /// **'Only these contacts can see this post. Pick at least one.'**
  String get feedSelectedHint;

  /// No description provided for @feedNoContacts.
  ///
  /// In en, this message translates to:
  /// **'No bonded contacts yet — add a contact first, or choose Bonded / Only me.'**
  String get feedNoContacts;

  /// No description provided for @feedAiDraft.
  ///
  /// In en, this message translates to:
  /// **'AI draft'**
  String get feedAiDraft;

  /// No description provided for @feedDiscard.
  ///
  /// In en, this message translates to:
  /// **'Discard'**
  String get feedDiscard;

  /// No description provided for @feedInsert.
  ///
  /// In en, this message translates to:
  /// **'Insert'**
  String get feedInsert;

  /// No description provided for @feedReplace.
  ///
  /// In en, this message translates to:
  /// **'Replace'**
  String get feedReplace;

  /// No description provided for @peoplePairHint.
  ///
  /// In en, this message translates to:
  /// **'Pair with a home node to discover people on the mesh.'**
  String get peoplePairHint;

  /// No description provided for @peopleConnectHint.
  ///
  /// In en, this message translates to:
  /// **'Connect to a home node to discover people.'**
  String get peopleConnectHint;

  /// No description provided for @peopleHint.
  ///
  /// In en, this message translates to:
  /// **'Search by interest, topic, peer ID, or paste an envoy://contact link — then say hello.'**
  String get peopleHint;

  /// No description provided for @peopleTryTopic.
  ///
  /// In en, this message translates to:
  /// **'Try a topic'**
  String get peopleTryTopic;

  /// No description provided for @peopleTopic.
  ///
  /// In en, this message translates to:
  /// **'Topic'**
  String get peopleTopic;

  /// No description provided for @peopleInterest.
  ///
  /// In en, this message translates to:
  /// **'Interest'**
  String get peopleInterest;

  /// No description provided for @peopleTopicHint.
  ///
  /// In en, this message translates to:
  /// **'topic, peer ID, or envoy://contact…'**
  String get peopleTopicHint;

  /// No description provided for @peopleInterestHint.
  ///
  /// In en, this message translates to:
  /// **'food, travel, peer ID, or contact link…'**
  String get peopleInterestHint;

  /// No description provided for @peopleOnMesh.
  ///
  /// In en, this message translates to:
  /// **'People on the mesh'**
  String get peopleOnMesh;

  /// No description provided for @peopleResults.
  ///
  /// In en, this message translates to:
  /// **'Results'**
  String get peopleResults;

  /// No description provided for @peopleEmpty.
  ///
  /// In en, this message translates to:
  /// **'No people to show yet.'**
  String get peopleEmpty;

  /// No description provided for @peopleProfile.
  ///
  /// In en, this message translates to:
  /// **'Profile'**
  String get peopleProfile;

  /// No description provided for @peopleBlog.
  ///
  /// In en, this message translates to:
  /// **'Blog'**
  String get peopleBlog;

  /// No description provided for @peopleSayHello.
  ///
  /// In en, this message translates to:
  /// **'Say Hello'**
  String get peopleSayHello;

  /// No description provided for @peopleHelloSent.
  ///
  /// In en, this message translates to:
  /// **'Hello sent'**
  String get peopleHelloSent;

  /// No description provided for @peoplePendingHop.
  ///
  /// In en, this message translates to:
  /// **'Reachable in a moment'**
  String get peoplePendingHop;

  /// No description provided for @peoplePendingHopHint.
  ///
  /// In en, this message translates to:
  /// **'This person is online, but their connection is still being set up. Try again in a few seconds.'**
  String get peoplePendingHopHint;

  /// No description provided for @peopleEnterSearch.
  ///
  /// In en, this message translates to:
  /// **'Enter an interest, topic, peer ID, or contact link.'**
  String get peopleEnterSearch;

  /// No description provided for @peopleNoMatches.
  ///
  /// In en, this message translates to:
  /// **'No matches for that search.'**
  String get peopleNoMatches;

  /// No description provided for @peopleNoneFound.
  ///
  /// In en, this message translates to:
  /// **'No public people found on the mesh yet.'**
  String get peopleNoneFound;

  /// No description provided for @peopleSearchReportHint.
  ///
  /// In en, this message translates to:
  /// **'Searched nearby, the internet, and the relays.'**
  String get peopleSearchReportHint;

  /// No description provided for @peopleSearchRelayUnreachable.
  ///
  /// In en, this message translates to:
  /// **'The relays did not answer — this network may block them, or the other device is offline.'**
  String get peopleSearchRelayUnreachable;

  /// No description provided for @peopleHelloMessage.
  ///
  /// In en, this message translates to:
  /// **'Hi — I\'d like to connect on Envoy.'**
  String get peopleHelloMessage;

  /// No description provided for @peopleOpenLink.
  ///
  /// In en, this message translates to:
  /// **'Open link'**
  String get peopleOpenLink;

  /// No description provided for @filesPairHint.
  ///
  /// In en, this message translates to:
  /// **'Pair with a home node to manage My Files.'**
  String get filesPairHint;

  /// No description provided for @filesConnectHint.
  ///
  /// In en, this message translates to:
  /// **'Connect to a home node to manage files.'**
  String get filesConnectHint;

  /// No description provided for @filesSearchHint.
  ///
  /// In en, this message translates to:
  /// **'Search library'**
  String get filesSearchHint;

  /// No description provided for @filesVaultHint.
  ///
  /// In en, this message translates to:
  /// **'Vault library — chat attachments and profile photos stay in chat / Profile'**
  String get filesVaultHint;

  /// No description provided for @filesEmpty.
  ///
  /// In en, this message translates to:
  /// **'No library files yet.'**
  String get filesEmpty;

  /// No description provided for @filesImported.
  ///
  /// In en, this message translates to:
  /// **'Imported {name}'**
  String filesImported(String name);

  /// No description provided for @filesImportFailed.
  ///
  /// In en, this message translates to:
  /// **'Import failed: {error}'**
  String filesImportFailed(String error);

  /// No description provided for @filesPreviewFailed.
  ///
  /// In en, this message translates to:
  /// **'Preview failed: {error}'**
  String filesPreviewFailed(String error);

  /// No description provided for @filesNoContactsShare.
  ///
  /// In en, this message translates to:
  /// **'No bonded contacts to share with'**
  String get filesNoContactsShare;

  /// No description provided for @filesShareWith.
  ///
  /// In en, this message translates to:
  /// **'Share with…'**
  String get filesShareWith;

  /// No description provided for @filesShareSent.
  ///
  /// In en, this message translates to:
  /// **'Share sent'**
  String get filesShareSent;

  /// No description provided for @filesShareFailed.
  ///
  /// In en, this message translates to:
  /// **'Share failed: {error}'**
  String filesShareFailed(String error);

  /// No description provided for @filesImport.
  ///
  /// In en, this message translates to:
  /// **'Import'**
  String get filesImport;

  /// No description provided for @filesPreviewUnavailable.
  ///
  /// In en, this message translates to:
  /// **'Preview not available for {mime} ({bytes} bytes).'**
  String filesPreviewUnavailable(String mime, int bytes);

  /// No description provided for @publishedTitle.
  ///
  /// In en, this message translates to:
  /// **'Published content — {name}'**
  String publishedTitle(String name);

  /// No description provided for @publishedPhotoWall.
  ///
  /// In en, this message translates to:
  /// **'Photo'**
  String get publishedPhotoWall;

  /// No description provided for @publishedFeed.
  ///
  /// In en, this message translates to:
  /// **'Feed'**
  String get publishedFeed;

  /// No description provided for @engagementCommentHint.
  ///
  /// In en, this message translates to:
  /// **'Write a comment…'**
  String get engagementCommentHint;

  /// No description provided for @engagementRemoveCommentTooltip.
  ///
  /// In en, this message translates to:
  /// **'Remove comment'**
  String get engagementRemoveCommentTooltip;

  /// No description provided for @profileTitle.
  ///
  /// In en, this message translates to:
  /// **'Profile'**
  String get profileTitle;

  /// No description provided for @profileMyTitle.
  ///
  /// In en, this message translates to:
  /// **'My profile'**
  String get profileMyTitle;

  /// No description provided for @profileUnnamed.
  ///
  /// In en, this message translates to:
  /// **'Unnamed'**
  String get profileUnnamed;

  /// No description provided for @profileRemovePhotoTitle.
  ///
  /// In en, this message translates to:
  /// **'Remove photo?'**
  String get profileRemovePhotoTitle;

  /// No description provided for @profileNameRequired.
  ///
  /// In en, this message translates to:
  /// **'Display name or username is required'**
  String get profileNameRequired;

  /// No description provided for @profileSaved.
  ///
  /// In en, this message translates to:
  /// **'Profile saved'**
  String get profileSaved;

  /// No description provided for @profilePhotoFromHome.
  ///
  /// In en, this message translates to:
  /// **'Photo comes from your home node profile'**
  String get profilePhotoFromHome;

  /// No description provided for @profileUsername.
  ///
  /// In en, this message translates to:
  /// **'Username'**
  String get profileUsername;

  /// No description provided for @profileBio.
  ///
  /// In en, this message translates to:
  /// **'Bio'**
  String get profileBio;

  /// No description provided for @profileHobbiesHint.
  ///
  /// In en, this message translates to:
  /// **'e.g. cooking, hiking'**
  String get profileHobbiesHint;

  /// No description provided for @profileKnowledgeHint.
  ///
  /// In en, this message translates to:
  /// **'e.g. home networking'**
  String get profileKnowledgeHint;

  /// No description provided for @profileBioHint.
  ///
  /// In en, this message translates to:
  /// **'Add a short bio so contacts recognize you.'**
  String get profileBioHint;

  /// No description provided for @profilePhotos.
  ///
  /// In en, this message translates to:
  /// **'Photos'**
  String get profilePhotos;

  /// No description provided for @profileNoPhotosYet.
  ///
  /// In en, this message translates to:
  /// **'No photos yet — add one to your wall'**
  String get profileNoPhotosYet;

  /// No description provided for @profileNoPhotosShared.
  ///
  /// In en, this message translates to:
  /// **'No photos shared'**
  String get profileNoPhotosShared;

  /// No description provided for @profileLongPressRemove.
  ///
  /// In en, this message translates to:
  /// **'Long-press a photo to remove it'**
  String get profileLongPressRemove;

  /// No description provided for @contactsSearchHint.
  ///
  /// In en, this message translates to:
  /// **'Search contacts…'**
  String get contactsSearchHint;

  /// No description provided for @contactsEmpty.
  ///
  /// In en, this message translates to:
  /// **'No contacts yet'**
  String get contactsEmpty;

  /// No description provided for @contactsEmptyHint.
  ///
  /// In en, this message translates to:
  /// **'Your bonded contacts will appear here.'**
  String get contactsEmptyHint;

  /// No description provided for @contactsChat.
  ///
  /// In en, this message translates to:
  /// **'Chat'**
  String get contactsChat;

  /// No description provided for @callIncoming.
  ///
  /// In en, this message translates to:
  /// **'Incoming voice call'**
  String get callIncoming;

  /// No description provided for @callConnected.
  ///
  /// In en, this message translates to:
  /// **'Connected'**
  String get callConnected;

  /// No description provided for @callConnecting.
  ///
  /// In en, this message translates to:
  /// **'Connecting…'**
  String get callConnecting;

  /// No description provided for @callDisconnected.
  ///
  /// In en, this message translates to:
  /// **'Disconnected'**
  String get callDisconnected;

  /// No description provided for @callSwitchCamera.
  ///
  /// In en, this message translates to:
  /// **'Switch camera'**
  String get callSwitchCamera;

  /// No description provided for @authorPublish.
  ///
  /// In en, this message translates to:
  /// **'Publish'**
  String get authorPublish;

  /// No description provided for @authorType.
  ///
  /// In en, this message translates to:
  /// **'Type'**
  String get authorType;

  /// No description provided for @authorTypeProfile.
  ///
  /// In en, this message translates to:
  /// **'Profile'**
  String get authorTypeProfile;

  /// No description provided for @authorTypePhoto.
  ///
  /// In en, this message translates to:
  /// **'PhotoWall photo'**
  String get authorTypePhoto;

  /// No description provided for @authorTypeBlog.
  ///
  /// In en, this message translates to:
  /// **'Blog post'**
  String get authorTypeBlog;

  /// No description provided for @authorVisPublic.
  ///
  /// In en, this message translates to:
  /// **'Public'**
  String get authorVisPublic;

  /// No description provided for @authorVisBonded.
  ///
  /// In en, this message translates to:
  /// **'Bonded'**
  String get authorVisBonded;

  /// No description provided for @authorVisPrivate.
  ///
  /// In en, this message translates to:
  /// **'Private'**
  String get authorVisPrivate;

  /// No description provided for @authorCaption.
  ///
  /// In en, this message translates to:
  /// **'Caption'**
  String get authorCaption;

  /// No description provided for @authorCaptionOptional.
  ///
  /// In en, this message translates to:
  /// **'Caption (optional)'**
  String get authorCaptionOptional;

  /// No description provided for @authorBody.
  ///
  /// In en, this message translates to:
  /// **'Body'**
  String get authorBody;

  /// No description provided for @authorBodyMarkdown.
  ///
  /// In en, this message translates to:
  /// **'Body (markdown)'**
  String get authorBodyMarkdown;

  /// No description provided for @authorTitle.
  ///
  /// In en, this message translates to:
  /// **'Title'**
  String get authorTitle;

  /// No description provided for @authorTitleRequired.
  ///
  /// In en, this message translates to:
  /// **'Title is required'**
  String get authorTitleRequired;

  /// No description provided for @authorPickPhoto.
  ///
  /// In en, this message translates to:
  /// **'Pick a photo first'**
  String get authorPickPhoto;

  /// No description provided for @authorChooseAvatar.
  ///
  /// In en, this message translates to:
  /// **'Choose avatar'**
  String get authorChooseAvatar;

  /// No description provided for @authorChoosePhoto.
  ///
  /// In en, this message translates to:
  /// **'Choose photo'**
  String get authorChoosePhoto;

  /// No description provided for @aiDraftButton.
  ///
  /// In en, this message translates to:
  /// **'Draft with AI'**
  String get aiDraftButton;

  /// No description provided for @aiDraftEmphasize.
  ///
  /// In en, this message translates to:
  /// **'What should it emphasize? (optional)'**
  String get aiDraftEmphasize;

  /// No description provided for @aiDraftEmphasizeHint.
  ///
  /// In en, this message translates to:
  /// **'e.g. weekend hike with friends'**
  String get aiDraftEmphasizeHint;

  /// No description provided for @aiDraftMode.
  ///
  /// In en, this message translates to:
  /// **'Mode'**
  String get aiDraftMode;

  /// No description provided for @aiDraftTone.
  ///
  /// In en, this message translates to:
  /// **'Tone'**
  String get aiDraftTone;

  /// No description provided for @aiDraftRewrite.
  ///
  /// In en, this message translates to:
  /// **'Rewrite'**
  String get aiDraftRewrite;

  /// No description provided for @aiDraftExpand.
  ///
  /// In en, this message translates to:
  /// **'Expand'**
  String get aiDraftExpand;

  /// No description provided for @aiDraftShorten.
  ///
  /// In en, this message translates to:
  /// **'Shorten'**
  String get aiDraftShorten;

  /// No description provided for @aiDraftGenerate.
  ///
  /// In en, this message translates to:
  /// **'Generate'**
  String get aiDraftGenerate;

  /// No description provided for @aiDraftNoModel.
  ///
  /// In en, this message translates to:
  /// **'No AI model configured on the home node.'**
  String get aiDraftNoModel;

  /// No description provided for @aiDraftEmpty.
  ///
  /// In en, this message translates to:
  /// **'Empty draft from model'**
  String get aiDraftEmpty;

  /// No description provided for @aiDraftBio.
  ///
  /// In en, this message translates to:
  /// **'Draft bio'**
  String get aiDraftBio;

  /// No description provided for @aiDraftBlog.
  ///
  /// In en, this message translates to:
  /// **'Draft blog post'**
  String get aiDraftBlog;

  /// No description provided for @aiDraftFeed.
  ///
  /// In en, this message translates to:
  /// **'Draft Feed update'**
  String get aiDraftFeed;

  /// No description provided for @aiDraftCaption.
  ///
  /// In en, this message translates to:
  /// **'Draft caption'**
  String get aiDraftCaption;

  /// No description provided for @settingsAiModelIntro.
  ///
  /// In en, this message translates to:
  /// **'Cloud model provider for the home-node assistant. Changes apply on the next assistant turn.'**
  String get settingsAiModelIntro;

  /// No description provided for @settingsHomeUses.
  ///
  /// In en, this message translates to:
  /// **'Home uses {mode}'**
  String settingsHomeUses(String mode);

  /// No description provided for @settingsEndpoint.
  ///
  /// In en, this message translates to:
  /// **'Endpoint:'**
  String get settingsEndpoint;

  /// No description provided for @settingsModelLabel.
  ///
  /// In en, this message translates to:
  /// **'Model:'**
  String get settingsModelLabel;

  /// No description provided for @settingsEditOnSocial.
  ///
  /// In en, this message translates to:
  /// **'Edit this provider on the home-node Social UI for advanced options.'**
  String get settingsEditOnSocial;

  /// No description provided for @settingsProvider.
  ///
  /// In en, this message translates to:
  /// **'Provider'**
  String get settingsProvider;

  /// No description provided for @settingsEndpointUrl.
  ///
  /// In en, this message translates to:
  /// **'Endpoint URL'**
  String get settingsEndpointUrl;

  /// No description provided for @settingsModel.
  ///
  /// In en, this message translates to:
  /// **'Model'**
  String get settingsModel;

  /// No description provided for @settingsCustomModel.
  ///
  /// In en, this message translates to:
  /// **'Custom model name'**
  String get settingsCustomModel;

  /// No description provided for @settingsApiKey.
  ///
  /// In en, this message translates to:
  /// **'API key'**
  String get settingsApiKey;

  /// No description provided for @settingsApiKeySaved.
  ///
  /// In en, this message translates to:
  /// **'A key is already saved on the home node'**
  String get settingsApiKeySaved;

  /// No description provided for @settingsAiModelSaved.
  ///
  /// In en, this message translates to:
  /// **'AI model saved'**
  String get settingsAiModelSaved;

  /// No description provided for @settingsAiModelTestChat.
  ///
  /// In en, this message translates to:
  /// **'Test chat model'**
  String get settingsAiModelTestChat;

  /// No description provided for @settingsAiModelTestChatBusy.
  ///
  /// In en, this message translates to:
  /// **'Testing…'**
  String get settingsAiModelTestChatBusy;

  /// No description provided for @settingsAiModelTestChatOk.
  ///
  /// In en, this message translates to:
  /// **'Chat model OK — {modelName} in {latencyMs} ms'**
  String settingsAiModelTestChatOk(String modelName, int latencyMs);

  /// No description provided for @settingsAiModelTestChatFail.
  ///
  /// In en, this message translates to:
  /// **'Chat model failed: {error}'**
  String settingsAiModelTestChatFail(String error);

  /// No description provided for @settingsSaveFailed.
  ///
  /// In en, this message translates to:
  /// **'Save failed: {error}'**
  String settingsSaveFailed(String error);

  /// No description provided for @settingsDefault.
  ///
  /// In en, this message translates to:
  /// **'(default)'**
  String get settingsDefault;

  /// No description provided for @settingsAiEngineIntro.
  ///
  /// In en, this message translates to:
  /// **'Choose which external agent the home node forwards assistant turns to.'**
  String get settingsAiEngineIntro;

  /// No description provided for @settingsExternalAgent.
  ///
  /// In en, this message translates to:
  /// **'External agent'**
  String get settingsExternalAgent;

  /// No description provided for @settingsWebhookUrl.
  ///
  /// In en, this message translates to:
  /// **'Webhook URL'**
  String get settingsWebhookUrl;

  /// No description provided for @settingsHowToStart.
  ///
  /// In en, this message translates to:
  /// **'How to start'**
  String get settingsHowToStart;

  /// No description provided for @settingsBuiltIntoHome.
  ///
  /// In en, this message translates to:
  /// **'Built into the home node'**
  String get settingsBuiltIntoHome;

  /// No description provided for @settingsNoExtProcess.
  ///
  /// In en, this message translates to:
  /// **'No separate Ext Agent process required.'**
  String get settingsNoExtProcess;

  /// No description provided for @settingsBridgePort.
  ///
  /// In en, this message translates to:
  /// **'Bridge listen port'**
  String get settingsBridgePort;

  /// No description provided for @settingsBridgeEnabled.
  ///
  /// In en, this message translates to:
  /// **'Bridge enabled'**
  String get settingsBridgeEnabled;

  /// No description provided for @settingsBridgeHint.
  ///
  /// In en, this message translates to:
  /// **'Forward assistant turns to the selected external agent.'**
  String get settingsBridgeHint;

  /// No description provided for @settingsOpenClawEnabled.
  ///
  /// In en, this message translates to:
  /// **'OpenClaw enabled'**
  String get settingsOpenClawEnabled;

  /// No description provided for @settingsOpenClawHint.
  ///
  /// In en, this message translates to:
  /// **'Built-in OpenClaw gateway (EnvoyAI) on next node start.'**
  String get settingsOpenClawHint;

  /// No description provided for @settingsOpenClawUnavailable.
  ///
  /// In en, this message translates to:
  /// **'OpenClaw status unavailable'**
  String get settingsOpenClawUnavailable;

  /// No description provided for @settingsOpenClawStatus.
  ///
  /// In en, this message translates to:
  /// **'OpenClaw {state}'**
  String settingsOpenClawStatus(String state);

  /// No description provided for @settingsExtAgentStatus.
  ///
  /// In en, this message translates to:
  /// **'Ext Agent {state}'**
  String settingsExtAgentStatus(String state);

  /// No description provided for @settingsEnabled.
  ///
  /// In en, this message translates to:
  /// **'enabled'**
  String get settingsEnabled;

  /// No description provided for @settingsDisabled.
  ///
  /// In en, this message translates to:
  /// **'disabled'**
  String get settingsDisabled;

  /// No description provided for @settingsAiEngineSaved.
  ///
  /// In en, this message translates to:
  /// **'AI Engine saved'**
  String get settingsAiEngineSaved;

  /// No description provided for @settingsNotConnectedNode.
  ///
  /// In en, this message translates to:
  /// **'Not connected to a home node'**
  String get settingsNotConnectedNode;

  /// No description provided for @settingsPiState.
  ///
  /// In en, this message translates to:
  /// **'State: {state}'**
  String settingsPiState(String state);

  /// No description provided for @settingsPiBuiltIn.
  ///
  /// In en, this message translates to:
  /// **'Coding tools on your home computer'**
  String get settingsPiBuiltIn;

  /// No description provided for @settingsPiLocalOnly.
  ///
  /// In en, this message translates to:
  /// **'Envoy Harness is built-in for Coding and the Ext Agent chat assistant. Pi is optional if you install the Pi CLI on your home computer.'**
  String get settingsPiLocalOnly;

  /// No description provided for @settingsPiEnabled.
  ///
  /// In en, this message translates to:
  /// **'Enable Pi'**
  String get settingsPiEnabled;

  /// No description provided for @settingsPiCodingBackend.
  ///
  /// In en, this message translates to:
  /// **'Active engine'**
  String get settingsPiCodingBackend;

  /// No description provided for @settingsPiCodingBackendPi.
  ///
  /// In en, this message translates to:
  /// **'Pi (optional CLI)'**
  String get settingsPiCodingBackendPi;

  /// No description provided for @settingsPiCodingBackendEh.
  ///
  /// In en, this message translates to:
  /// **'envoy-harness (ACP)'**
  String get settingsPiCodingBackendEh;

  /// No description provided for @settingsPiCodingBackendHint.
  ///
  /// In en, this message translates to:
  /// **'Which engine receives coding chat and approvals. Does not erase the other engine\'s settings.'**
  String get settingsPiCodingBackendHint;

  /// No description provided for @settingsPiCodingBackendSaved.
  ///
  /// In en, this message translates to:
  /// **'Active engine updated'**
  String get settingsPiCodingBackendSaved;

  /// No description provided for @settingsPiSectionTitle.
  ///
  /// In en, this message translates to:
  /// **'Pi'**
  String get settingsPiSectionTitle;

  /// No description provided for @settingsPiSectionHint.
  ///
  /// In en, this message translates to:
  /// **'Optional when the Pi CLI is installed on your home computer — enable and model override'**
  String get settingsPiSectionHint;

  /// No description provided for @settingsEhSectionTitle.
  ///
  /// In en, this message translates to:
  /// **'Envoy Harness'**
  String get settingsEhSectionTitle;

  /// No description provided for @settingsEhSectionHint.
  ///
  /// In en, this message translates to:
  /// **'Powers coding chat and is always available in Terminal — auto-run policy (project folder is in the Envoy chat)'**
  String get settingsEhSectionHint;

  /// No description provided for @settingsEhAutoRunPolicy.
  ///
  /// In en, this message translates to:
  /// **'Envoy Harness auto-run'**
  String get settingsEhAutoRunPolicy;

  /// No description provided for @settingsEhAutoRunAlways.
  ///
  /// In en, this message translates to:
  /// **'Always confirm'**
  String get settingsEhAutoRunAlways;

  /// No description provided for @settingsEhAutoRunSafe.
  ///
  /// In en, this message translates to:
  /// **'Confirm destructive only'**
  String get settingsEhAutoRunSafe;

  /// No description provided for @settingsEhAutoRunOff.
  ///
  /// In en, this message translates to:
  /// **'Off — always show preview'**
  String get settingsEhAutoRunOff;

  /// No description provided for @settingsEhAutoRunNever.
  ///
  /// In en, this message translates to:
  /// **'Never ask (auto-allow all)'**
  String get settingsEhAutoRunNever;

  /// No description provided for @settingsEhAutoRunSaved.
  ///
  /// In en, this message translates to:
  /// **'Envoy Harness auto-run updated'**
  String get settingsEhAutoRunSaved;

  /// No description provided for @settingsEhActiveBadge.
  ///
  /// In en, this message translates to:
  /// **'active'**
  String get settingsEhActiveBadge;

  /// No description provided for @settingsPiOverrideHint.
  ///
  /// In en, this message translates to:
  /// **'Pi model override (optional). Clear to inherit AI Model settings.'**
  String get settingsPiOverrideHint;

  /// No description provided for @settingsPiModelName.
  ///
  /// In en, this message translates to:
  /// **'Model name'**
  String get settingsPiModelName;

  /// No description provided for @settingsPiEndpoint.
  ///
  /// In en, this message translates to:
  /// **'Endpoint'**
  String get settingsPiEndpoint;

  /// No description provided for @settingsPiLeaveBlankKey.
  ///
  /// In en, this message translates to:
  /// **'Leave blank to keep the saved key'**
  String get settingsPiLeaveBlankKey;

  /// No description provided for @settingsPiSaveOverride.
  ///
  /// In en, this message translates to:
  /// **'Save model override'**
  String get settingsPiSaveOverride;

  /// No description provided for @settingsPiClearOverride.
  ///
  /// In en, this message translates to:
  /// **'Clear override (inherit AI Model)'**
  String get settingsPiClearOverride;

  /// No description provided for @settingsPiModelSaved.
  ///
  /// In en, this message translates to:
  /// **'Pi model saved'**
  String get settingsPiModelSaved;

  /// No description provided for @settingsPiModelRequired.
  ///
  /// In en, this message translates to:
  /// **'Model name is required'**
  String get settingsPiModelRequired;

  /// No description provided for @settingsPiInherits.
  ///
  /// In en, this message translates to:
  /// **'Pi inherits EnvoyMesh model settings'**
  String get settingsPiInherits;

  /// No description provided for @settingsPiFailed.
  ///
  /// In en, this message translates to:
  /// **'Failed: {error}'**
  String settingsPiFailed(String error);

  /// No description provided for @settingsPiClearFailed.
  ///
  /// In en, this message translates to:
  /// **'Clear failed: {error}'**
  String settingsPiClearFailed(String error);

  /// No description provided for @settingsPiProviderCustom.
  ///
  /// In en, this message translates to:
  /// **'{provider} (custom)'**
  String settingsPiProviderCustom(String provider);

  /// No description provided for @aiEngineReadonlyHint.
  ///
  /// In en, this message translates to:
  /// **'Both blocks are read-only on mobile. Configure on the home node (Settings → AI → AI Engine).'**
  String get aiEngineReadonlyHint;

  /// No description provided for @aiEngineBuiltInOpenClaw.
  ///
  /// In en, this message translates to:
  /// **'Built-in OpenClaw'**
  String get aiEngineBuiltInOpenClaw;

  /// No description provided for @aiEngineExtBridge.
  ///
  /// In en, this message translates to:
  /// **'External Agent Bridge'**
  String get aiEngineExtBridge;

  /// No description provided for @aiEngineModeBoth.
  ///
  /// In en, this message translates to:
  /// **'Built-in + Ext'**
  String get aiEngineModeBoth;

  /// No description provided for @aiEngineModeBuiltIn.
  ///
  /// In en, this message translates to:
  /// **'Built-in only'**
  String get aiEngineModeBuiltIn;

  /// No description provided for @aiEngineModeExt.
  ///
  /// In en, this message translates to:
  /// **'Ext only'**
  String get aiEngineModeExt;

  /// No description provided for @aiEngineModeNone.
  ///
  /// In en, this message translates to:
  /// **'None'**
  String get aiEngineModeNone;

  /// No description provided for @aiEngineRunning.
  ///
  /// In en, this message translates to:
  /// **'Running'**
  String get aiEngineRunning;

  /// No description provided for @aiEngineConfigured.
  ///
  /// In en, this message translates to:
  /// **'Configured (not running)'**
  String get aiEngineConfigured;

  /// No description provided for @aiEngineDisabled.
  ///
  /// In en, this message translates to:
  /// **'Disabled'**
  String get aiEngineDisabled;

  /// No description provided for @browserTitle.
  ///
  /// In en, this message translates to:
  /// **'Browser'**
  String get browserTitle;

  /// No description provided for @browserGo.
  ///
  /// In en, this message translates to:
  /// **'Go'**
  String get browserGo;

  /// No description provided for @browserBack.
  ///
  /// In en, this message translates to:
  /// **'Back'**
  String get browserBack;

  /// No description provided for @browserForward.
  ///
  /// In en, this message translates to:
  /// **'Forward'**
  String get browserForward;

  /// No description provided for @browserReload.
  ///
  /// In en, this message translates to:
  /// **'Reload'**
  String get browserReload;

  /// No description provided for @browserPairFirst.
  ///
  /// In en, this message translates to:
  /// **'Not connected to home node — pair and reconnect first.'**
  String get browserPairFirst;

  /// No description provided for @browserIntegrityFailed.
  ///
  /// In en, this message translates to:
  /// **'Content integrity check failed — refused to render'**
  String get browserIntegrityFailed;

  /// No description provided for @browserDecodeImageFailed.
  ///
  /// In en, this message translates to:
  /// **'Failed to decode image: {error}'**
  String browserDecodeImageFailed(String error);

  /// No description provided for @browserPhoto.
  ///
  /// In en, this message translates to:
  /// **'Photo'**
  String get browserPhoto;

  /// No description provided for @browserPhotos.
  ///
  /// In en, this message translates to:
  /// **'Photos'**
  String get browserPhotos;

  /// No description provided for @browserNoPhotos.
  ///
  /// In en, this message translates to:
  /// **'No photos yet.'**
  String get browserNoPhotos;

  /// No description provided for @browserHint.
  ///
  /// In en, this message translates to:
  /// **'Enter an envoy:// URL to browse content served by a bonded contact.'**
  String get browserHint;

  /// No description provided for @extSwitchTitle.
  ///
  /// In en, this message translates to:
  /// **'Switch Ext Agent'**
  String get extSwitchTitle;

  /// No description provided for @extSwitchTooltip.
  ///
  /// In en, this message translates to:
  /// **'Switch Ext Agent ({name})'**
  String extSwitchTooltip(String name);

  /// No description provided for @extNotRunningChat.
  ///
  /// In en, this message translates to:
  /// **'{name} is not running — start it before chatting.'**
  String extNotRunningChat(String name);

  /// No description provided for @extSwitchFailed.
  ///
  /// In en, this message translates to:
  /// **'Switch failed: {error}'**
  String extSwitchFailed(String error);

  /// No description provided for @extNotRunning.
  ///
  /// In en, this message translates to:
  /// **'{name} is not running'**
  String extNotRunning(String name);

  /// No description provided for @extChecking.
  ///
  /// In en, this message translates to:
  /// **'Checking…'**
  String get extChecking;

  /// No description provided for @extCheckAgain.
  ///
  /// In en, this message translates to:
  /// **'Check again'**
  String get extCheckAgain;

  /// No description provided for @audioLoading.
  ///
  /// In en, this message translates to:
  /// **'Loading audio…'**
  String get audioLoading;

  /// No description provided for @audioUnavailable.
  ///
  /// In en, this message translates to:
  /// **'Audio unavailable'**
  String get audioUnavailable;

  /// No description provided for @audioVoiceNote.
  ///
  /// In en, this message translates to:
  /// **'Voice note'**
  String get audioVoiceNote;

  /// No description provided for @meLastAttempt.
  ///
  /// In en, this message translates to:
  /// **'Last attempt: {time}'**
  String meLastAttempt(String time);

  /// No description provided for @meJustNow.
  ///
  /// In en, this message translates to:
  /// **'just now'**
  String get meJustNow;

  /// No description provided for @mePublicIpLabel.
  ///
  /// In en, this message translates to:
  /// **'Host (Tailscale, VPN, or public IP)'**
  String get mePublicIpLabel;

  /// No description provided for @mePublicIpHint.
  ///
  /// In en, this message translates to:
  /// **'e.g. 100.64.1.2 or home.example.com'**
  String get mePublicIpHint;

  /// No description provided for @mePublicIpHelp.
  ///
  /// In en, this message translates to:
  /// **'Use your home computer’s Tailscale/VPN IP or a reachable public hostname.\nEnvoyGo connects over WebSocket to host:port (default 3030) — no SSH on the phone.\nTried after LAN, before relay.'**
  String get mePublicIpHelp;

  /// No description provided for @meNetworkDebug.
  ///
  /// In en, this message translates to:
  /// **'Network Debug'**
  String get meNetworkDebug;

  /// No description provided for @meRunNetworkTests.
  ///
  /// In en, this message translates to:
  /// **'Run Network Tests'**
  String get meRunNetworkTests;

  /// No description provided for @meTesting.
  ///
  /// In en, this message translates to:
  /// **'Testing…'**
  String get meTesting;

  /// No description provided for @meNetworkTestsHint.
  ///
  /// In en, this message translates to:
  /// **'Tests all paths EnvoyGo uses for pairing.'**
  String get meNetworkTestsHint;

  /// No description provided for @meSwitchNode.
  ///
  /// In en, this message translates to:
  /// **'Switch Node'**
  String get meSwitchNode;

  /// No description provided for @chainsRecentTitle.
  ///
  /// In en, this message translates to:
  /// **'Recent team jobs'**
  String get chainsRecentTitle;

  /// No description provided for @chainsActiveTitle.
  ///
  /// In en, this message translates to:
  /// **'Active team jobs'**
  String get chainsActiveTitle;

  /// No description provided for @chainsLoadFailed.
  ///
  /// In en, this message translates to:
  /// **'Failed to load chains'**
  String get chainsLoadFailed;

  /// No description provided for @chainsNoReports.
  ///
  /// In en, this message translates to:
  /// **'No reports yet'**
  String get chainsNoReports;

  /// No description provided for @chainsEmptyHint.
  ///
  /// In en, this message translates to:
  /// **'Team jobs you run on the home node will appear here.\nStart one from this phone or from the home Social UI.'**
  String get chainsEmptyHint;

  /// No description provided for @chainsNoActive.
  ///
  /// In en, this message translates to:
  /// **'No active team jobs on the home node.\nStart one with the button below.'**
  String get chainsNoActive;

  /// No description provided for @chainsReportGone.
  ///
  /// In en, this message translates to:
  /// **'This report is no longer available'**
  String get chainsReportGone;

  /// No description provided for @chainsReportGoneHint.
  ///
  /// In en, this message translates to:
  /// **'It may have been removed by the 90-day GC policy.'**
  String get chainsReportGoneHint;

  /// No description provided for @chainsBackToRecent.
  ///
  /// In en, this message translates to:
  /// **'Back to Recent team jobs'**
  String get chainsBackToRecent;

  /// No description provided for @chainsLoadReportFailed.
  ///
  /// In en, this message translates to:
  /// **'Failed to load report'**
  String get chainsLoadReportFailed;

  /// No description provided for @chainsSummary.
  ///
  /// In en, this message translates to:
  /// **'Summary'**
  String get chainsSummary;

  /// No description provided for @chainsWorkers.
  ///
  /// In en, this message translates to:
  /// **'Workers'**
  String get chainsWorkers;

  /// No description provided for @chainsSubtasks.
  ///
  /// In en, this message translates to:
  /// **'Subtasks'**
  String get chainsSubtasks;

  /// No description provided for @chainsSynthesis.
  ///
  /// In en, this message translates to:
  /// **'Synthesis'**
  String get chainsSynthesis;

  /// No description provided for @chainsDuration.
  ///
  /// In en, this message translates to:
  /// **'Duration'**
  String get chainsDuration;

  /// No description provided for @chainsManageOnSocial.
  ///
  /// In en, this message translates to:
  /// **'Fleet setup, bidding, and recipes stay on the home-node Social UI. Cancel, rebalance, and pin work here too.'**
  String get chainsManageOnSocial;

  /// No description provided for @chainsStartTemplatesSaved.
  ///
  /// In en, this message translates to:
  /// **'Saved templates'**
  String get chainsStartTemplatesSaved;

  /// No description provided for @chainsStartTemplatesBuiltin.
  ///
  /// In en, this message translates to:
  /// **'Quick starts'**
  String get chainsStartTemplatesBuiltin;

  /// No description provided for @chainsStartTitle.
  ///
  /// In en, this message translates to:
  /// **'Start team job'**
  String get chainsStartTitle;

  /// No description provided for @chainsStartFab.
  ///
  /// In en, this message translates to:
  /// **'New team job'**
  String get chainsStartFab;

  /// No description provided for @chainsStartIntro.
  ///
  /// In en, this message translates to:
  /// **'Describe a goal. The home node plans subtasks and assigns bonded Agent Network workers.'**
  String get chainsStartIntro;

  /// No description provided for @chainsStartAssignmentMode.
  ///
  /// In en, this message translates to:
  /// **'Assignment mode'**
  String get chainsStartAssignmentMode;

  /// No description provided for @chainsStartModeSkill.
  ///
  /// In en, this message translates to:
  /// **'By skill'**
  String get chainsStartModeSkill;

  /// No description provided for @chainsStartModeRole.
  ///
  /// In en, this message translates to:
  /// **'By role'**
  String get chainsStartModeRole;

  /// No description provided for @chainsStartModeSkillHint.
  ///
  /// In en, this message translates to:
  /// **'Workers are ranked by matching skills.'**
  String get chainsStartModeSkillHint;

  /// No description provided for @chainsStartModeRoleHint.
  ///
  /// In en, this message translates to:
  /// **'Each step prefers a collaboration role (PM, programmer, …).'**
  String get chainsStartModeRoleHint;

  /// No description provided for @chainsStartTeamStrategy.
  ///
  /// In en, this message translates to:
  /// **'Team strategy'**
  String get chainsStartTeamStrategy;

  /// No description provided for @chainsStartTeamStrategyHint.
  ///
  /// In en, this message translates to:
  /// **'How workers are ranked. Hedged / verify-only are policy labels — a second worker runs on the wire only when immediate-dual gates pass (critical step, budget, independent workers).'**
  String get chainsStartTeamStrategyHint;

  /// No description provided for @chainsStrategyBalanced.
  ///
  /// In en, this message translates to:
  /// **'Balanced'**
  String get chainsStrategyBalanced;

  /// No description provided for @chainsStrategyFastest.
  ///
  /// In en, this message translates to:
  /// **'Fastest'**
  String get chainsStrategyFastest;

  /// No description provided for @chainsStrategyCheapest.
  ///
  /// In en, this message translates to:
  /// **'Cheapest'**
  String get chainsStrategyCheapest;

  /// No description provided for @chainsStrategyHighestConfidence.
  ///
  /// In en, this message translates to:
  /// **'Highest confidence'**
  String get chainsStrategyHighestConfidence;

  /// No description provided for @chainsStrategyPrivacyLocal.
  ///
  /// In en, this message translates to:
  /// **'Privacy (local)'**
  String get chainsStrategyPrivacyLocal;

  /// No description provided for @chainsStrategyDiverseModel.
  ///
  /// In en, this message translates to:
  /// **'Diverse models'**
  String get chainsStrategyDiverseModel;

  /// No description provided for @chainsStartAvailLease.
  ///
  /// In en, this message translates to:
  /// **'Lease'**
  String get chainsStartAvailLease;

  /// No description provided for @chainsStartAvailLegacy.
  ///
  /// In en, this message translates to:
  /// **'Legacy'**
  String get chainsStartAvailLegacy;

  /// No description provided for @chainsStartReliabilityPct.
  ///
  /// In en, this message translates to:
  /// **'Trust {pct}%'**
  String chainsStartReliabilityPct(int pct);

  /// No description provided for @chainsStartReliabilitySparse.
  ///
  /// In en, this message translates to:
  /// **'{level} · {samples} samples'**
  String chainsStartReliabilitySparse(String level, int samples);

  /// No description provided for @chainsStartReliabilityFallbackExact.
  ///
  /// In en, this message translates to:
  /// **'this worker\'s history'**
  String get chainsStartReliabilityFallbackExact;

  /// No description provided for @chainsStartReliabilityFallbackPeerRuntimeSkill.
  ///
  /// In en, this message translates to:
  /// **'similar work on this worker'**
  String get chainsStartReliabilityFallbackPeerRuntimeSkill;

  /// No description provided for @chainsStartReliabilityFallbackPeerRuntime.
  ///
  /// In en, this message translates to:
  /// **'this worker\'s runtime'**
  String get chainsStartReliabilityFallbackPeerRuntime;

  /// No description provided for @chainsStartReliabilityFallbackRuntimeSkill.
  ///
  /// In en, this message translates to:
  /// **'workers with this skill'**
  String get chainsStartReliabilityFallbackRuntimeSkill;

  /// No description provided for @chainsStartReliabilityFallbackPrior.
  ///
  /// In en, this message translates to:
  /// **'general prior (no history yet)'**
  String get chainsStartReliabilityFallbackPrior;

  /// No description provided for @chainsStartGoalLabel.
  ///
  /// In en, this message translates to:
  /// **'Goal'**
  String get chainsStartGoalLabel;

  /// No description provided for @chainsStartGoalHint.
  ///
  /// In en, this message translates to:
  /// **'What should the team accomplish?'**
  String get chainsStartGoalHint;

  /// No description provided for @chainsStartGoalTooShort.
  ///
  /// In en, this message translates to:
  /// **'Goal must be at least {min} characters'**
  String chainsStartGoalTooShort(int min);

  /// No description provided for @chainsStartAttachmentsLabel.
  ///
  /// In en, this message translates to:
  /// **'Attachments'**
  String get chainsStartAttachmentsLabel;

  /// No description provided for @chainsStartAttachmentsAdd.
  ///
  /// In en, this message translates to:
  /// **'Add files'**
  String get chainsStartAttachmentsAdd;

  /// No description provided for @chainsStartAttachmentsHint.
  ///
  /// In en, this message translates to:
  /// **'Tip: add a short label per file (e.g. brief), then mention [brief] in your goal so workers know which file to use — even when the filename is long or unclear.'**
  String get chainsStartAttachmentsHint;

  /// No description provided for @chainsStartAttachmentsMax.
  ///
  /// In en, this message translates to:
  /// **'You can attach up to {max} files'**
  String chainsStartAttachmentsMax(int max);

  /// No description provided for @chainsStartAttachmentTooLarge.
  ///
  /// In en, this message translates to:
  /// **'{name} is too large (max {maxMb} MB)'**
  String chainsStartAttachmentTooLarge(String name, int maxMb);

  /// No description provided for @chainsStartAttachmentUploading.
  ///
  /// In en, this message translates to:
  /// **'Uploading…'**
  String get chainsStartAttachmentUploading;

  /// No description provided for @chainsStartAttachmentFailed.
  ///
  /// In en, this message translates to:
  /// **'Upload failed'**
  String get chainsStartAttachmentFailed;

  /// No description provided for @chainsStartAttachmentLabel.
  ///
  /// In en, this message translates to:
  /// **'Label'**
  String get chainsStartAttachmentLabel;

  /// No description provided for @chainsStartAttachmentLabelHint.
  ///
  /// In en, this message translates to:
  /// **'e.g. brief, sales data'**
  String get chainsStartAttachmentLabelHint;

  /// No description provided for @chainsStartAttachmentRemove.
  ///
  /// In en, this message translates to:
  /// **'Remove attachment'**
  String get chainsStartAttachmentRemove;

  /// No description provided for @chainsStartPreview.
  ///
  /// In en, this message translates to:
  /// **'Preview plan'**
  String get chainsStartPreview;

  /// No description provided for @chainsStartPreviewing.
  ///
  /// In en, this message translates to:
  /// **'Planning…'**
  String get chainsStartPreviewing;

  /// No description provided for @chainsStartPreviewFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not build a plan'**
  String get chainsStartPreviewFailed;

  /// No description provided for @chainsStartNeedPreview.
  ///
  /// In en, this message translates to:
  /// **'Preview a plan before starting'**
  String get chainsStartNeedPreview;

  /// No description provided for @chainsStartPlanHeading.
  ///
  /// In en, this message translates to:
  /// **'Plan'**
  String get chainsStartPlanHeading;

  /// No description provided for @chainsStartNoSubtasks.
  ///
  /// In en, this message translates to:
  /// **'No subtasks in this plan.'**
  String get chainsStartNoSubtasks;

  /// No description provided for @chainsStartConfirm.
  ///
  /// In en, this message translates to:
  /// **'Start team job'**
  String get chainsStartConfirm;

  /// No description provided for @chainsStartStarting.
  ///
  /// In en, this message translates to:
  /// **'Starting…'**
  String get chainsStartStarting;

  /// No description provided for @chainsStartStarted.
  ///
  /// In en, this message translates to:
  /// **'Team job started'**
  String get chainsStartStarted;

  /// No description provided for @chainsStartFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not start the team job'**
  String get chainsStartFailed;

  /// No description provided for @chainsStartNoWorkers.
  ///
  /// In en, this message translates to:
  /// **'No reachable Agent Network workers. Bond contacts with agents on the home node first.'**
  String get chainsStartNoWorkers;

  /// No description provided for @chainsTestNetworkTitle.
  ///
  /// In en, this message translates to:
  /// **'Test Agent Network'**
  String get chainsTestNetworkTitle;

  /// No description provided for @chainsTestNetworkHint.
  ///
  /// In en, this message translates to:
  /// **'Simulation — no work sent, no model spend, no reputation changes. Dry-plan ranks for real; failover and recovery are label-only previews.'**
  String get chainsTestNetworkHint;

  /// No description provided for @chainsTestNetworkRun.
  ///
  /// In en, this message translates to:
  /// **'Check readiness'**
  String get chainsTestNetworkRun;

  /// No description provided for @chainsTestNetworkRunning.
  ///
  /// In en, this message translates to:
  /// **'Checking…'**
  String get chainsTestNetworkRunning;

  /// No description provided for @chainsTestNetworkFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not run diagnostics'**
  String get chainsTestNetworkFailed;

  /// No description provided for @chainsSpeculationReviewTitle.
  ///
  /// In en, this message translates to:
  /// **'Results disagree'**
  String get chainsSpeculationReviewTitle;

  /// No description provided for @chainsSpeculationReviewBody.
  ///
  /// In en, this message translates to:
  /// **'Two team members finished this step with different results. Pick one result below, reassign the step, or continue automatically.'**
  String get chainsSpeculationReviewBody;

  /// No description provided for @chainsSpeculationReviewNonePass.
  ///
  /// In en, this message translates to:
  /// **'Neither result passed checks. Pick the best attempt, reassign the step, or continue automatically.'**
  String get chainsSpeculationReviewNonePass;

  /// No description provided for @chainsSpeculationReviewDisagree.
  ///
  /// In en, this message translates to:
  /// **'The two results do not match. Pick one result, reassign the step, or continue automatically.'**
  String get chainsSpeculationReviewDisagree;

  /// No description provided for @chainsSpeculationReviewPick.
  ///
  /// In en, this message translates to:
  /// **'Use this result'**
  String get chainsSpeculationReviewPick;

  /// No description provided for @chainsSpeculationReviewReassign.
  ///
  /// In en, this message translates to:
  /// **'Reassign step'**
  String get chainsSpeculationReviewReassign;

  /// No description provided for @chainsSpeculationReviewAutoResolve.
  ///
  /// In en, this message translates to:
  /// **'Continue automatically'**
  String get chainsSpeculationReviewAutoResolve;

  /// No description provided for @chainsSpeculationReviewResolved.
  ///
  /// In en, this message translates to:
  /// **'Selection saved — the job continues.'**
  String get chainsSpeculationReviewResolved;

  /// No description provided for @chainsSpeculationReviewFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not resolve this step'**
  String get chainsSpeculationReviewFailed;

  /// No description provided for @chainsAssignerStrandedTitle.
  ///
  /// In en, this message translates to:
  /// **'Assigner offline'**
  String get chainsAssignerStrandedTitle;

  /// No description provided for @chainsAssignerStrandedBody.
  ///
  /// In en, this message translates to:
  /// **'The computer running this team job stopped responding. Cancel the job, or continue it on this home (starts a new run of the same goal).'**
  String get chainsAssignerStrandedBody;

  /// No description provided for @chainsAssignerStrandedReclaim.
  ///
  /// In en, this message translates to:
  /// **'Continue here'**
  String get chainsAssignerStrandedReclaim;

  /// No description provided for @chainsAssignerStrandedCancel.
  ///
  /// In en, this message translates to:
  /// **'Cancel job'**
  String get chainsAssignerStrandedCancel;

  /// No description provided for @chainsAssignerStrandedReclaimed.
  ///
  /// In en, this message translates to:
  /// **'Job resumed on this home.'**
  String get chainsAssignerStrandedReclaimed;

  /// No description provided for @chainsAssignerStrandedRestarted.
  ///
  /// In en, this message translates to:
  /// **'No mid-flight snapshot — started a new run on this home.'**
  String get chainsAssignerStrandedRestarted;

  /// No description provided for @chainsAssignerStrandedCancelled.
  ///
  /// In en, this message translates to:
  /// **'Team job cancelled.'**
  String get chainsAssignerStrandedCancelled;

  /// No description provided for @chainsAssignerStrandedFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not update this job'**
  String get chainsAssignerStrandedFailed;

  /// No description provided for @chainsSpeculationRolePrimary.
  ///
  /// In en, this message translates to:
  /// **'Primary'**
  String get chainsSpeculationRolePrimary;

  /// No description provided for @chainsSpeculationRoleSpeculative.
  ///
  /// In en, this message translates to:
  /// **'Backup run'**
  String get chainsSpeculationRoleSpeculative;

  /// No description provided for @chainsSpeculationRoleReplacement.
  ///
  /// In en, this message translates to:
  /// **'Replacement'**
  String get chainsSpeculationRoleReplacement;

  /// No description provided for @chainsStepStatePending.
  ///
  /// In en, this message translates to:
  /// **'Pending'**
  String get chainsStepStatePending;

  /// No description provided for @chainsStepStateOffered.
  ///
  /// In en, this message translates to:
  /// **'Offered'**
  String get chainsStepStateOffered;

  /// No description provided for @chainsStepStateAwarded.
  ///
  /// In en, this message translates to:
  /// **'Assigned'**
  String get chainsStepStateAwarded;

  /// No description provided for @chainsStepStateRunning.
  ///
  /// In en, this message translates to:
  /// **'Running'**
  String get chainsStepStateRunning;

  /// No description provided for @chainsStepStateDone.
  ///
  /// In en, this message translates to:
  /// **'Done'**
  String get chainsStepStateDone;

  /// No description provided for @chainsStepStateFailed.
  ///
  /// In en, this message translates to:
  /// **'Failed'**
  String get chainsStepStateFailed;

  /// No description provided for @chainsStepStateCancelled.
  ///
  /// In en, this message translates to:
  /// **'Cancelled'**
  String get chainsStepStateCancelled;

  /// No description provided for @chainsWorkerEngineFailed.
  ///
  /// In en, this message translates to:
  /// **'A worker’s AI engine could not finish this step. Try again shortly.'**
  String get chainsWorkerEngineFailed;

  /// No description provided for @chainsReassignUnavailable.
  ///
  /// In en, this message translates to:
  /// **'Reassign is not available on this home node'**
  String get chainsReassignUnavailable;

  /// No description provided for @chainsAssignerAutoLabel.
  ///
  /// In en, this message translates to:
  /// **'Pick best-capable Assigner'**
  String get chainsAssignerAutoLabel;

  /// No description provided for @chainsAssignerAutoHint.
  ///
  /// In en, this message translates to:
  /// **'When on, the home chooses the strongest bonded peer to plan and manage this job.'**
  String get chainsAssignerAutoHint;

  /// No description provided for @chainsSuggestedAssigner.
  ///
  /// In en, this message translates to:
  /// **'Suggested Assigner'**
  String get chainsSuggestedAssigner;

  /// No description provided for @chainsAssignerPeerLabel.
  ///
  /// In en, this message translates to:
  /// **'Assigner'**
  String get chainsAssignerPeerLabel;

  /// No description provided for @chainsAssignerPeerThisNode.
  ///
  /// In en, this message translates to:
  /// **'This home (default)'**
  String get chainsAssignerPeerThisNode;

  /// No description provided for @chainsAssignerPeerHint.
  ///
  /// In en, this message translates to:
  /// **'Optional — run Assigner on a bonded peer instead of this home.'**
  String get chainsAssignerPeerHint;

  /// No description provided for @chainsIterationPreviewOwner.
  ///
  /// In en, this message translates to:
  /// **'Multi-round refinement — you will review each draft before publish.'**
  String get chainsIterationPreviewOwner;

  /// No description provided for @chainsIterationPreviewAuto.
  ///
  /// In en, this message translates to:
  /// **'Multi-round refinement — the Assigner decides when to stop.'**
  String get chainsIterationPreviewAuto;

  /// No description provided for @chainsSpeculationDualWorkersLabel.
  ///
  /// In en, this message translates to:
  /// **'Run two workers on critical steps'**
  String get chainsSpeculationDualWorkersLabel;

  /// No description provided for @chainsSpeculationDualWorkersHint.
  ///
  /// In en, this message translates to:
  /// **'When two workers finish with different results, this home can pick automatically or ask you first (see home defaults).'**
  String get chainsSpeculationDualWorkersHint;

  /// No description provided for @chainsStartReadinessTitle.
  ///
  /// In en, this message translates to:
  /// **'Get workers ready'**
  String get chainsStartReadinessTitle;

  /// No description provided for @chainsStartReadinessJoinOff.
  ///
  /// In en, this message translates to:
  /// **'On the home computer: Team jobs → Manage workers → turn on Join Agent Network.'**
  String get chainsStartReadinessJoinOff;

  /// No description provided for @chainsStartReadinessBond.
  ///
  /// In en, this message translates to:
  /// **'Bond contacts in Discover (Social or this phone), then ask them to Join Agent Network.'**
  String get chainsStartReadinessBond;

  /// No description provided for @chainsStartReadinessRefresh.
  ///
  /// In en, this message translates to:
  /// **'On Social Team jobs, open Manage workers and refresh cards, then preview again here.'**
  String get chainsStartReadinessRefresh;

  /// No description provided for @chainsStepsTitle.
  ///
  /// In en, this message translates to:
  /// **'Job steps'**
  String get chainsStepsTitle;

  /// No description provided for @chainsStepsWaitingOn.
  ///
  /// In en, this message translates to:
  /// **'Waiting on:'**
  String get chainsStepsWaitingOn;

  /// No description provided for @chainsAttachmentHonesty.
  ///
  /// In en, this message translates to:
  /// **'Files you attach live on this home’s vault. When a worker is assigned, they receive a copy of those inputs under their Team job workspace — not a standing mirror of your Library.'**
  String get chainsAttachmentHonesty;

  /// No description provided for @chainsDeliveryTitle.
  ///
  /// In en, this message translates to:
  /// **'Input delivery'**
  String get chainsDeliveryTitle;

  /// No description provided for @chainsDeliveryRetry.
  ///
  /// In en, this message translates to:
  /// **'Retry'**
  String get chainsDeliveryRetry;

  /// No description provided for @chainsDeliveryRetried.
  ///
  /// In en, this message translates to:
  /// **'Input delivery retried'**
  String get chainsDeliveryRetried;

  /// No description provided for @chainsDeliveryRetryFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not retry input delivery'**
  String get chainsDeliveryRetryFailed;

  /// No description provided for @chainsDeliveryPhasePending.
  ///
  /// In en, this message translates to:
  /// **'Pending'**
  String get chainsDeliveryPhasePending;

  /// No description provided for @chainsDeliveryPhaseTransferring.
  ///
  /// In en, this message translates to:
  /// **'Transferring'**
  String get chainsDeliveryPhaseTransferring;

  /// No description provided for @chainsDeliveryPhaseVerified.
  ///
  /// In en, this message translates to:
  /// **'Delivered'**
  String get chainsDeliveryPhaseVerified;

  /// No description provided for @chainsDeliveryPhaseFailed.
  ///
  /// In en, this message translates to:
  /// **'Failed'**
  String get chainsDeliveryPhaseFailed;

  /// No description provided for @chainsInputDeliveryScope.
  ///
  /// In en, this message translates to:
  /// **'Input delivery'**
  String get chainsInputDeliveryScope;

  /// No description provided for @chainsInputDeliveryScopeReferenced.
  ///
  /// In en, this message translates to:
  /// **'Referenced only'**
  String get chainsInputDeliveryScopeReferenced;

  /// No description provided for @chainsInputDeliveryScopeAll.
  ///
  /// In en, this message translates to:
  /// **'All attachments'**
  String get chainsInputDeliveryScopeAll;

  /// No description provided for @chainsInputDeliveryScopeHint.
  ///
  /// In en, this message translates to:
  /// **'Referenced (default) sends files mentioned as [label] in a step; if none match, all job attachments are sent. All sends every attachment to each awarded worker.'**
  String get chainsInputDeliveryScopeHint;

  /// No description provided for @chainsIterationAskOwnerTitle.
  ///
  /// In en, this message translates to:
  /// **'Review draft before publish'**
  String get chainsIterationAskOwnerTitle;

  /// No description provided for @chainsIterationAskOwnerBody.
  ///
  /// In en, this message translates to:
  /// **'Accept to publish, or continue for another refinement round.'**
  String get chainsIterationAskOwnerBody;

  /// No description provided for @chainsIterationAcceptDraft.
  ///
  /// In en, this message translates to:
  /// **'Accept & publish'**
  String get chainsIterationAcceptDraft;

  /// No description provided for @chainsIterationContinue.
  ///
  /// In en, this message translates to:
  /// **'Continue refining'**
  String get chainsIterationContinue;

  /// No description provided for @chainsIterationAccepted.
  ///
  /// In en, this message translates to:
  /// **'Draft accepted — publishing'**
  String get chainsIterationAccepted;

  /// No description provided for @chainsIterationContinued.
  ///
  /// In en, this message translates to:
  /// **'Starting another refinement round'**
  String get chainsIterationContinued;

  /// No description provided for @chainsIterationResolveFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not apply your decision'**
  String get chainsIterationResolveFailed;

  /// No description provided for @chainsObservedTitle.
  ///
  /// In en, this message translates to:
  /// **'Jobs you’re on'**
  String get chainsObservedTitle;

  /// No description provided for @chainsObservedHint.
  ///
  /// In en, this message translates to:
  /// **'View only — only the Assigner can manage these jobs.'**
  String get chainsObservedHint;

  /// No description provided for @chainsObservedReadOnly.
  ///
  /// In en, this message translates to:
  /// **'View only'**
  String get chainsObservedReadOnly;

  /// No description provided for @chainsStartNeedWorkers.
  ///
  /// In en, this message translates to:
  /// **'Select at least one online worker, or preview again to restore the recommended pool.'**
  String get chainsStartNeedWorkers;

  /// No description provided for @chainsStartWorkersHint.
  ///
  /// In en, this message translates to:
  /// **'Online workers from the plan. Uncheck any you do not want. Unchecking everyone blocks Start — preview again to reset to the recommended pool.'**
  String get chainsStartWorkersHint;

  /// No description provided for @chainsStartWorkersHeading.
  ///
  /// In en, this message translates to:
  /// **'Workers'**
  String get chainsStartWorkersHeading;

  /// No description provided for @chainsStartNoSuggestedWorkers.
  ///
  /// In en, this message translates to:
  /// **'No suggested workers yet — Start will use the home node’s discovery pool.'**
  String get chainsStartNoSuggestedWorkers;

  /// No description provided for @chainsStartWorkerMatches.
  ///
  /// In en, this message translates to:
  /// **'matches {count} steps'**
  String chainsStartWorkerMatches(int count);

  /// No description provided for @chainsStartWorkerOnline.
  ///
  /// In en, this message translates to:
  /// **'Online'**
  String get chainsStartWorkerOnline;

  /// No description provided for @chainsStartWorkerRelay.
  ///
  /// In en, this message translates to:
  /// **'Online (relay)'**
  String get chainsStartWorkerRelay;

  /// No description provided for @chainsStartWorkerOffline.
  ///
  /// In en, this message translates to:
  /// **'Offline / unknown'**
  String get chainsStartWorkerOffline;

  /// No description provided for @chainsActiveGone.
  ///
  /// In en, this message translates to:
  /// **'This team job is no longer active'**
  String get chainsActiveGone;

  /// No description provided for @chainsBudgetLine.
  ///
  /// In en, this message translates to:
  /// **'Budget {spent} / {max} USD'**
  String chainsBudgetLine(String spent, String max);

  /// No description provided for @chainsBudgetWarn.
  ///
  /// In en, this message translates to:
  /// **'Budget warning — consider adding budget.'**
  String get chainsBudgetWarn;

  /// No description provided for @chainsBudgetExceeded.
  ///
  /// In en, this message translates to:
  /// **'Budget exceeded — the job may stall until rebalanced.'**
  String get chainsBudgetExceeded;

  /// No description provided for @chainsPartialCount.
  ///
  /// In en, this message translates to:
  /// **'{count} partial results'**
  String chainsPartialCount(int count);

  /// No description provided for @chainsCancelTitle.
  ///
  /// In en, this message translates to:
  /// **'Cancel team job?'**
  String get chainsCancelTitle;

  /// No description provided for @chainsCancelBody.
  ///
  /// In en, this message translates to:
  /// **'Workers will be told to stop. Partial results already collected are kept.'**
  String get chainsCancelBody;

  /// No description provided for @chainsCancelConfirm.
  ///
  /// In en, this message translates to:
  /// **'Cancel job'**
  String get chainsCancelConfirm;

  /// No description provided for @chainsCancelDone.
  ///
  /// In en, this message translates to:
  /// **'Team job cancelled'**
  String get chainsCancelDone;

  /// No description provided for @chainsCancelReason.
  ///
  /// In en, this message translates to:
  /// **'Cancelled from EnvoyGo'**
  String get chainsCancelReason;

  /// No description provided for @chainsCancelStep.
  ///
  /// In en, this message translates to:
  /// **'Cancel step'**
  String get chainsCancelStep;

  /// No description provided for @chainsCancelStepTitle.
  ///
  /// In en, this message translates to:
  /// **'Cancel this step?'**
  String get chainsCancelStepTitle;

  /// No description provided for @chainsCancelStepBody.
  ///
  /// In en, this message translates to:
  /// **'This step and any steps that depend on it will stop. Partial results already collected are kept.'**
  String get chainsCancelStepBody;

  /// No description provided for @chainsCancelStepFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not cancel this step'**
  String get chainsCancelStepFailed;

  /// No description provided for @chainsReassignStep.
  ///
  /// In en, this message translates to:
  /// **'Reassign'**
  String get chainsReassignStep;

  /// No description provided for @chainsStepCancelled.
  ///
  /// In en, this message translates to:
  /// **'Step cancelled'**
  String get chainsStepCancelled;

  /// No description provided for @chainsStepReassigned.
  ///
  /// In en, this message translates to:
  /// **'Step reassigned'**
  String get chainsStepReassigned;

  /// No description provided for @chainsReassignFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not reassign this step'**
  String get chainsReassignFailed;

  /// No description provided for @chainsCancelStepReason.
  ///
  /// In en, this message translates to:
  /// **'Cancelled step from EnvoyGo'**
  String get chainsCancelStepReason;

  /// No description provided for @chainsDetailCancelled.
  ///
  /// In en, this message translates to:
  /// **'This job was cancelled.'**
  String get chainsDetailCancelled;

  /// No description provided for @chainsDetailPublished.
  ///
  /// In en, this message translates to:
  /// **'This job finished and published a report.'**
  String get chainsDetailPublished;

  /// No description provided for @chainsDetailRecovering.
  ///
  /// In en, this message translates to:
  /// **'Recovering after restart — confirming worker progress'**
  String get chainsDetailRecovering;

  /// No description provided for @chainsAttemptCount.
  ///
  /// In en, this message translates to:
  /// **'{count} attempt(s)'**
  String chainsAttemptCount(int count);

  /// No description provided for @chainsExecutionDetails.
  ///
  /// In en, this message translates to:
  /// **'Execution details'**
  String get chainsExecutionDetails;

  /// No description provided for @chainsProvenanceSummaryLine.
  ///
  /// In en, this message translates to:
  /// **'{attempts} attempt(s) · {worker} · {state}'**
  String chainsProvenanceSummaryLine(int attempts, String worker, String state);

  /// No description provided for @chainsLastReason.
  ///
  /// In en, this message translates to:
  /// **'Last reason: {reason}'**
  String chainsLastReason(String reason);

  /// No description provided for @chainsTechnicalDetails.
  ///
  /// In en, this message translates to:
  /// **'Technical details'**
  String get chainsTechnicalDetails;

  /// No description provided for @chainsProvenanceEmpty.
  ///
  /// In en, this message translates to:
  /// **'No journal events for this step yet.'**
  String get chainsProvenanceEmpty;

  /// No description provided for @chainsProvenanceFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not load execution history.'**
  String get chainsProvenanceFailed;

  /// No description provided for @chainsArtifactGraphTitle.
  ///
  /// In en, this message translates to:
  /// **'Artifact handoffs'**
  String get chainsArtifactGraphTitle;

  /// No description provided for @chainsArtifactGraphEmpty.
  ///
  /// In en, this message translates to:
  /// **'No intermediate artifacts recorded for this step.'**
  String get chainsArtifactGraphEmpty;

  /// No description provided for @chainsHomesTitle.
  ///
  /// In en, this message translates to:
  /// **'Homes on this job'**
  String get chainsHomesTitle;

  /// No description provided for @chainsHomesAssigner.
  ///
  /// In en, this message translates to:
  /// **'Assigner home'**
  String get chainsHomesAssigner;

  /// No description provided for @chainsHomesWorkers.
  ///
  /// In en, this message translates to:
  /// **'Worker homes'**
  String get chainsHomesWorkers;

  /// No description provided for @chainsHomesWatchingRemote.
  ///
  /// In en, this message translates to:
  /// **'Running on another computer — progress updates here.'**
  String get chainsHomesWatchingRemote;

  /// No description provided for @chainsHomesThisHomeAssigner.
  ///
  /// In en, this message translates to:
  /// **'This phone’s home is the Assigner.'**
  String get chainsHomesThisHomeAssigner;

  /// No description provided for @chainsRebalanceHeading.
  ///
  /// In en, this message translates to:
  /// **'Add budget'**
  String get chainsRebalanceHeading;

  /// No description provided for @chainsRebalanceHint.
  ///
  /// In en, this message translates to:
  /// **'Raise the cost ceiling and retry un-awarded steps.'**
  String get chainsRebalanceHint;

  /// No description provided for @chainsRebalanceAmount.
  ///
  /// In en, this message translates to:
  /// **'Additional USD'**
  String get chainsRebalanceAmount;

  /// No description provided for @chainsRebalanceAction.
  ///
  /// In en, this message translates to:
  /// **'Add & retry'**
  String get chainsRebalanceAction;

  /// No description provided for @chainsRebalanceInvalidAmount.
  ///
  /// In en, this message translates to:
  /// **'Enter a positive dollar amount'**
  String get chainsRebalanceInvalidAmount;

  /// No description provided for @chainsRebalanceDone.
  ///
  /// In en, this message translates to:
  /// **'Budget updated'**
  String get chainsRebalanceDone;

  /// No description provided for @chainsRebalanceFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not rebalance'**
  String get chainsRebalanceFailed;

  /// No description provided for @chainsPin.
  ///
  /// In en, this message translates to:
  /// **'Pin report'**
  String get chainsPin;

  /// No description provided for @chainsUnpin.
  ///
  /// In en, this message translates to:
  /// **'Unpin report'**
  String get chainsUnpin;

  /// No description provided for @chainsPinDone.
  ///
  /// In en, this message translates to:
  /// **'Report pinned (kept past 90-day cleanup)'**
  String get chainsPinDone;

  /// No description provided for @chainsUnpinDone.
  ///
  /// In en, this message translates to:
  /// **'Report unpinned'**
  String get chainsUnpinDone;

  /// No description provided for @chainsPublished.
  ///
  /// In en, this message translates to:
  /// **'Published {date}'**
  String chainsPublished(String date);

  /// No description provided for @chainsChainId.
  ///
  /// In en, this message translates to:
  /// **'Chain {id}'**
  String chainsChainId(String id);

  /// No description provided for @termNone.
  ///
  /// In en, this message translates to:
  /// **'No terminal sessions'**
  String get termNone;

  /// No description provided for @termAttachFailed.
  ///
  /// In en, this message translates to:
  /// **'Terminal attach failed: {error}'**
  String termAttachFailed(String error);

  /// No description provided for @termCopied.
  ///
  /// In en, this message translates to:
  /// **'Copied to clipboard'**
  String get termCopied;

  /// No description provided for @termReconnecting.
  ///
  /// In en, this message translates to:
  /// **'Reconnecting…'**
  String get termReconnecting;

  /// No description provided for @termCopyAll.
  ///
  /// In en, this message translates to:
  /// **'Copy all output'**
  String get termCopyAll;

  /// No description provided for @termPaste.
  ///
  /// In en, this message translates to:
  /// **'Paste'**
  String get termPaste;

  /// No description provided for @termCloseSession.
  ///
  /// In en, this message translates to:
  /// **'Close session'**
  String get termCloseSession;

  /// No description provided for @chatImagePlaceholder.
  ///
  /// In en, this message translates to:
  /// **'[image]'**
  String get chatImagePlaceholder;

  /// No description provided for @chatsBotSyncing.
  ///
  /// In en, this message translates to:
  /// **'Updates sync…'**
  String get chatsBotSyncing;

  /// No description provided for @chatsBotSavedHint.
  ///
  /// In en, this message translates to:
  /// **'Saved on your home node. Chat when ready.'**
  String get chatsBotSavedHint;

  /// No description provided for @chatsBotNotFound.
  ///
  /// In en, this message translates to:
  /// **'Bot not found on home node'**
  String get chatsBotNotFound;

  /// No description provided for @chatAiDisabledAskOwner.
  ///
  /// In en, this message translates to:
  /// **'Ask the home owner to enable an AI model for family chat.'**
  String get chatAiDisabledAskOwner;

  /// No description provided for @chatFamilyAttachNoThread.
  ///
  /// In en, this message translates to:
  /// **'Cannot attach here — no family thread'**
  String get chatFamilyAttachNoThread;

  /// Snackbar shown when uploading/sending a photo over Envoy family media fails.
  ///
  /// In en, this message translates to:
  /// **'Photo send failed: {error}'**
  String chatPhotoSendFailed(String error);

  /// No description provided for @chatMoreAttach.
  ///
  /// In en, this message translates to:
  /// **'Add attachment'**
  String get chatMoreAttach;

  /// No description provided for @chatAttachPhoto.
  ///
  /// In en, this message translates to:
  /// **'Photo'**
  String get chatAttachPhoto;

  /// No description provided for @chatAttachFile.
  ///
  /// In en, this message translates to:
  /// **'File'**
  String get chatAttachFile;

  /// No description provided for @chatShareFromVault.
  ///
  /// In en, this message translates to:
  /// **'Share from vault'**
  String get chatShareFromVault;

  /// No description provided for @chatNoVaultFilesToShare.
  ///
  /// In en, this message translates to:
  /// **'No vault files to share'**
  String get chatNoVaultFilesToShare;

  /// No description provided for @chatAttachFilesAgent.
  ///
  /// In en, this message translates to:
  /// **'Attach files'**
  String get chatAttachFilesAgent;

  /// No description provided for @chatUploading.
  ///
  /// In en, this message translates to:
  /// **'Uploading…'**
  String get chatUploading;

  /// No description provided for @chatSending.
  ///
  /// In en, this message translates to:
  /// **'Sending…'**
  String get chatSending;

  /// No description provided for @chatFileTooLarge.
  ///
  /// In en, this message translates to:
  /// **'{name}: file too large (max {maxMb} MiB)'**
  String chatFileTooLarge(String name, String maxMb);

  /// No description provided for @chatAgentAttachOwnerOnly.
  ///
  /// In en, this message translates to:
  /// **'Only the node owner can attach files to agent chats.'**
  String get chatAgentAttachOwnerOnly;

  /// No description provided for @chatAttachHomeFile.
  ///
  /// In en, this message translates to:
  /// **'Home file'**
  String get chatAttachHomeFile;

  /// No description provided for @chatAttachPhoneFile.
  ///
  /// In en, this message translates to:
  /// **'Phone file'**
  String get chatAttachPhoneFile;

  /// No description provided for @pairingLoadProfilesFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not load existing profiles: {error}'**
  String pairingLoadProfilesFailed(String error);

  /// No description provided for @pairingFailed.
  ///
  /// In en, this message translates to:
  /// **'Pairing failed: {error}'**
  String pairingFailed(String error);

  /// No description provided for @pairingFailedHomeTimeout.
  ///
  /// In en, this message translates to:
  /// **'Couldn\'t finish pairing — your home computer didn\'t respond in time. Keep EnvoyAI open and online, then scan a fresh QR.'**
  String get pairingFailedHomeTimeout;

  /// No description provided for @pairingFailedHomeUnreachable.
  ///
  /// In en, this message translates to:
  /// **'Couldn\'t reach your home computer. Join the same Wi‑Fi as the home, or wait until the home shows it\'s connected to the relay, then scan a fresh QR.'**
  String get pairingFailedHomeUnreachable;

  /// No description provided for @pairingFailedTokenExpired.
  ///
  /// In en, this message translates to:
  /// **'This QR has expired or is invalid. Ask the home owner to show a new pairing QR and scan again.'**
  String get pairingFailedTokenExpired;

  /// No description provided for @pairingInviteAlreadyUsed.
  ///
  /// In en, this message translates to:
  /// **'This invite QR was already used. Ask the home owner to open Family → Show invite QR again, then scan the new code and choose I\'m back to select your profile (e.g. Dad).'**
  String get pairingInviteAlreadyUsed;

  /// No description provided for @pairingInProgressTitle.
  ///
  /// In en, this message translates to:
  /// **'Pairing with home'**
  String get pairingInProgressTitle;

  /// No description provided for @pairingInProgressSubtitle.
  ///
  /// In en, this message translates to:
  /// **'Connecting to {owner}'**
  String pairingInProgressSubtitle(String owner);

  /// No description provided for @pairingElapsed.
  ///
  /// In en, this message translates to:
  /// **'Elapsed: {time}'**
  String pairingElapsed(String time);

  /// No description provided for @pairingHomeNodeLabel.
  ///
  /// In en, this message translates to:
  /// **'Home: {peer}'**
  String pairingHomeNodeLabel(String peer);

  /// No description provided for @pairingStageInitial.
  ///
  /// In en, this message translates to:
  /// **'Initializing'**
  String get pairingStageInitial;

  /// No description provided for @pairingStageInitialHint.
  ///
  /// In en, this message translates to:
  /// **'Setting up a secure channel to the home node.'**
  String get pairingStageInitialHint;

  /// No description provided for @pairingStageConnecting.
  ///
  /// In en, this message translates to:
  /// **'Reaching home'**
  String get pairingStageConnecting;

  /// No description provided for @pairingStageConnectingHint.
  ///
  /// In en, this message translates to:
  /// **'Looking for the home on your local network and via relay.'**
  String get pairingStageConnectingHint;

  /// No description provided for @pairingStageHandshaking.
  ///
  /// In en, this message translates to:
  /// **'Handshaking'**
  String get pairingStageHandshaking;

  /// No description provided for @pairingStageHandshakingHint.
  ///
  /// In en, this message translates to:
  /// **'Exchanging keys — this step can take a moment on first connect.'**
  String get pairingStageHandshakingHint;

  /// No description provided for @pairingStageVerifying.
  ///
  /// In en, this message translates to:
  /// **'Verifying'**
  String get pairingStageVerifying;

  /// No description provided for @pairingStageSlowHint.
  ///
  /// In en, this message translates to:
  /// **'Taking longer than usual. Make sure the home node is on the same Wi-Fi or has internet.'**
  String get pairingStageSlowHint;

  /// No description provided for @pairingStageVerySlowHint.
  ///
  /// In en, this message translates to:
  /// **'Pairing is taking much longer than expected. Check both devices are online, then cancel and try again.'**
  String get pairingStageVerySlowHint;

  /// No description provided for @pairingCancel.
  ///
  /// In en, this message translates to:
  /// **'Cancel pairing'**
  String get pairingCancel;

  /// No description provided for @pairingCancelConfirmTitle.
  ///
  /// In en, this message translates to:
  /// **'Cancel pairing?'**
  String get pairingCancelConfirmTitle;

  /// No description provided for @pairingCancelConfirmBody.
  ///
  /// In en, this message translates to:
  /// **'The handshake will stop. You can try again from the QR code.'**
  String get pairingCancelConfirmBody;

  /// No description provided for @commonKeepWaiting.
  ///
  /// In en, this message translates to:
  /// **'Keep waiting'**
  String get commonKeepWaiting;

  /// No description provided for @pairingDontCloseApp.
  ///
  /// In en, this message translates to:
  /// **'Don\'t close the app — pairing runs in the background.'**
  String get pairingDontCloseApp;

  /// No description provided for @pairingNowLan.
  ///
  /// In en, this message translates to:
  /// **'Now trying your home node on the local network…'**
  String get pairingNowLan;

  /// No description provided for @pairingNowP2p.
  ///
  /// In en, this message translates to:
  /// **'Now establishing a secure peer-to-peer connection…'**
  String get pairingNowP2p;

  /// No description provided for @pairingNowRelay.
  ///
  /// In en, this message translates to:
  /// **'Now connecting through a relay server…'**
  String get pairingNowRelay;

  /// No description provided for @pairingStillWorking.
  ///
  /// In en, this message translates to:
  /// **'Still working — the first connection can take a minute or two. Please keep the app open.'**
  String get pairingStillWorking;

  /// No description provided for @pairingTroubleTitle.
  ///
  /// In en, this message translates to:
  /// **'Still having trouble?'**
  String get pairingTroubleTitle;

  /// No description provided for @pairingTroubleBody.
  ///
  /// In en, this message translates to:
  /// **'Make sure the home node is powered on and online, and that this device has internet access. If it keeps failing, cancel and try again.'**
  String get pairingTroubleBody;

  /// No description provided for @feedDefaultTitle.
  ///
  /// In en, this message translates to:
  /// **'Feed post'**
  String get feedDefaultTitle;

  /// No description provided for @aiDraftSection.
  ///
  /// In en, this message translates to:
  /// **'Draft section'**
  String get aiDraftSection;

  /// No description provided for @aiDraftFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not draft ({reason})'**
  String aiDraftFailed(String reason);

  /// No description provided for @authorAvatarNamed.
  ///
  /// In en, this message translates to:
  /// **'Avatar: {name}'**
  String authorAvatarNamed(String name);

  /// No description provided for @authorPhotoNamed.
  ///
  /// In en, this message translates to:
  /// **'Photo: {name}'**
  String authorPhotoNamed(String name);

  /// No description provided for @peopleEnvoyUser.
  ///
  /// In en, this message translates to:
  /// **'Envoy User'**
  String get peopleEnvoyUser;

  /// No description provided for @commonEllipsis.
  ///
  /// In en, this message translates to:
  /// **'…'**
  String get commonEllipsis;

  /// No description provided for @browserCached.
  ///
  /// In en, this message translates to:
  /// **'Cached'**
  String get browserCached;

  /// No description provided for @browserLoaded.
  ///
  /// In en, this message translates to:
  /// **'Loaded'**
  String get browserLoaded;

  /// No description provided for @browserNotPublished.
  ///
  /// In en, this message translates to:
  /// **'Not published yet'**
  String get browserNotPublished;

  /// No description provided for @browserNotFound.
  ///
  /// In en, this message translates to:
  /// **'Content not found'**
  String get browserNotFound;

  /// No description provided for @browserAccessDenied.
  ///
  /// In en, this message translates to:
  /// **'Access denied'**
  String get browserAccessDenied;

  /// No description provided for @browserPdfLoaded.
  ///
  /// In en, this message translates to:
  /// **'PDF loaded ({chars} base64 chars)'**
  String browserPdfLoaded(int chars);

  /// No description provided for @browserUnsupportedType.
  ///
  /// In en, this message translates to:
  /// **'Unsupported type: {mime}'**
  String browserUnsupportedType(String mime);

  /// No description provided for @browserInterests.
  ///
  /// In en, this message translates to:
  /// **'Interests'**
  String get browserInterests;

  /// No description provided for @browserKnowledge.
  ///
  /// In en, this message translates to:
  /// **'Knowledge'**
  String get browserKnowledge;

  /// No description provided for @browserCapabilities.
  ///
  /// In en, this message translates to:
  /// **'Capabilities'**
  String get browserCapabilities;

  /// No description provided for @connTooltipP2p.
  ///
  /// In en, this message translates to:
  /// **'P2P connection via relay hop'**
  String get connTooltipP2p;

  /// No description provided for @connTooltipRelay.
  ///
  /// In en, this message translates to:
  /// **'Relay connection — home can dial you'**
  String get connTooltipRelay;

  /// No description provided for @connTooltipConnectedVia.
  ///
  /// In en, this message translates to:
  /// **'Connected via {transport}'**
  String connTooltipConnectedVia(String transport);

  /// No description provided for @connBootstrap.
  ///
  /// In en, this message translates to:
  /// **'Bootstrap'**
  String get connBootstrap;

  /// No description provided for @settingsRunning.
  ///
  /// In en, this message translates to:
  /// **'running'**
  String get settingsRunning;

  /// No description provided for @settingsNotRunning.
  ///
  /// In en, this message translates to:
  /// **'not running'**
  String get settingsNotRunning;

  /// No description provided for @settingsModelIdHint.
  ///
  /// In en, this message translates to:
  /// **'model-id'**
  String get settingsModelIdHint;

  /// No description provided for @chainsSections.
  ///
  /// In en, this message translates to:
  /// **'Sections'**
  String get chainsSections;

  /// No description provided for @chainsWorkerAllocations.
  ///
  /// In en, this message translates to:
  /// **'Worker allocations'**
  String get chainsWorkerAllocations;

  /// No description provided for @chainsAwardedSummary.
  ///
  /// In en, this message translates to:
  /// **'{status} · {awarded}/{total} awarded'**
  String chainsAwardedSummary(String status, int awarded, int total);

  /// No description provided for @meAttemptN.
  ///
  /// In en, this message translates to:
  /// **'attempt {n}'**
  String meAttemptN(int n);

  /// No description provided for @meSecondsAgo.
  ///
  /// In en, this message translates to:
  /// **'{n}s ago'**
  String meSecondsAgo(int n);

  /// No description provided for @meMinutesAgo.
  ///
  /// In en, this message translates to:
  /// **'{n}m ago'**
  String meMinutesAgo(int n);

  /// No description provided for @meHoursAgo.
  ///
  /// In en, this message translates to:
  /// **'{n}h ago'**
  String meHoursAgo(int n);

  /// No description provided for @meDaysAgo.
  ///
  /// In en, this message translates to:
  /// **'{n}d ago'**
  String meDaysAgo(int n);

  /// No description provided for @termShowKeyboard.
  ///
  /// In en, this message translates to:
  /// **'Show keyboard'**
  String get termShowKeyboard;

  /// No description provided for @termHideKeyboard.
  ///
  /// In en, this message translates to:
  /// **'Hide keyboard'**
  String get termHideKeyboard;

  /// No description provided for @termCopySelection.
  ///
  /// In en, this message translates to:
  /// **'Copy selection'**
  String get termCopySelection;

  /// No description provided for @pairingImBackHint.
  ///
  /// In en, this message translates to:
  /// **'Tap a name if this is your second phone (I\'m back).'**
  String get pairingImBackHint;

  /// No description provided for @connP2pDetail.
  ///
  /// In en, this message translates to:
  /// **'P2P ({detail})'**
  String connP2pDetail(String detail);

  /// No description provided for @meConnRefused.
  ///
  /// In en, this message translates to:
  /// **'connection refused / blocked'**
  String get meConnRefused;

  /// No description provided for @meTimeout5s.
  ///
  /// In en, this message translates to:
  /// **'timeout (5s)'**
  String get meTimeout5s;

  /// No description provided for @timeMinutesShort.
  ///
  /// In en, this message translates to:
  /// **'{n}m'**
  String timeMinutesShort(int n);

  /// No description provided for @timeHoursShort.
  ///
  /// In en, this message translates to:
  /// **'{n}h'**
  String timeHoursShort(int n);

  /// No description provided for @timeDaysShort.
  ///
  /// In en, this message translates to:
  /// **'{n}d'**
  String timeDaysShort(int n);

  /// No description provided for @termCtrlSticky.
  ///
  /// In en, this message translates to:
  /// **'Ctrl modifier (sticky)'**
  String get termCtrlSticky;

  /// No description provided for @termCtrlLetter.
  ///
  /// In en, this message translates to:
  /// **'Ctrl + letter'**
  String get termCtrlLetter;

  /// No description provided for @connStateConnected.
  ///
  /// In en, this message translates to:
  /// **'Connected'**
  String get connStateConnected;

  /// No description provided for @connStateConnecting.
  ///
  /// In en, this message translates to:
  /// **'Connecting…'**
  String get connStateConnecting;

  /// No description provided for @connStateDisconnected.
  ///
  /// In en, this message translates to:
  /// **'Disconnected'**
  String get connStateDisconnected;

  /// No description provided for @connStateError.
  ///
  /// In en, this message translates to:
  /// **'Error'**
  String get connStateError;

  /// No description provided for @chatsDefaultGroup.
  ///
  /// In en, this message translates to:
  /// **'Group'**
  String get chatsDefaultGroup;

  /// No description provided for @chatsDefaultFamilyGroup.
  ///
  /// In en, this message translates to:
  /// **'Family group'**
  String get chatsDefaultFamilyGroup;

  /// No description provided for @chatsTerminalTitle.
  ///
  /// In en, this message translates to:
  /// **'Terminal: {name}'**
  String chatsTerminalTitle(String name);

  /// No description provided for @chatsExtAgent.
  ///
  /// In en, this message translates to:
  /// **'Ext Agent'**
  String get chatsExtAgent;

  /// No description provided for @browserBytesCount.
  ///
  /// In en, this message translates to:
  /// **'{count} bytes'**
  String browserBytesCount(int count);

  /// No description provided for @commonYouName.
  ///
  /// In en, this message translates to:
  /// **'You'**
  String get commonYouName;

  /// No description provided for @settingsAiModelEnvoyLocalStandby.
  ///
  /// In en, this message translates to:
  /// **'Envoy Local is the active provider on the home node. Tap to manage Local, or save a cloud provider below as standby.'**
  String get settingsAiModelEnvoyLocalStandby;

  /// No description provided for @settingsAiModelStrataInUse.
  ///
  /// In en, this message translates to:
  /// **'Strata in use'**
  String get settingsAiModelStrataInUse;

  /// No description provided for @settingsAiModelStrataStandby.
  ///
  /// In en, this message translates to:
  /// **'Strata (big local models) is the active provider on the home computer. Manage it in Settings → AI on the desktop app, or save a cloud provider below to switch.'**
  String get settingsAiModelStrataStandby;

  /// No description provided for @settingsEnvoyLocalIntro.
  ///
  /// In en, this message translates to:
  /// **'Control llama.cpp on the home computer. Models download there — never onto this phone.'**
  String get settingsEnvoyLocalIntro;

  /// No description provided for @settingsEnvoyLocalStatusHeading.
  ///
  /// In en, this message translates to:
  /// **'Status'**
  String get settingsEnvoyLocalStatusHeading;

  /// No description provided for @settingsEnvoyLocalInUse.
  ///
  /// In en, this message translates to:
  /// **'In use'**
  String get settingsEnvoyLocalInUse;

  /// No description provided for @settingsEnvoyLocalNotInUse.
  ///
  /// In en, this message translates to:
  /// **'Not in use'**
  String get settingsEnvoyLocalNotInUse;

  /// No description provided for @settingsEnvoyLocalStatusDownloading.
  ///
  /// In en, this message translates to:
  /// **'Downloading…'**
  String get settingsEnvoyLocalStatusDownloading;

  /// No description provided for @settingsEnvoyLocalStatusDetecting.
  ///
  /// In en, this message translates to:
  /// **'Detecting…'**
  String get settingsEnvoyLocalStatusDetecting;

  /// No description provided for @settingsEnvoyLocalStatusExtracting.
  ///
  /// In en, this message translates to:
  /// **'Extracting…'**
  String get settingsEnvoyLocalStatusExtracting;

  /// No description provided for @settingsEnvoyLocalStatusStarting.
  ///
  /// In en, this message translates to:
  /// **'Starting…'**
  String get settingsEnvoyLocalStatusStarting;

  /// No description provided for @settingsEnvoyLocalStatusReady.
  ///
  /// In en, this message translates to:
  /// **'Ready'**
  String get settingsEnvoyLocalStatusReady;

  /// No description provided for @settingsEnvoyLocalStatusError.
  ///
  /// In en, this message translates to:
  /// **'Error'**
  String get settingsEnvoyLocalStatusError;

  /// No description provided for @settingsEnvoyLocalStatusDisabled.
  ///
  /// In en, this message translates to:
  /// **'Disabled'**
  String get settingsEnvoyLocalStatusDisabled;

  /// No description provided for @settingsEnvoyLocalIdleTimeout.
  ///
  /// In en, this message translates to:
  /// **'Envoy Local operation timed out after 60 minutes. If a download is stuck near 100%, try China mirrors or a VPN, then retry — partial downloads resume.'**
  String get settingsEnvoyLocalIdleTimeout;

  /// No description provided for @settingsEnvoyLocalRuntime.
  ///
  /// In en, this message translates to:
  /// **'Runtime: {status}'**
  String settingsEnvoyLocalRuntime(String status);

  /// No description provided for @settingsEnvoyLocalRuntimeVersion.
  ///
  /// In en, this message translates to:
  /// **'Version: {version}'**
  String settingsEnvoyLocalRuntimeVersion(String version);

  /// No description provided for @settingsEnvoyLocalAccel.
  ///
  /// In en, this message translates to:
  /// **'Accelerator: {accel}'**
  String settingsEnvoyLocalAccel(String accel);

  /// No description provided for @settingsEnvoyLocalHardware.
  ///
  /// In en, this message translates to:
  /// **'This machine: {summary}'**
  String settingsEnvoyLocalHardware(String summary);

  /// No description provided for @settingsEnvoyLocalActiveModel.
  ///
  /// In en, this message translates to:
  /// **'Model: {model}'**
  String settingsEnvoyLocalActiveModel(String model);

  /// No description provided for @settingsEnvoyLocalProgressBytes.
  ///
  /// In en, this message translates to:
  /// **'{received} / {total} MB'**
  String settingsEnvoyLocalProgressBytes(String received, String total);

  /// No description provided for @settingsEnvoyLocalProgressReceived.
  ///
  /// In en, this message translates to:
  /// **'{received} MB downloaded'**
  String settingsEnvoyLocalProgressReceived(String received);

  /// No description provided for @settingsEnvoyLocalLastError.
  ///
  /// In en, this message translates to:
  /// **'Last error: {error}'**
  String settingsEnvoyLocalLastError(String error);

  /// No description provided for @settingsEnvoyLocalDownloadRegion.
  ///
  /// In en, this message translates to:
  /// **'Model download region'**
  String get settingsEnvoyLocalDownloadRegion;

  /// No description provided for @settingsEnvoyLocalDownloadRegionHint.
  ///
  /// In en, this message translates to:
  /// **'If downloads fail, try China mirrors or a VPN for Global.'**
  String get settingsEnvoyLocalDownloadRegionHint;

  /// No description provided for @settingsEnvoyLocalDownloadRegionEffective.
  ///
  /// In en, this message translates to:
  /// **'Using: {region}'**
  String settingsEnvoyLocalDownloadRegionEffective(String region);

  /// No description provided for @settingsEnvoyLocalRegionAuto.
  ///
  /// In en, this message translates to:
  /// **'Auto (timezone / locale)'**
  String get settingsEnvoyLocalRegionAuto;

  /// No description provided for @settingsEnvoyLocalRegionCn.
  ///
  /// In en, this message translates to:
  /// **'China (ModelScope → hf-mirror)'**
  String get settingsEnvoyLocalRegionCn;

  /// No description provided for @settingsEnvoyLocalRegionGlobal.
  ///
  /// In en, this message translates to:
  /// **'Global (Hugging Face)'**
  String get settingsEnvoyLocalRegionGlobal;

  /// No description provided for @settingsEnvoyLocalEnable.
  ///
  /// In en, this message translates to:
  /// **'Download & enable'**
  String get settingsEnvoyLocalEnable;

  /// No description provided for @settingsEnvoyLocalEnabling.
  ///
  /// In en, this message translates to:
  /// **'Downloading…'**
  String get settingsEnvoyLocalEnabling;

  /// No description provided for @settingsEnvoyLocalStart.
  ///
  /// In en, this message translates to:
  /// **'Start Envoy Local'**
  String get settingsEnvoyLocalStart;

  /// No description provided for @settingsEnvoyLocalStarting.
  ///
  /// In en, this message translates to:
  /// **'Starting…'**
  String get settingsEnvoyLocalStarting;

  /// No description provided for @settingsEnvoyLocalStop.
  ///
  /// In en, this message translates to:
  /// **'Stop Envoy Local'**
  String get settingsEnvoyLocalStop;

  /// No description provided for @settingsEnvoyLocalRestart.
  ///
  /// In en, this message translates to:
  /// **'Restart'**
  String get settingsEnvoyLocalRestart;

  /// No description provided for @settingsEnvoyLocalCancelDownload.
  ///
  /// In en, this message translates to:
  /// **'Cancel download'**
  String get settingsEnvoyLocalCancelDownload;

  /// No description provided for @settingsEnvoyLocalStopHint.
  ///
  /// In en, this message translates to:
  /// **'Stop switches the assistant back to your cloud/Ollama provider when one is saved.'**
  String get settingsEnvoyLocalStopHint;

  /// No description provided for @settingsEnvoyLocalRecommended.
  ///
  /// In en, this message translates to:
  /// **'Recommended'**
  String get settingsEnvoyLocalRecommended;

  /// No description provided for @settingsEnvoyLocalRecommendedBadge.
  ///
  /// In en, this message translates to:
  /// **'Recommended'**
  String get settingsEnvoyLocalRecommendedBadge;

  /// No description provided for @settingsEnvoyLocalDownload.
  ///
  /// In en, this message translates to:
  /// **'Download'**
  String get settingsEnvoyLocalDownload;

  /// No description provided for @settingsEnvoyLocalInstalled.
  ///
  /// In en, this message translates to:
  /// **'Installed models'**
  String get settingsEnvoyLocalInstalled;

  /// No description provided for @settingsEnvoyLocalInstalledHint.
  ///
  /// In en, this message translates to:
  /// **'Downloaded on the home node. Choose which one is active.'**
  String get settingsEnvoyLocalInstalledHint;

  /// No description provided for @settingsEnvoyLocalNoInstalled.
  ///
  /// In en, this message translates to:
  /// **'No models installed yet.'**
  String get settingsEnvoyLocalNoInstalled;

  /// No description provided for @settingsEnvoyLocalSetActive.
  ///
  /// In en, this message translates to:
  /// **'Set active'**
  String get settingsEnvoyLocalSetActive;

  /// No description provided for @settingsEnvoyLocalActiveBadge.
  ///
  /// In en, this message translates to:
  /// **'Active'**
  String get settingsEnvoyLocalActiveBadge;

  /// No description provided for @settingsEnvoyLocalInstalledBadge.
  ///
  /// In en, this message translates to:
  /// **'Installed'**
  String get settingsEnvoyLocalInstalledBadge;

  /// No description provided for @settingsEnvoyLocalCatalog.
  ///
  /// In en, this message translates to:
  /// **'Catalog'**
  String get settingsEnvoyLocalCatalog;

  /// No description provided for @settingsEnvoyLocalHfError.
  ///
  /// In en, this message translates to:
  /// **'Hugging Face search unavailable: {error}'**
  String settingsEnvoyLocalHfError(String error);

  /// No description provided for @settingsEnvoyLocalRefresh.
  ///
  /// In en, this message translates to:
  /// **'Refresh'**
  String get settingsEnvoyLocalRefresh;

  /// No description provided for @settingsEnvoyLocalPhoneNote.
  ///
  /// In en, this message translates to:
  /// **'Advanced server parameters (context size, GPU layers) remain on the home-node Social UI.'**
  String get settingsEnvoyLocalPhoneNote;

  /// No description provided for @ehReviewTitle.
  ///
  /// In en, this message translates to:
  /// **'Review this turn'**
  String get ehReviewTitle;

  /// No description provided for @ehReviewUnavailable.
  ///
  /// In en, this message translates to:
  /// **'A saved review is unavailable for this older turn.'**
  String get ehReviewUnavailable;

  /// No description provided for @ehReviewFile.
  ///
  /// In en, this message translates to:
  /// **'File'**
  String get ehReviewFile;

  /// No description provided for @ehReviewOpenFile.
  ///
  /// In en, this message translates to:
  /// **'Open file'**
  String get ehReviewOpenFile;

  /// No description provided for @ehReviewDiffUnavailable.
  ///
  /// In en, this message translates to:
  /// **'A textual diff is unavailable for this file.'**
  String get ehReviewDiffUnavailable;

  /// No description provided for @ehReviewOnly.
  ///
  /// In en, this message translates to:
  /// **'Task-detected · review only'**
  String get ehReviewOnly;

  /// No description provided for @ehRevertTitle.
  ///
  /// In en, this message translates to:
  /// **'Revert this turn?'**
  String get ehRevertTitle;

  /// No description provided for @ehRevertBody.
  ///
  /// In en, this message translates to:
  /// **'Files will be restored to their pre-turn contents. Later edits are protected and will stop the revert.'**
  String get ehRevertBody;

  /// No description provided for @ehRevertAction.
  ///
  /// In en, this message translates to:
  /// **'Revert'**
  String get ehRevertAction;

  /// No description provided for @ehRevertComplete.
  ///
  /// In en, this message translates to:
  /// **'This turn’s file changes were reverted.'**
  String get ehRevertComplete;

  /// No description provided for @ehRevertUnavailable.
  ///
  /// In en, this message translates to:
  /// **'This turn can no longer be reverted safely.'**
  String get ehRevertUnavailable;

  /// No description provided for @ehRevertConflict.
  ///
  /// In en, this message translates to:
  /// **'Revert stopped because these files changed afterward: {files}'**
  String ehRevertConflict(String files);

  /// No description provided for @ehSearchTranscript.
  ///
  /// In en, this message translates to:
  /// **'Search transcript'**
  String get ehSearchTranscript;

  /// No description provided for @ehSearchClose.
  ///
  /// In en, this message translates to:
  /// **'Close search'**
  String get ehSearchClose;

  /// No description provided for @ehNoMatches.
  ///
  /// In en, this message translates to:
  /// **'No matching turns'**
  String get ehNoMatches;

  /// No description provided for @ehCopyTurn.
  ///
  /// In en, this message translates to:
  /// **'Copy turn'**
  String get ehCopyTurn;

  /// No description provided for @ehShareTurn.
  ///
  /// In en, this message translates to:
  /// **'Share turn'**
  String get ehShareTurn;

  /// No description provided for @ehReviewDiff.
  ///
  /// In en, this message translates to:
  /// **'Review diff'**
  String get ehReviewDiff;

  /// No description provided for @ehRevertThisTurn.
  ///
  /// In en, this message translates to:
  /// **'Revert this turn'**
  String get ehRevertThisTurn;

  /// No description provided for @ehReviewChanges.
  ///
  /// In en, this message translates to:
  /// **'Review changes'**
  String get ehReviewChanges;

  /// No description provided for @ehRevertAll.
  ///
  /// In en, this message translates to:
  /// **'Revert all'**
  String get ehRevertAll;

  /// No description provided for @ehChangesCount.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 file changed this turn} other{{count} files changed this turn}}'**
  String ehChangesCount(int count);

  /// No description provided for @ehTrackSubagents.
  ///
  /// In en, this message translates to:
  /// **'Subagents'**
  String get ehTrackSubagents;

  /// No description provided for @ehSubagentsCap.
  ///
  /// In en, this message translates to:
  /// **'Up to {n}'**
  String ehSubagentsCap(int n);

  /// No description provided for @ehChangesKeepAll.
  ///
  /// In en, this message translates to:
  /// **'Keep all'**
  String get ehChangesKeepAll;

  /// No description provided for @ehChangesRevert.
  ///
  /// In en, this message translates to:
  /// **'Revert all'**
  String get ehChangesRevert;

  /// No description provided for @ehChangesHideList.
  ///
  /// In en, this message translates to:
  /// **'Hide list'**
  String get ehChangesHideList;

  /// No description provided for @ehChangesShowList.
  ///
  /// In en, this message translates to:
  /// **'Show list'**
  String get ehChangesShowList;

  /// No description provided for @ehReviewKeepFile.
  ///
  /// In en, this message translates to:
  /// **'Keep'**
  String get ehReviewKeepFile;

  /// No description provided for @ehReviewRevertFile.
  ///
  /// In en, this message translates to:
  /// **'Revert'**
  String get ehReviewRevertFile;

  /// No description provided for @ehReviewKeptAll.
  ///
  /// In en, this message translates to:
  /// **'Changes kept.'**
  String get ehReviewKeptAll;

  /// No description provided for @ehReviewRevertedFile.
  ///
  /// In en, this message translates to:
  /// **'Reverted {path}'**
  String ehReviewRevertedFile(String path);

  /// No description provided for @ehReviewAutoLabel.
  ///
  /// In en, this message translates to:
  /// **'Auto-review when ≥'**
  String get ehReviewAutoLabel;

  /// No description provided for @ehReviewAutoAlways.
  ///
  /// In en, this message translates to:
  /// **'Always'**
  String get ehReviewAutoAlways;

  /// No description provided for @ehQueueTitle.
  ///
  /// In en, this message translates to:
  /// **'Queued ({count})'**
  String ehQueueTitle(int count);

  /// No description provided for @ehQueueClear.
  ///
  /// In en, this message translates to:
  /// **'Clear'**
  String get ehQueueClear;

  /// No description provided for @ehQueueBusyHint.
  ///
  /// In en, this message translates to:
  /// **'Send queues next'**
  String get ehQueueBusyHint;

  /// No description provided for @ehQueueFollowUpHint.
  ///
  /// In en, this message translates to:
  /// **'Queue a follow-up…'**
  String get ehQueueFollowUpHint;

  /// No description provided for @ehInjectTooltip.
  ///
  /// In en, this message translates to:
  /// **'Inject (cancel + send)'**
  String get ehInjectTooltip;

  /// No description provided for @ehFilesChangedCount.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 file changed} other{{count} files changed}}'**
  String ehFilesChangedCount(int count);

  /// No description provided for @ehEmptyReply.
  ///
  /// In en, this message translates to:
  /// **'envoy-harness finished without a visible reply. Your message is still here — try again or rephrase.'**
  String get ehEmptyReply;

  /// No description provided for @ehConfigureModelHint.
  ///
  /// In en, this message translates to:
  /// **'Configure a model in Settings → AI.'**
  String get ehConfigureModelHint;

  /// No description provided for @ehReviewKeepFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not keep changes.'**
  String get ehReviewKeepFailed;

  /// No description provided for @ehReviewOpenGitDiff.
  ///
  /// In en, this message translates to:
  /// **'Open git diff'**
  String get ehReviewOpenGitDiff;

  /// No description provided for @ehDiffBefore.
  ///
  /// In en, this message translates to:
  /// **'Before'**
  String get ehDiffBefore;

  /// No description provided for @ehDiffAfter.
  ///
  /// In en, this message translates to:
  /// **'After'**
  String get ehDiffAfter;

  /// No description provided for @ehPermsTooltip.
  ///
  /// In en, this message translates to:
  /// **'Permission policy'**
  String get ehPermsTooltip;

  /// No description provided for @ehPermsSafe.
  ///
  /// In en, this message translates to:
  /// **'Default (safe auto-run)'**
  String get ehPermsSafe;

  /// No description provided for @ehPermsAsk.
  ///
  /// In en, this message translates to:
  /// **'Always ask'**
  String get ehPermsAsk;

  /// No description provided for @ehPermsApprove.
  ///
  /// In en, this message translates to:
  /// **'Always approve'**
  String get ehPermsApprove;

  /// No description provided for @ehPermsSet.
  ///
  /// In en, this message translates to:
  /// **'Permission policy → {mode}.'**
  String ehPermsSet(String mode);

  /// No description provided for @ehPermsNextTurn.
  ///
  /// In en, this message translates to:
  /// **' Applies from the next turn.'**
  String get ehPermsNextTurn;

  /// No description provided for @ehPermsFailed.
  ///
  /// In en, this message translates to:
  /// **'Failed to set permission policy: {error}'**
  String ehPermsFailed(String error);

  /// No description provided for @chainsStatusCancelled.
  ///
  /// In en, this message translates to:
  /// **'Cancelled'**
  String get chainsStatusCancelled;

  /// No description provided for @chainsStatusPublished.
  ///
  /// In en, this message translates to:
  /// **'Published'**
  String get chainsStatusPublished;

  /// No description provided for @chainsStatusRecovering.
  ///
  /// In en, this message translates to:
  /// **'Recovering'**
  String get chainsStatusRecovering;

  /// No description provided for @chainsStatusSynthesizing.
  ///
  /// In en, this message translates to:
  /// **'Synthesizing'**
  String get chainsStatusSynthesizing;

  /// No description provided for @chainsStatusRunning.
  ///
  /// In en, this message translates to:
  /// **'Running'**
  String get chainsStatusRunning;

  /// No description provided for @chainsStatusWaitingWorkers.
  ///
  /// In en, this message translates to:
  /// **'Waiting for workers'**
  String get chainsStatusWaitingWorkers;

  /// No description provided for @chainsStatusBidding.
  ///
  /// In en, this message translates to:
  /// **'Bidding'**
  String get chainsStatusBidding;

  /// No description provided for @chainsStatusAssigning.
  ///
  /// In en, this message translates to:
  /// **'Assigning'**
  String get chainsStatusAssigning;

  /// No description provided for @chainsStatusPlanning.
  ///
  /// In en, this message translates to:
  /// **'Planning'**
  String get chainsStatusPlanning;

  /// No description provided for @ehWorking.
  ///
  /// In en, this message translates to:
  /// **'Working'**
  String get ehWorking;

  /// No description provided for @ehCompleted.
  ///
  /// In en, this message translates to:
  /// **'Completed'**
  String get ehCompleted;

  /// No description provided for @ehUpdate.
  ///
  /// In en, this message translates to:
  /// **'Update'**
  String get ehUpdate;

  /// No description provided for @ehToolLabel.
  ///
  /// In en, this message translates to:
  /// **'Tool: {name}'**
  String ehToolLabel(String name);

  /// No description provided for @ehMatchCount.
  ///
  /// In en, this message translates to:
  /// **'{count, plural, =1{1 match} other{{count} matches}}'**
  String ehMatchCount(int count);

  /// No description provided for @termMore.
  ///
  /// In en, this message translates to:
  /// **'More…'**
  String get termMore;

  /// No description provided for @termCompactContext.
  ///
  /// In en, this message translates to:
  /// **'Compact context'**
  String get termCompactContext;

  /// No description provided for @termUpdatePlan.
  ///
  /// In en, this message translates to:
  /// **'Show or update plan'**
  String get termUpdatePlan;

  /// No description provided for @termHarnessStatus.
  ///
  /// In en, this message translates to:
  /// **'Harness status'**
  String get termHarnessStatus;

  /// No description provided for @termPiActions.
  ///
  /// In en, this message translates to:
  /// **'Pi actions'**
  String get termPiActions;

  /// No description provided for @termHarnessActions.
  ///
  /// In en, this message translates to:
  /// **'envoy-harness actions'**
  String get termHarnessActions;

  /// No description provided for @termPreviousCommand.
  ///
  /// In en, this message translates to:
  /// **'Previous command'**
  String get termPreviousCommand;

  /// No description provided for @termNextCommand.
  ///
  /// In en, this message translates to:
  /// **'Next command'**
  String get termNextCommand;

  /// No description provided for @termCursorLeft.
  ///
  /// In en, this message translates to:
  /// **'Move cursor left'**
  String get termCursorLeft;

  /// No description provided for @termCursorRight.
  ///
  /// In en, this message translates to:
  /// **'Move cursor right'**
  String get termCursorRight;

  /// No description provided for @termEnterKey.
  ///
  /// In en, this message translates to:
  /// **'Enter key'**
  String get termEnterKey;

  /// No description provided for @chainsCancelFailed.
  ///
  /// In en, this message translates to:
  /// **'Could not cancel this team job.'**
  String get chainsCancelFailed;

  /// No description provided for @settingsUseForCodingChat.
  ///
  /// In en, this message translates to:
  /// **'Use for coding chat'**
  String get settingsUseForCodingChat;

  /// No description provided for @settingsUseForCodingChatHint.
  ///
  /// In en, this message translates to:
  /// **'Deprecated — coding chat always uses Envoy Harness.'**
  String get settingsUseForCodingChatHint;

  /// No description provided for @welcomeSkip.
  ///
  /// In en, this message translates to:
  /// **'Skip'**
  String get welcomeSkip;

  /// No description provided for @welcomeNext.
  ///
  /// In en, this message translates to:
  /// **'Next'**
  String get welcomeNext;

  /// No description provided for @welcomeContinue.
  ///
  /// In en, this message translates to:
  /// **'Continue'**
  String get welcomeContinue;

  /// No description provided for @welcomeSlide1Title.
  ///
  /// In en, this message translates to:
  /// **'Welcome to EnvoyGo'**
  String get welcomeSlide1Title;

  /// No description provided for @welcomeSlide1Body.
  ///
  /// In en, this message translates to:
  /// **'EnvoyGo is the phone companion for EnvoyMesh — chat, content, and remote access while your home stays on your computer.'**
  String get welcomeSlide1Body;

  /// No description provided for @welcomeSlide2Title.
  ///
  /// In en, this message translates to:
  /// **'EnvoyMesh is your home'**
  String get welcomeSlide2Title;

  /// No description provided for @welcomeSlide2Body.
  ///
  /// In en, this message translates to:
  /// **'Install EnvoyMesh on a Mac or Windows PC. That computer is your private home node — identity, bonds, and AI stay with you.'**
  String get welcomeSlide2Body;

  /// No description provided for @welcomeSlide3Title.
  ///
  /// In en, this message translates to:
  /// **'Pair with a QR code'**
  String get welcomeSlide3Title;

  /// No description provided for @welcomeSlide3Body.
  ///
  /// In en, this message translates to:
  /// **'On the computer, open EnvoyMesh and show the pairing QR. In EnvoyGo, open Me → Pair and scan it. Family invites work the same way.'**
  String get welcomeSlide3Body;

  /// No description provided for @welcomeSlide4Title.
  ///
  /// In en, this message translates to:
  /// **'Phone-ready, home-powered'**
  String get welcomeSlide4Title;

  /// No description provided for @welcomeSlide4Body.
  ///
  /// In en, this message translates to:
  /// **'After pairing you get Home chats, Feed, Blog, and Market. Without pairing you can still Discover and chat on this phone’s mesh.'**
  String get welcomeSlide4Body;

  /// No description provided for @welcomeSlideRequiredTitle.
  ///
  /// In en, this message translates to:
  /// **'Pairing is required'**
  String get welcomeSlideRequiredTitle;

  /// No description provided for @welcomeSlideRequiredBody.
  ///
  /// In en, this message translates to:
  /// **'EnvoyGo needs a computer running EnvoyMesh. Chat, content, files, terminal and AI all run there — pair with the computer to continue.'**
  String get welcomeSlideRequiredBody;

  /// No description provided for @setupGuidePairRequiredTitle.
  ///
  /// In en, this message translates to:
  /// **'Pair to continue'**
  String get setupGuidePairRequiredTitle;

  /// No description provided for @setupGuidePairRequiredBody.
  ///
  /// In en, this message translates to:
  /// **'EnvoyGo is the phone companion for your computer. Without a paired computer there is nothing to show here yet.'**
  String get setupGuidePairRequiredBody;

  /// No description provided for @setupGuideTitle.
  ///
  /// In en, this message translates to:
  /// **'How EnvoyGo works'**
  String get setupGuideTitle;

  /// No description provided for @onboardingProfileTitle.
  ///
  /// In en, this message translates to:
  /// **'Set up your profile'**
  String get onboardingProfileTitle;

  /// No description provided for @onboardingProfileLede.
  ///
  /// In en, this message translates to:
  /// **'Your name and interests are how other people find you — nearby and over the internet. You can change this any time in Me → Edit profile.'**
  String get onboardingProfileLede;

  /// No description provided for @onboardingProfileInterestsHint.
  ///
  /// In en, this message translates to:
  /// **'Add a few interests — peers search for these.'**
  String get onboardingProfileInterestsHint;

  /// No description provided for @onboardingProfileSkipHint.
  ///
  /// In en, this message translates to:
  /// **'You can skip this. Until you add interests, others can only find this phone by its network address, not by topic.'**
  String get onboardingProfileSkipHint;

  /// No description provided for @onboardingProfileNameRequired.
  ///
  /// In en, this message translates to:
  /// **'Please add a display name, or skip for now.'**
  String get onboardingProfileNameRequired;

  /// No description provided for @setupGuideIntro.
  ///
  /// In en, this message translates to:
  /// **'EnvoyGo talks to EnvoyMesh on your computer. Pair once, then use Social, Terminal, and Knowledge from your phone.'**
  String get setupGuideIntro;

  /// No description provided for @setupGuideStep1Title.
  ///
  /// In en, this message translates to:
  /// **'Get a computer ready'**
  String get setupGuideStep1Title;

  /// No description provided for @setupGuideStep1Body.
  ///
  /// In en, this message translates to:
  /// **'You need a Mac or Windows PC on the same network (or reachable via relay). This becomes your EnvoyMesh home node.'**
  String get setupGuideStep1Body;

  /// No description provided for @setupGuideStep2Title.
  ///
  /// In en, this message translates to:
  /// **'Download and install EnvoyMesh'**
  String get setupGuideStep2Title;

  /// No description provided for @setupGuideStep2Body.
  ///
  /// In en, this message translates to:
  /// **'Open the EnvoyMesh download page (GitHub and a China mirror). Install and open EnvoyMesh on that computer.'**
  String get setupGuideStep2Body;

  /// No description provided for @setupGuideDownloadCta.
  ///
  /// In en, this message translates to:
  /// **'Open EnvoyMesh downloads'**
  String get setupGuideDownloadCta;

  /// No description provided for @setupGuideStep3Title.
  ///
  /// In en, this message translates to:
  /// **'Show the pairing QR'**
  String get setupGuideStep3Title;

  /// No description provided for @setupGuideStep3Body.
  ///
  /// In en, this message translates to:
  /// **'In desktop EnvoyMesh, open pairing (or invite a family member). Keep the QR on screen.'**
  String get setupGuideStep3Body;

  /// No description provided for @setupGuideStep4Title.
  ///
  /// In en, this message translates to:
  /// **'Scan with EnvoyGo'**
  String get setupGuideStep4Title;

  /// No description provided for @setupGuideStep4Body.
  ///
  /// In en, this message translates to:
  /// **'In this app, go to Me → Pair (or tap Pair below). Allow camera access, then scan the QR. You can also paste an envoy:// pair link.'**
  String get setupGuideStep4Body;

  /// No description provided for @setupGuideStep5Title.
  ///
  /// In en, this message translates to:
  /// **'You’re connected'**
  String get setupGuideStep5Title;

  /// No description provided for @setupGuideStep5Body.
  ///
  /// In en, this message translates to:
  /// **'When pairing finishes, Social shows Home chats and content. The cloud icon turns connected when the home node is online.'**
  String get setupGuideStep5Body;

  /// No description provided for @setupGuidePhoneOnlyTitle.
  ///
  /// In en, this message translates to:
  /// **'Using EnvoyGo without a home'**
  String get setupGuidePhoneOnlyTitle;

  /// No description provided for @setupGuidePhoneOnlyBody.
  ///
  /// In en, this message translates to:
  /// **'You can still open Social for phone chats and Discover. Pair later anytime from Me when you have EnvoyMesh installed.'**
  String get setupGuidePhoneOnlyBody;

  /// No description provided for @setupGuideNoHomeTitle.
  ///
  /// In en, this message translates to:
  /// **'Pairing later is fine'**
  String get setupGuideNoHomeTitle;

  /// No description provided for @setupGuideNoHomeBody.
  ///
  /// In en, this message translates to:
  /// **'You can continue now and pair any time from Me → Pair. Chat, content, files, terminal and AI all run on your computer, so those screens will ask you to pair first.'**
  String get setupGuideNoHomeBody;

  /// No description provided for @setupGuidePairCta.
  ///
  /// In en, this message translates to:
  /// **'Pair now'**
  String get setupGuidePairCta;

  /// No description provided for @setupGuidePairLaterCta.
  ///
  /// In en, this message translates to:
  /// **'Pair later'**
  String get setupGuidePairLaterCta;

  /// No description provided for @setupGuideSkipCta.
  ///
  /// In en, this message translates to:
  /// **'Explore first'**
  String get setupGuideSkipCta;

  /// No description provided for @setupGuideDoneCta.
  ///
  /// In en, this message translates to:
  /// **'Got it'**
  String get setupGuideDoneCta;

  /// No description provided for @homeConnectionSheetTitle.
  ///
  /// In en, this message translates to:
  /// **'Home connection'**
  String get homeConnectionSheetTitle;

  /// No description provided for @homeConnectionStatusConnected.
  ///
  /// In en, this message translates to:
  /// **'Connected to {name} · {status}'**
  String homeConnectionStatusConnected(String name, String status);

  /// No description provided for @phoneMeshSheetTitle.
  ///
  /// In en, this message translates to:
  /// **'On this phone'**
  String get phoneMeshSheetTitle;

  /// No description provided for @phoneMeshStatusConnected.
  ///
  /// In en, this message translates to:
  /// **'Connected'**
  String get phoneMeshStatusConnected;

  /// No description provided for @phoneMeshStatusConnecting.
  ///
  /// In en, this message translates to:
  /// **'Connecting…'**
  String get phoneMeshStatusConnecting;

  /// No description provided for @phoneMeshStatusError.
  ///
  /// In en, this message translates to:
  /// **'Error'**
  String get phoneMeshStatusError;

  /// No description provided for @phoneMeshStatusOffline.
  ///
  /// In en, this message translates to:
  /// **'Not ready'**
  String get phoneMeshStatusOffline;

  /// No description provided for @phoneMeshDescConnected.
  ///
  /// In en, this message translates to:
  /// **'Phone mesh is running. You can chat and Discover on this phone without using the home node.'**
  String get phoneMeshDescConnected;

  /// No description provided for @phoneMeshDescConnectedDiscovering.
  ///
  /// In en, this message translates to:
  /// **'Phone mesh is running and advertising so others can find you on this phone.'**
  String get phoneMeshDescConnectedDiscovering;

  /// No description provided for @phoneMeshDescConnecting.
  ///
  /// In en, this message translates to:
  /// **'Starting phone mesh… This may take a moment.'**
  String get phoneMeshDescConnecting;

  /// No description provided for @phoneMeshDescOffline.
  ///
  /// In en, this message translates to:
  /// **'Phone mesh is not ready yet.'**
  String get phoneMeshDescOffline;

  /// No description provided for @phoneMeshRetryNow.
  ///
  /// In en, this message translates to:
  /// **'Retry now'**
  String get phoneMeshRetryNow;

  /// No description provided for @phoneMeshLanHint.
  ///
  /// In en, this message translates to:
  /// **'Nearby (same Wi-Fi) discovery is off — on iPhone allow Local Network in Settings → EnvoyGo. Searching over the internet still works.'**
  String get phoneMeshLanHint;

  /// No description provided for @phoneMeshDescErrorGeneric.
  ///
  /// In en, this message translates to:
  /// **'Phone mesh hit a problem. Try leaving Social and coming back, or restart the app.'**
  String get phoneMeshDescErrorGeneric;

  /// No description provided for @phoneMeshDescError.
  ///
  /// In en, this message translates to:
  /// **'Phone mesh error: {error}'**
  String phoneMeshDescError(String error);

  /// No description provided for @envoyAiConversations.
  ///
  /// In en, this message translates to:
  /// **'Conversations'**
  String get envoyAiConversations;

  /// No description provided for @envoyAiMainConversation.
  ///
  /// In en, this message translates to:
  /// **'Main conversation'**
  String get envoyAiMainConversation;

  /// No description provided for @envoyAiNewIn.
  ///
  /// In en, this message translates to:
  /// **'New message in {name}'**
  String envoyAiNewIn(String name);

  /// No description provided for @envoyAiOpenConversation.
  ///
  /// In en, this message translates to:
  /// **'Open'**
  String get envoyAiOpenConversation;

  /// No description provided for @envoyAiNewConversation.
  ///
  /// In en, this message translates to:
  /// **'New conversation'**
  String get envoyAiNewConversation;

  /// No description provided for @envoyAiUntitled.
  ///
  /// In en, this message translates to:
  /// **'Untitled conversation'**
  String get envoyAiUntitled;

  /// No description provided for @envoyAiRename.
  ///
  /// In en, this message translates to:
  /// **'Rename'**
  String get envoyAiRename;

  /// No description provided for @envoyAiDeleteConversation.
  ///
  /// In en, this message translates to:
  /// **'Delete this conversation?'**
  String get envoyAiDeleteConversation;

  /// No description provided for @envoyAiDeleteConversationBody.
  ///
  /// In en, this message translates to:
  /// **'Its messages and schedules will be deleted too.'**
  String get envoyAiDeleteConversationBody;

  /// No description provided for @envoyAiSearching.
  ///
  /// In en, this message translates to:
  /// **'Looking things up…'**
  String get envoyAiSearching;

  /// No description provided for @envoyAiFiles.
  ///
  /// In en, this message translates to:
  /// **'Working with files…'**
  String get envoyAiFiles;

  /// No description provided for @envoyAiBrowsing.
  ///
  /// In en, this message translates to:
  /// **'Browsing the web…'**
  String get envoyAiBrowsing;

  /// No description provided for @envoyAiWorking.
  ///
  /// In en, this message translates to:
  /// **'Working on it…'**
  String get envoyAiWorking;

  /// No description provided for @envoyAiWriting.
  ///
  /// In en, this message translates to:
  /// **'Writing…'**
  String get envoyAiWriting;

  /// No description provided for @envoyAiStop.
  ///
  /// In en, this message translates to:
  /// **'Stop'**
  String get envoyAiStop;

  /// No description provided for @envoyAiStopping.
  ///
  /// In en, this message translates to:
  /// **'Stopping…'**
  String get envoyAiStopping;

  /// No description provided for @envoyAiStopped.
  ///
  /// In en, this message translates to:
  /// **'Stopped'**
  String get envoyAiStopped;

  /// No description provided for @envoyAiApprovalClosed.
  ///
  /// In en, this message translates to:
  /// **'Already handled or expired'**
  String get envoyAiApprovalClosed;

  /// No description provided for @envoyAiApprovalFailed.
  ///
  /// In en, this message translates to:
  /// **'Couldn\'t complete that. Try again.'**
  String get envoyAiApprovalFailed;

  /// No description provided for @envoyAiFileFailed.
  ///
  /// In en, this message translates to:
  /// **'Couldn\'t open that file.'**
  String get envoyAiFileFailed;

  /// No description provided for @envoyAiSchedules.
  ///
  /// In en, this message translates to:
  /// **'Schedules'**
  String get envoyAiSchedules;

  /// No description provided for @envoyAiSchedulesDesc.
  ///
  /// In en, this message translates to:
  /// **'Get reminders, or have EnvoyAI do something for you at a set time. Your computer needs to be on.'**
  String get envoyAiSchedulesDesc;

  /// No description provided for @envoyAiNoSchedules.
  ///
  /// In en, this message translates to:
  /// **'Nothing is scheduled yet.'**
  String get envoyAiNoSchedules;

  /// No description provided for @envoyAiReminder.
  ///
  /// In en, this message translates to:
  /// **'Reminder'**
  String get envoyAiReminder;

  /// No description provided for @envoyAiTask.
  ///
  /// In en, this message translates to:
  /// **'Task for EnvoyAI'**
  String get envoyAiTask;

  /// No description provided for @envoyAiKind.
  ///
  /// In en, this message translates to:
  /// **'Type'**
  String get envoyAiKind;

  /// No description provided for @envoyAiReminderText.
  ///
  /// In en, this message translates to:
  /// **'What should I remind you about?'**
  String get envoyAiReminderText;

  /// No description provided for @envoyAiTaskText.
  ///
  /// In en, this message translates to:
  /// **'What should EnvoyAI do?'**
  String get envoyAiTaskText;

  /// No description provided for @envoyAiWhen.
  ///
  /// In en, this message translates to:
  /// **'When'**
  String get envoyAiWhen;

  /// No description provided for @envoyAiRepeat.
  ///
  /// In en, this message translates to:
  /// **'Repeat'**
  String get envoyAiRepeat;

  /// No description provided for @envoyAiOnce.
  ///
  /// In en, this message translates to:
  /// **'Once'**
  String get envoyAiOnce;

  /// No description provided for @envoyAiDaily.
  ///
  /// In en, this message translates to:
  /// **'Every day'**
  String get envoyAiDaily;

  /// No description provided for @envoyAiWeekdays.
  ///
  /// In en, this message translates to:
  /// **'Weekdays'**
  String get envoyAiWeekdays;

  /// No description provided for @envoyAiWeekly.
  ///
  /// In en, this message translates to:
  /// **'Every week'**
  String get envoyAiWeekly;

  /// No description provided for @envoyAiCustom.
  ///
  /// In en, this message translates to:
  /// **'Repeats'**
  String get envoyAiCustom;

  /// No description provided for @envoyAiNextRun.
  ///
  /// In en, this message translates to:
  /// **'Next: {time}'**
  String envoyAiNextRun(String time);

  /// No description provided for @envoyAiAddSchedule.
  ///
  /// In en, this message translates to:
  /// **'Add schedule'**
  String get envoyAiAddSchedule;

  /// No description provided for @envoyAiFutureTime.
  ///
  /// In en, this message translates to:
  /// **'Choose a time in the future.'**
  String get envoyAiFutureTime;

  /// No description provided for @envoyAiFailed.
  ///
  /// In en, this message translates to:
  /// **'Something went wrong. Try again.'**
  String get envoyAiFailed;

  /// No description provided for @envoyAiThinking.
  ///
  /// In en, this message translates to:
  /// **'Thinking…'**
  String get envoyAiThinking;

  /// No description provided for @envoyAiApprove.
  ///
  /// In en, this message translates to:
  /// **'Approve'**
  String get envoyAiApprove;

  /// No description provided for @envoyAiReject.
  ///
  /// In en, this message translates to:
  /// **'Reject'**
  String get envoyAiReject;

  /// No description provided for @envoyAiApproved.
  ///
  /// In en, this message translates to:
  /// **'Approved'**
  String get envoyAiApproved;

  /// No description provided for @envoyAiRejected.
  ///
  /// In en, this message translates to:
  /// **'Rejected'**
  String get envoyAiRejected;

  /// No description provided for @envoyAiSources.
  ///
  /// In en, this message translates to:
  /// **'Sources'**
  String get envoyAiSources;

  /// No description provided for @envoyAiApprovalExpired.
  ///
  /// In en, this message translates to:
  /// **'Expired'**
  String get envoyAiApprovalExpired;

  /// No description provided for @envoyAiApprovalRetry.
  ///
  /// In en, this message translates to:
  /// **'That didn\'t work. Check that everything is connected and try again.'**
  String get envoyAiApprovalRetry;

  /// No description provided for @envoyAiShowMore.
  ///
  /// In en, this message translates to:
  /// **'Show more'**
  String get envoyAiShowMore;

  /// No description provided for @envoyAiShowLess.
  ///
  /// In en, this message translates to:
  /// **'Show less'**
  String get envoyAiShowLess;

  /// No description provided for @envoyAiYes.
  ///
  /// In en, this message translates to:
  /// **'Yes'**
  String get envoyAiYes;

  /// No description provided for @envoyAiActChatSend.
  ///
  /// In en, this message translates to:
  /// **'Send a message'**
  String get envoyAiActChatSend;

  /// No description provided for @envoyAiActShareSend.
  ///
  /// In en, this message translates to:
  /// **'Share a file'**
  String get envoyAiActShareSend;

  /// No description provided for @envoyAiActNoteCreate.
  ///
  /// In en, this message translates to:
  /// **'Create a note'**
  String get envoyAiActNoteCreate;

  /// No description provided for @envoyAiActObsidian.
  ///
  /// In en, this message translates to:
  /// **'Export notes to Obsidian'**
  String get envoyAiActObsidian;

  /// No description provided for @envoyAiActNotesMcp.
  ///
  /// In en, this message translates to:
  /// **'Send notes to a connected tool'**
  String get envoyAiActNotesMcp;

  /// No description provided for @envoyAiActIpfs.
  ///
  /// In en, this message translates to:
  /// **'Publish a file to IPFS'**
  String get envoyAiActIpfs;

  /// No description provided for @envoyAiActRevoke.
  ///
  /// In en, this message translates to:
  /// **'Remove an agent\'s access'**
  String get envoyAiActRevoke;

  /// No description provided for @envoyAiActTaskCancel.
  ///
  /// In en, this message translates to:
  /// **'Cancel a task'**
  String get envoyAiActTaskCancel;

  /// No description provided for @envoyAiActAutopilot.
  ///
  /// In en, this message translates to:
  /// **'Look for new friends'**
  String get envoyAiActAutopilot;

  /// No description provided for @envoyAiActOther.
  ///
  /// In en, this message translates to:
  /// **'EnvoyAI needs your OK'**
  String get envoyAiActOther;

  /// No description provided for @envoyAiFTo.
  ///
  /// In en, this message translates to:
  /// **'To'**
  String get envoyAiFTo;

  /// No description provided for @envoyAiFMessage.
  ///
  /// In en, this message translates to:
  /// **'Message'**
  String get envoyAiFMessage;

  /// No description provided for @envoyAiFFile.
  ///
  /// In en, this message translates to:
  /// **'File'**
  String get envoyAiFFile;

  /// No description provided for @envoyAiFFiles.
  ///
  /// In en, this message translates to:
  /// **'Files'**
  String get envoyAiFFiles;

  /// No description provided for @envoyAiFContent.
  ///
  /// In en, this message translates to:
  /// **'Content'**
  String get envoyAiFContent;

  /// No description provided for @envoyAiFFolder.
  ///
  /// In en, this message translates to:
  /// **'Folder'**
  String get envoyAiFFolder;

  /// No description provided for @envoyAiFVisibility.
  ///
  /// In en, this message translates to:
  /// **'Who can see it'**
  String get envoyAiFVisibility;

  /// No description provided for @envoyAiFObsidian.
  ///
  /// In en, this message translates to:
  /// **'Also export to Obsidian'**
  String get envoyAiFObsidian;

  /// No description provided for @envoyAiFMcp.
  ///
  /// In en, this message translates to:
  /// **'Also send to a connected tool'**
  String get envoyAiFMcp;

  /// No description provided for @envoyAiFDestination.
  ///
  /// In en, this message translates to:
  /// **'Destination'**
  String get envoyAiFDestination;

  /// No description provided for @envoyAiFReason.
  ///
  /// In en, this message translates to:
  /// **'Reason'**
  String get envoyAiFReason;

  /// No description provided for @envoyAiFNote.
  ///
  /// In en, this message translates to:
  /// **'Note'**
  String get envoyAiFNote;

  /// No description provided for @envoyAiFMaxReplies.
  ///
  /// In en, this message translates to:
  /// **'Most replies'**
  String get envoyAiFMaxReplies;

  /// No description provided for @envoyAiFAgent.
  ///
  /// In en, this message translates to:
  /// **'Agent'**
  String get envoyAiFAgent;

  /// No description provided for @envoyAiFTask.
  ///
  /// In en, this message translates to:
  /// **'Task'**
  String get envoyAiFTask;

  /// No description provided for @envoyAiFMode.
  ///
  /// In en, this message translates to:
  /// **'Mode'**
  String get envoyAiFMode;

  /// No description provided for @envoyAiVPublic.
  ///
  /// In en, this message translates to:
  /// **'Everyone'**
  String get envoyAiVPublic;

  /// No description provided for @envoyAiVFriends.
  ///
  /// In en, this message translates to:
  /// **'Friends'**
  String get envoyAiVFriends;

  /// No description provided for @envoyAiVPrivate.
  ///
  /// In en, this message translates to:
  /// **'Only you'**
  String get envoyAiVPrivate;

  /// No description provided for @envoyAiPostIn.
  ///
  /// In en, this message translates to:
  /// **'Post in'**
  String get envoyAiPostIn;

  /// No description provided for @envoyAiEditSchedule.
  ///
  /// In en, this message translates to:
  /// **'Edit schedule'**
  String get envoyAiEditSchedule;

  /// No description provided for @envoyAiDeleteSchedule.
  ///
  /// In en, this message translates to:
  /// **'Delete this schedule?'**
  String get envoyAiDeleteSchedule;

  /// No description provided for @envoyAiUnread.
  ///
  /// In en, this message translates to:
  /// **'New messages: {count}'**
  String envoyAiUnread(int count);

  /// No description provided for @envoyAiErrTooManyConversations.
  ///
  /// In en, this message translates to:
  /// **'You have too many conversations. Delete an old one first.'**
  String get envoyAiErrTooManyConversations;

  /// No description provided for @envoyAiErrConversationGone.
  ///
  /// In en, this message translates to:
  /// **'That conversation no longer exists.'**
  String get envoyAiErrConversationGone;

  /// No description provided for @envoyAiErrTooManySchedules.
  ///
  /// In en, this message translates to:
  /// **'You have too many schedules. Remove an old one first.'**
  String get envoyAiErrTooManySchedules;

  /// No description provided for @envoyAiErrScheduleGone.
  ///
  /// In en, this message translates to:
  /// **'That schedule no longer exists.'**
  String get envoyAiErrScheduleGone;

  /// No description provided for @envoyAiErrOwnerOnly.
  ///
  /// In en, this message translates to:
  /// **'Only the owner of this home can do that.'**
  String get envoyAiErrOwnerOnly;

  /// No description provided for @envoyAiApprovals.
  ///
  /// In en, this message translates to:
  /// **'Approvals'**
  String get envoyAiApprovals;

  /// No description provided for @envoyAiNoApprovals.
  ///
  /// In en, this message translates to:
  /// **'Nothing needs your approval.'**
  String get envoyAiNoApprovals;

  /// No description provided for @envoyAiBackToMain.
  ///
  /// In en, this message translates to:
  /// **'Back to main conversation'**
  String get envoyAiBackToMain;

  /// No description provided for @envoyAiNoPreview.
  ///
  /// In en, this message translates to:
  /// **'This file can\'t be previewed here. Save it or share it to open it in another app.'**
  String get envoyAiNoPreview;

  /// No description provided for @envoyAiSaved.
  ///
  /// In en, this message translates to:
  /// **'File saved'**
  String get envoyAiSaved;

  /// No description provided for @envoyAiUpdateDesktop.
  ///
  /// In en, this message translates to:
  /// **'Update EnvoyMesh on your computer to review approvals here.'**
  String get envoyAiUpdateDesktop;

  /// No description provided for @envoyAiPlay.
  ///
  /// In en, this message translates to:
  /// **'Play'**
  String get envoyAiPlay;

  /// No description provided for @envoyAiPause.
  ///
  /// In en, this message translates to:
  /// **'Pause'**
  String get envoyAiPause;
}

class _AppLocalizationsDelegate
    extends LocalizationsDelegate<AppLocalizations> {
  const _AppLocalizationsDelegate();

  @override
  Future<AppLocalizations> load(Locale locale) {
    return SynchronousFuture<AppLocalizations>(lookupAppLocalizations(locale));
  }

  @override
  bool isSupported(Locale locale) => <String>[
    'de',
    'en',
    'fr',
    'it',
    'ja',
    'ko',
    'zh',
  ].contains(locale.languageCode);

  @override
  bool shouldReload(_AppLocalizationsDelegate old) => false;
}

AppLocalizations lookupAppLocalizations(Locale locale) {
  // Lookup logic when only language code is specified.
  switch (locale.languageCode) {
    case 'de':
      return AppLocalizationsDe();
    case 'en':
      return AppLocalizationsEn();
    case 'fr':
      return AppLocalizationsFr();
    case 'it':
      return AppLocalizationsIt();
    case 'ja':
      return AppLocalizationsJa();
    case 'ko':
      return AppLocalizationsKo();
    case 'zh':
      return AppLocalizationsZh();
  }

  throw FlutterError(
    'AppLocalizations.delegate failed to load unsupported locale "$locale". This is likely '
    'an issue with the localizations generation tool. Please file an issue '
    'on GitHub with a reproducible sample app and the gen-l10n configuration '
    'that was used.',
  );
}
