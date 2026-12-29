// ignore: unused_import
import 'package:intl/intl.dart' as intl;
import 'app_localizations.dart';

// ignore_for_file: type=lint

/// The translations for Korean (`ko`).
class AppLocalizationsKo extends AppLocalizations {
  AppLocalizationsKo([String locale = 'ko']) : super(locale);

  @override
  String get appTitle => 'EnvoyGo';

  @override
  String get navChats => '채팅';

  @override
  String get navInbox => '받은편지함';

  @override
  String get navContent => '콘텐츠';

  @override
  String get navSocial => '소셜';

  @override
  String get navCoding => '코딩';

  @override
  String get codingHomePlaceholder =>
      '홈의 코딩 태스크가 여기에 표시됩니다. 준비가 되면 +로 시작할 수 있습니다.';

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
  String get codingSchedulesTitle => '스케줄';

  @override
  String get codingSchedulerActionFailed => '동작하지 않았습니다. 다시 시도하세요.';

  @override
  String get codingSchedulerListFailed => '스케줄을 불러오지 못했습니다. 다시 시도하세요.';

  @override
  String get codingSchedulerNew => '새 작업 시작';

  @override
  String get codingSchedulerEmpty => '아직 예약이 없습니다. 작업 메뉴에서 예약하거나 새 작업을 시작하세요.';

  @override
  String get codingSchedulerKindNew => '새 작업을 시작';

  @override
  String get codingSchedulerKindContinue => '이 작업을 이어감';

  @override
  String get codingSchedulerDesc =>
      '정해진 시간에 프롬프트를 보냅니다. 이미 있는 작업을 이어가거나, 새 작업을 시작합니다. 팀 작업이 아닙니다.';

  @override
  String get codingSchedulerTitle => '스케줄';

  @override
  String get codingScheduleCreate => '새 작업 시작';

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
      '이 홈 컴퓨터에서 준비된 에이전트만 표시됩니다. 다른 항목은 설정 → AI → 코딩 도구에서 설치하거나 확인하세요.';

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
  String get codingAgentsSettingsTitle => '코딩 도구';

  @override
  String get codingAgentsSettingsIntro =>
      'Envoy는 코딩용으로 EnvoyMesh에 내장되어 있습니다. Pi와 다른 도구는 홈 컴퓨터의 선택적 CLI이며, 준비되면 코딩에서 사용합니다. 이 페이지는 준비됨 / 준비 안 됨만 확인합니다.';

  @override
  String get codingAgentsRecheck => '다시 확인';

  @override
  String get codingAgentsPiSettings => 'Pi 설정';

  @override
  String codingAgentsOnMachine(int ready, int total) {
    return '이 기기 · $ready/$total 준비됨';
  }

  @override
  String codingAgentsGroupBuiltIn(int ready, int total) {
    return 'EnvoyMesh 내 · $ready/$total 준비됨';
  }

  @override
  String codingAgentsGroupOptional(int ready, int total) {
    return '선택 · $ready/$total 준비됨';
  }

  @override
  String codingAgentsGroupExternal(int ready, int total) {
    return '코딩에서 사용 (EnvoyMesh 외) · $ready/$total 준비됨';
  }

  @override
  String get codingAgentsExternalHint =>
      '이 CLI는 직접 설치하고 로그인하세요. EnvoyMesh는 구성하지 않으며, 코딩에서 선택할 때만 실행합니다.';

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
  String get codingOpenReview => '리뷰 열기';

  @override
  String get codingInviteReview => '피어에게 리뷰 초대';

  @override
  String get codingInviteReviewTitle => '피어에게 리뷰 초대';

  @override
  String codingInviteReviewDesc(String title) {
    return '채팅 초대를 보내 본드된 친구가 “$title”을(를) 읽기 전용 리뷰로 열 수 있게 합니다.';
  }

  @override
  String get codingInviteReviewNoDirect => '직접 본드된 연락처가 없습니다. 먼저 친구와 본드하세요.';

  @override
  String get codingInviteReviewSend => '초대 보내기';

  @override
  String get codingInviteReviewSending => '보내는 중…';

  @override
  String get codingInviteReviewSent => '리뷰 초대를 보냈습니다.';

  @override
  String get codingInviteReviewFailed => '리뷰 초대를 보내지 못했습니다. 다시 시도하세요.';

  @override
  String get codingInviteReviewBondDenied => '이 연락처는 리뷰 초대를 받을 수 없습니다.';

  @override
  String get codingInviteReviewOpenOnOwnerHome =>
      '이 태스크를 리뷰하려면 소유자의 홈 노드에서 여세요.';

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
      '리뷰 전용 — 타임라인과 변경 사항만 보며 도구와 되돌리기는 비활성화됩니다.';

  @override
  String get codingHeartbeatAdd => '이 작업 예약…';

  @override
  String get codingHeartbeatAddTitle => '이 작업 예약';

  @override
  String codingHeartbeatAddDesc(String title) {
    return '정한 시간에 “$title”로 프롬프트를 보냅니다. 이미 있는 작업을 이어갑니다.';
  }

  @override
  String codingHeartbeatDefaultName(String title) {
    return '예약 · $title';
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
  String get codingHeartbeatSave => '저장';

  @override
  String get codingHeartbeatSaving => 'Saving…';

  @override
  String get codingHeartbeatSaved => '저장했습니다.';

  @override
  String get codingHeartbeatSaveFailed => '저장하지 못했습니다. 다시 시도하세요.';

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
      '홈 컴퓨터에 Pi가 설치되어 있지 않습니다. Pi CLI를 설치하면 사용할 수 있습니다.';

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
  String get socialContextPhone => '이 휴대폰';

  @override
  String get socialContextHome => '홈';

  @override
  String get socialContextSheetTitle => '소셜 신원';

  @override
  String get socialContextPhoneSubtitle => '이 기기의 독립 메시 페르소나';

  @override
  String get socialContextHomeSubtitle => '페어링된 홈 노드 사용(씬 클라이언트)';

  @override
  String get socialContextNoHome =>
      '아직 홈이 페어링되지 않았습니다 — 홈 소셜을 쓰려면 컴퓨터를 페어링하세요.';

  @override
  String get socialHomeOnlyTitle => '홈에서만 사용 가능';

  @override
  String get socialHomeOnlyBody =>
      '이 기능을 쓰려면 페어링된 홈 컴퓨터로 전환하세요. 이 휴대폰에서는 채팅, 연락처, 탐색을 사용할 수 있습니다.';

  @override
  String get socialPhoneMeshStarting => '휴대폰 메시 시작 중…';

  @override
  String get crossPersonaSuggestionsTitle => '이 휴대폰에서도 알까요?';

  @override
  String get crossPersonaSuggestionsSubtitle =>
      '이미 홈에서 유대를 맺은 사람들입니다. 안녕하세요는 이 휴대폰에서 별도 유대를 시작합니다 — 채팅은 분리됩니다.';

  @override
  String get crossPersonaFromHome => '홈에서 유대됨';

  @override
  String get crossPersonaFromPhone => '이 휴대폰에서 유대됨';

  @override
  String get crossPersonaSayHello => '안녕하세요';

  @override
  String get crossPersonaDismiss => '닫기';

  @override
  String get crossPersonaHelloSent => '안녕하세요를 보냈습니다. 이 신원에서 아직 수락이 필요합니다.';

  @override
  String get crossPersonaHelloFailed => '안녕하세요를 보내지 못했습니다.';

  @override
  String get navTerminal => '터미널';

  @override
  String get navKnowledge => '지식';

  @override
  String get navMe => '나';

  @override
  String get contentExplore => '탐색';

  @override
  String get socialDiscover => '찾기';

  @override
  String get marketTitle => '마켓';

  @override
  String get marketPaneBrowse => '둘러보기';

  @override
  String get marketPaneShop => '내 상점';

  @override
  String get marketBrowseEmptyTitle => '아직 다른 사람의 상품이 없습니다';

  @override
  String get marketBrowseEmptyDesc => '본드된 친구가 게시하면 여기에 표시됩니다.';

  @override
  String get marketSearchPlaceholder => '도서, 전자제품, 태그 검색…';

  @override
  String get marketSearchSubmit => '검색';

  @override
  String get marketSearchIdleHint => '키워드를 입력하거나 아래 제안을 누르세요.';

  @override
  String marketSearchNoResults(String query) {
    return '“$query”와 일치하는 상품이 없습니다.';
  }

  @override
  String get marketChipBooks => '도서';

  @override
  String get marketChipElectronics => '전자제품';

  @override
  String get marketChipClothing => '의류';

  @override
  String get marketChipHome => '생활';

  @override
  String get marketChipDigital => '디지털';

  @override
  String get marketClearHistory => '기록 지우기';

  @override
  String get marketHistoryCleared => '검색 기록을 지웠습니다.';

  @override
  String get marketMessageSeller => '판매자에게 메시지';

  @override
  String get marketSellerLabel => '판매자';

  @override
  String get marketShareLink => '링크 복사';

  @override
  String get marketShareCopied => '공유 링크를 복사했습니다.';

  @override
  String marketInquireDefault(String title) {
    return '안녕하세요. “$title”에 관심이 있어요. 아직 있나요?';
  }

  @override
  String get marketInquireSent => '메시지를 보냈습니다. 채팅을 엽니다…';

  @override
  String get marketNotConnected => '홈에 연결되지 않음 — 페어링 후 상점을 볼 수 있습니다.';

  @override
  String get marketNoListings => '아직 상품이 없습니다. 「사진에서 추가」를 누르거나 Social에서 편집하세요.';

  @override
  String get marketUntitled => '제목 없는 상품';

  @override
  String get marketVisibilityPublicShort => '공개';

  @override
  String get marketVisibilityBondsShort => '본드만';

  @override
  String get marketStatusActive => '판매 중';

  @override
  String get marketStatusReserved => '예약됨';

  @override
  String get marketStatusSold => '판매됨';

  @override
  String get marketStatusWithdrawn => '철회됨';

  @override
  String get marketTagsLabel => '태그';

  @override
  String get marketEditOnSocialHint => '상품 생성·편집은 당분간 홈 노드 Social 마켓 탭에서 하세요.';

  @override
  String get marketCaptureAddFromPhoto => '사진에서 추가';

  @override
  String get marketCaptureCamera => '사진 촬영';

  @override
  String get marketCaptureGallery => '갤러리에서 선택';

  @override
  String get marketCaptureNotesTitle => '상품 설명';

  @override
  String get marketCaptureNotesHint => '첫 줄에 제목, 이어서 세부 정보…';

  @override
  String get marketCaptureContinue => '계속';

  @override
  String get marketCaptureReviewTitle => '상품 검토';

  @override
  String get marketCaptureTitleLabel => '제목';

  @override
  String get marketCaptureDescriptionLabel => '설명';

  @override
  String get marketCapturePriceLabel => '가격';

  @override
  String get marketCaptureCurrencyLabel => '통화';

  @override
  String get marketCaptureVisibilityLabel => '누가 찾을 수 있나요';

  @override
  String get marketCapturePublish => '게시';

  @override
  String get marketCapturePublished => '홈 노드에 상품을 게시했습니다.';

  @override
  String get marketCaptureTitleRequired => '게시 전에 제목을 추가하세요.';

  @override
  String get marketSellerSuggestedReply => '상품 기반 추천 답장';

  @override
  String get marketMarkReserved => '예약으로 표시';

  @override
  String get marketMarkSold => '판매 완료로 표시';

  @override
  String get marketMarkAvailable => '판매 중으로 표시';

  @override
  String get marketRelist => '다시 올리기';

  @override
  String get marketStatusUpdated => '상품 상태가 업데이트되었습니다.';

  @override
  String get marketPaymentHint =>
      '결제는 EnvoyMesh 밖에서 판매자와 합의하세요 — Envoy는 돈을 보관하지 않습니다.';

  @override
  String get marketBlockSeller => '차단';

  @override
  String get marketReportSeller => '신고';

  @override
  String get marketConfirmBlock => '이 판매자를 차단할까요? 상품이 둘러보기에서 숨겨집니다.';

  @override
  String get marketConfirmReport =>
      '이 판매자를 신고하고 차단할까요? 기록은 내 노드에만 남습니다(중앙 검토는 아직 없음).';

  @override
  String get marketFilterCategory => '카테고리';

  @override
  String get marketFilterAnyCategory => '모든 카테고리';

  @override
  String get marketFilterMinPrice => '최저가';

  @override
  String get marketFilterMaxPrice => '최고가';

  @override
  String get marketFilterCurrency => '통화';

  @override
  String get termEmptyHint => '홈 노드에서 Pi 코딩 세션 또는 셸 터미널을 시작하세요.';

  @override
  String get commonCancel => '취소';

  @override
  String get commonConfirm => '확인';

  @override
  String get homeFolderDrives => '드라이브';

  @override
  String get homeFolderComputer => '컴퓨터';

  @override
  String get homeFolderHome => '홈';

  @override
  String get homeFolderParent => '↑ 상위 폴더';

  @override
  String get homeFolderNoSubfolders => '하위 폴더 없음';

  @override
  String get commonSave => '저장';

  @override
  String get commonDelete => '삭제';

  @override
  String get commonRetry => '다시 시도';

  @override
  String get commonClose => '닫기';

  @override
  String get commonLoading => '로딩 중…';

  @override
  String get commonError => '문제가 발생했습니다';

  @override
  String get commonReconnect => '다시 연결';

  @override
  String get commonSwitch => '전환';

  @override
  String get commonPair => '페어링';

  @override
  String get commonUnpair => '페어링 해제';

  @override
  String get commonCreate => '만들기';

  @override
  String get commonRename => '이름 변경';

  @override
  String get languageTitle => '언어';

  @override
  String get languageSubtitle => '메뉴와 라벨에 사용할 언어';

  @override
  String get languageSystem => '시스템 기본값';

  @override
  String get languageSystemDesc => '기기 언어를 따릅니다';

  @override
  String get meConnectedNode => '연결된 노드';

  @override
  String get meNotConnected => '연결되지 않음';

  @override
  String get meNotConnectedHint => '홈 노드와 페어링하여 시작하세요';

  @override
  String get meReconnect => '다시 연결';

  @override
  String get meSwitch => '전환';

  @override
  String get meRepair => '다시 페어링';

  @override
  String get meReconnectNow => '지금 다시 연결';

  @override
  String get meUnpair => '페어링 해제';

  @override
  String get meBrowser => '브라우저';

  @override
  String get meBrowserHint => 'envoy:// 페이지 열기 — 또는 콘텐츠 탭에서 내 사이트';

  @override
  String get meMyShop => '내 상점';

  @override
  String get meMyShopHint => '홈 노드의 상품 보기 (편집은 당분간 Social)';

  @override
  String get meAiEngine => 'AI 엔진';

  @override
  String get meAiEngineHint => '브리지 + OpenClaw 설정. 탭하여 구성.';

  @override
  String get meRecentTeamJobs => '최근 팀 작업';

  @override
  String get meRecentTeamJobsHint => '완료된 다중 에이전트 작업 보기';

  @override
  String get meActiveTeamJobs => '진행 중 팀 작업';

  @override
  String get meActiveTeamJobsHint => '실행 중인 팀 작업 보기';

  @override
  String get mePairNewNode => '새 노드 페어링';

  @override
  String get mePairNewNodeHint => '다른 홈 노드 추가';

  @override
  String get meSettings => '설정';

  @override
  String get autonomySummaryTitle => '자리를 비운 동안';

  @override
  String get autonomySummarySubtitle => 'EnvoyAI가 백그라운드에서 한 일';

  @override
  String get autonomySummaryHint => '홈 노드 자율 다이제스트의 요약 — 「뭐 했어?」와 같은 사실입니다';

  @override
  String get autonomySummaryRefresh => '새로고침';

  @override
  String get autonomySummaryEmpty => '오늘 아직 백그라운드 자율 활동이 없습니다.';

  @override
  String get autonomySummaryOffline => '이 요약을 보려면 홈 노드에 연결하세요.';

  @override
  String get autonomySummaryUnavailable => '지금은 다이제스트를 사용할 수 없습니다.';

  @override
  String get meAiModel => 'AI 모델';

  @override
  String get meEnvoyLocal => 'Envoy Local';

  @override
  String get meEnvoyLocalHint => '홈 노드 로컬 모델(컴퓨터에 다운로드 및 시작)';

  @override
  String get mePiAgent => '코딩 에이전트';

  @override
  String get mePiAgentHint => '내장 Envoy와 선택적 Pi 및 외부 CLI';

  @override
  String get meDarkMode => '다크 모드';

  @override
  String get meDarkModeHint => '시스템 설정 따르기';

  @override
  String get mePushNotifications => '푸시 알림';

  @override
  String get meMobileNode => '이 휴대폰에서 모바일 노드 사용';

  @override
  String get meMobileNodeHint =>
      '이 휴대폰을 독립적인 EnvoyMesh 피어로 사용합니다: 홈 노드 없이 근처 검색과 휴대폰 간 채팅이 가능합니다. 아직 검토 중이므로 기본적으로 꺼져 있습니다.';

  @override
  String get mePushNotificationsHint => '앱이 백그라운드일 때 알림';

  @override
  String get meUnpairDevice => '이 기기 페어링 해제';

  @override
  String get meUnpairDeviceHint => '연결을 끊고 모든 로컬 데이터 삭제';

  @override
  String get meUnpairConfirmTitle => '페어링을 해제할까요?';

  @override
  String get meUnpairConfirmBody => '이 기기의 해당 홈 노드 페어링과 로컬 채팅이 제거됩니다.';

  @override
  String get meUnpairedSnack => '페어링 해제됨. 로컬 채팅과 데이터가 삭제되었습니다.';

  @override
  String meUnpairFailed(String error) {
    return '페어링 해제 실패: $error';
  }

  @override
  String get meEditProfile => '프로필 수정';

  @override
  String meProfileUpdateFailed(String error) {
    return '프로필을 업데이트할 수 없음: $error';
  }

  @override
  String get mePublicAccess => '직접 홈 주소';

  @override
  String get mePort => '포트';

  @override
  String get mePublicAccessSaved => '직접 주소 저장됨 — 다시 연결 중…';

  @override
  String get meFamilyProfile => '가족 프로필';

  @override
  String get meFamilyProfileHint => 'You are on this home as a family member';

  @override
  String get mePreferences => '환경설정';

  @override
  String get meViewEditProfile => '프로필 보기 및 수정';

  @override
  String get meEditNameAvatar => '이름 및 아바타 수정';

  @override
  String get meDisplayName => '표시 이름';

  @override
  String get meAvatarColor => '아바타 색상(hex)';

  @override
  String meMorePaired(int count) {
    return '+$count개 더 페어링됨';
  }

  @override
  String meSessionExpired(String name) {
    return '$name 세션이 만료됨';
  }

  @override
  String meDisconnectedFrom(String name) {
    return '$name에서 연결 끊김';
  }

  @override
  String meUnpairConfirmBodyNamed(String name) {
    return '이 기기의 $name 연결을 끊고 모든 로컬 채팅과 데이터를 삭제합니다.';
  }

  @override
  String get meTeamJobs => '팀 작업';

  @override
  String get meStartTeamJobHint => '계획을 미리 보고 홈 노드에서 시작';

  @override
  String get meAiModelHint => '이 홈 노드 어시스턴트에 사용하는 제공자';

  @override
  String get mePiAgentHintLong => '홈의 내장 Envoy와 선택적 Pi 또는 외부 CLI 상태';

  @override
  String get mePushNotificationsHintLong =>
      '앱이 백그라운드일 때 새 메시지, 연락처 요청, 승인 알림을 받습니다.';

  @override
  String get meRecentTeamJobsHintLong => '홈 노드에 게시된 작업 보고서 보기';

  @override
  String get meActiveTeamJobsHintLong => '홈 노드에서 진행 중인 팀 작업 모니터링';

  @override
  String get inboxTitle => '받은편지함';

  @override
  String get inboxEmpty => '아직 알림이 없습니다';

  @override
  String get inboxEmptyHint => '본드 요청과 피드 업데이트가 여기에 표시됩니다';

  @override
  String get contentFeed => '피드';

  @override
  String get contentBlog => '블로그';

  @override
  String get contentPeople => '사람들';

  @override
  String get contentMyFiles => '내 파일';

  @override
  String get contentKnowledge => '지식';

  @override
  String get knowledgeTitle => '지식';

  @override
  String get knowledgeLede =>
      '볼트 지식 베이스 — notes/의 노트가 EnvoyAI를 구동합니다. 문서는 원본 그대로 유지됩니다.';

  @override
  String get knowledgePanelBrowse => '탐색';

  @override
  String get knowledgePanelAsk => '질문';

  @override
  String get knowledgePanelPlugins => '플러그인';

  @override
  String get knowledgePanelSetup => '설정';

  @override
  String get knowledgeAskHint => '이 노드의 노트와 문서로 답변합니다. 연락처에는 내가 게시한 내용만 보입니다.';

  @override
  String get knowledgeAskHeading => '볼트에 질문';

  @override
  String get knowledgeAskLabel => '질문';

  @override
  String get knowledgeAskPlaceholder => '온보딩에 대해 뭐라고 적었지?';

  @override
  String get knowledgeAskSubmit => '질문';

  @override
  String get knowledgeAskBusy => '검색 중…';

  @override
  String get knowledgeAskAnswerHeading => '답변';

  @override
  String get knowledgeAskEmptyAnswer =>
      '답변 없음. 설정을 확인 — 볼트 지식을 활성화하고 인덱스를 재구축하세요.';

  @override
  String get knowledgeAskContinueEnvoyAi => 'EnvoyAI에서 열기';

  @override
  String get knowledgeAskEnvoyAiHint => '도구를 사용하는 멀티턴 대화는 EnvoyAI에서 계속하세요.';

  @override
  String get knowledgeLibraryHeading => '내 파일';

  @override
  String get knowledgeLibraryCaption => '노트, 문서, 내가 게시한 콘텐츠.';

  @override
  String get knowledgeEmbedGateTitleNeeded => '임베딩 모델 필요';

  @override
  String get knowledgeEmbedGateTitleDownloading => '임베딩 모델 다운로드 중…';

  @override
  String get knowledgeEmbedGateTitleError => '임베딩 설정 실패';

  @override
  String get knowledgeEmbedGateBodyNeeded =>
      '지식 검색은 홈 노드의 로컬 임베딩 모델이 필요합니다. 앱 실행 시 다운로드가 자동 시작되며 완료 전까지 탐색을 사용할 수 없습니다. 여기서 시작하거나 재시도할 수도 있습니다.';

  @override
  String get knowledgeEmbedGateBodyDownloading =>
      '홈 노드에서 다운로드 중(앱 실행 시 시작됨). 이 화면을 닫아도 됩니다. 임베더가 준비되면 지식이 잠금 해제됩니다.';

  @override
  String get knowledgeEmbedGateBodyError =>
      '홈 노드에 임베딩 런타임 또는 모델을 설치할 수 없습니다. 다운로드를 재시도하거나 데스크톱 앱에서 설정을 수정하세요.';

  @override
  String get knowledgeEmbedGateDownload => '홈에 다운로드';

  @override
  String get knowledgeEmbedGateDownloading => '다운로드 중…';

  @override
  String get knowledgeEmbedGateRetry => '다운로드 재시도';

  @override
  String get knowledgeEmbedGateOpenSetup => '설정 열기';

  @override
  String get knowledgeEmbedGateBackgroundHint =>
      '완료될 때까지 앱의 다른 부분을 안심하고 계속 사용할 수 있습니다.';

  @override
  String get knowledgeEmbedGateStripNeeded => '지식 사용 불가 — 홈에 임베딩 모델 미설치';

  @override
  String get knowledgeEmbedGateStripDownloading =>
      '지식 사용 불가 — 홈에 임베딩 모델 다운로드 중';

  @override
  String get knowledgeEmbedGateStripError => '지식 사용 불가 — 홈에서 임베딩 설정 실패';

  @override
  String get knowledgeEmbedGateDownloadStarted => '홈에서 임베딩 다운로드 시작';

  @override
  String get knowledgeEmbedGateBlockedToast => '볼트에 질문하기 전에 임베딩 설정을 완료하세요.';

  @override
  String get knowledgeEmbedGatePhaseDetecting => '플랫폼 감지 중…';

  @override
  String get knowledgeEmbedGatePhaseDownloadingRuntime =>
      'llama.cpp 런타임 다운로드 중…';

  @override
  String get knowledgeEmbedGatePhaseExtracting => '런타임 압축 해제 중…';

  @override
  String get knowledgeEmbedGatePhaseDownloadingModel => '임베딩 모델 다운로드 중…';

  @override
  String get knowledgeEmbedGatePhaseStarting => '임베더 시작 중…';

  @override
  String get knowledgeEmbedGatePhaseDownloading => '다운로드 중…';

  @override
  String get knowledgeEmbedGateStepsAria => '임베딩 설치 단계';

  @override
  String get knowledgePluginsLede =>
      '선택적 커넥터. Notion은 MCP URL이 필요합니다 (Notion 앱이 아님).';

  @override
  String get knowledgePluginsObsidianTitle => 'Obsidian';

  @override
  String get knowledgePluginsObsidianDesc => '볼트 노트 보강. 데스크톱 앱은 선택 사항.';

  @override
  String get knowledgePluginsNotionTitle => 'Notion (MCP 경유)';

  @override
  String get knowledgePluginsNotionDesc => 'MCP를 통한 검색 및 탐색. URL이 없으면 소프트 페일.';

  @override
  String get knowledgePluginsMcpUrl => 'MCP 서버 URL';

  @override
  String get knowledgePluginsMcpTool => '검색 도구 이름';

  @override
  String get knowledgePluginsSyncNow => '지금 동기화';

  @override
  String get knowledgePluginsLinkedVaultLabel => '연결된 Obsidian 볼트 경로';

  @override
  String get knowledgePluginsLinkedVaultHint => '/경로/obsidianVault';

  @override
  String get knowledgePluginsLinkedVaultEmpty => '연결된 볼트가 아직 없습니다.';

  @override
  String get knowledgePluginsLinkedVaultRemove => '제거';

  @override
  String get knowledgePluginsLinkedVaultAdd => '볼트 폴더 추가…';

  @override
  String get knowledgePluginsLinkedVaultPickTitle => 'Obsidian 볼트 폴더 선택';

  @override
  String get knowledgePluginsLinkedVaultHelper =>
      '이 홈 컴퓨터의 Obsidian 볼트는 자동으로 연결됩니다. 행을 제거하면 연결이 해제됩니다(자동 재연결되지 않음). 더 추가하려면 \'볼트 폴더 추가…\'를 사용하세요.';

  @override
  String get knowledgePluginsOpenObsidian => 'Obsidian 열기';

  @override
  String get knowledgePluginsOpenNotion => 'Notion 열기';

  @override
  String get knowledgePluginsOpeningApp => '여는 중…';

  @override
  String get knowledgePluginsOpenAppFailed => '이 컴퓨터에서 앱을 열 수 없습니다.';

  @override
  String get knowledgePluginsOpenedWebsite =>
      '로컬에 설치되지 않음 — 홈 노드에서 공식 사이트를 열었습니다.';

  @override
  String get knowledgePluginsDownloadObsidian => 'Obsidian 다운로드';

  @override
  String get knowledgePluginsDownloadNotion => 'Notion 다운로드';

  @override
  String get knowledgePluginsLinkedVaultAutoOne =>
      '이 컴퓨터에서 연결된 Obsidian 볼트를 찾았습니다.';

  @override
  String knowledgePluginsLinkedVaultAutoMany(int count) {
    return '이 컴퓨터에서 연결된 Obsidian 볼트 $count개를 찾았습니다.';
  }

  @override
  String get knowledgeHubImportObsidianAll => '연결된 항목 모두 가져오기';

  @override
  String get knowledgeHubImportNotionVisible => '보이는 카드 가져오기';

  @override
  String get knowledgeHubExportToObsidian => 'Obsidian로 내보내기';

  @override
  String get knowledgeHubExportToNotion => 'Notion/MCP로 내보내기';

  @override
  String knowledgeHubImportObsidianOk(int count) {
    return 'Obsidian 노트 $count개 가져옴';
  }

  @override
  String knowledgeHubImportNotionOk(int count) {
    return 'Notion/MCP 노트 $count개 가져옴';
  }

  @override
  String knowledgeHubExportObsidianOk(int count) {
    return '노트 $count개를 Obsidian로 내보냄';
  }

  @override
  String knowledgeHubExportNotionOk(int count) {
    return 'MCP를 통해 노트 $count개 내보냄';
  }

  @override
  String get knowledgeHubImportFailed => '가져오기 실패';

  @override
  String get knowledgeHubExportFailed => '내보내기 실패';

  @override
  String get knowledgeHubImportMcpEmpty => '가져올 라이브 MCP 카드가 없습니다 — 먼저 탐색 새로 고침';

  @override
  String get knowledgeHubExportEmpty => '내보낼 볼트 Markdown 노트가 없습니다';

  @override
  String get knowledgeHubShareVaultOnly => '공유는 볼트 파일에서만 작동 — 먼저 가져오기';

  @override
  String knowledgeHubMcpListError(String error) {
    return 'MCP 목록: $error';
  }

  @override
  String get knowledgeSetupHint =>
      '인덱스 상태 및 검색. 채팅 모델은 \'내 정보 → AI 모델\'에 있습니다.';

  @override
  String get knowledgeSetupEmbeddingHint =>
      '볼트 검색용 임베딩. 모델이 없어도 키워드 검색은 사용할 수 있습니다.';

  @override
  String get knowledgeSetupEnabled => '볼트 지식 활성화';

  @override
  String get knowledgeSetupStatusHint => '재구축을 눌러 벡터 인덱스를 새로 고치세요.';

  @override
  String get knowledgeSetupReindex => '인덱스 재구축';

  @override
  String get knowledgeSetupReindexDone => '재인덱싱 시작';

  @override
  String get knowledgeSetupReindexConfirm => '홈 노드에서 볼트의 벡터 인덱스를 재구축할까요?';

  @override
  String get knowledgeSetupTestEmbedding => '임베딩 테스트';

  @override
  String get knowledgeSetupTestEmbeddingBusy => '테스트 중…';

  @override
  String knowledgeSetupTestEmbeddingOk(int dimensions, int latencyMs) {
    return '임베딩 OK — $dimensions차원 / $latencyMs ms';
  }

  @override
  String knowledgeSetupTestEmbeddingFail(String error) {
    return '임베딩 실패: $error';
  }

  @override
  String get knowledgeSetupRagMode => '검색 모드';

  @override
  String get knowledgeSetupRagHybrid => '하이브리드';

  @override
  String get knowledgeSetupRagVector => '벡터';

  @override
  String get knowledgeSetupRagLexical => '어휘';

  @override
  String get knowledgeSetupSnippetLimit => '답변당 볼트 발췌';

  @override
  String knowledgeBrowseIndexIndexingProgress(int processed, int total) {
    return '인덱싱 중 $processed/$total…';
  }

  @override
  String get knowledgeHubOpenPlugins => '플러그인 열기';

  @override
  String get knowledgeNoteNewTitle => '새 노트';

  @override
  String get knowledgeNoteEditTitle => '노트 편집';

  @override
  String get knowledgeNoteFilename => '파일 이름';

  @override
  String get knowledgeNoteFilenameRequired => '노트 파일 이름 입력';

  @override
  String get knowledgeNoteContent => 'Markdown';

  @override
  String get knowledgeNoteSensitivity => '공개 범위';

  @override
  String get knowledgeNotePrivate => '비공개';

  @override
  String get knowledgeNoteFriends => '친구';

  @override
  String get knowledgeNotePublished => '게시됨';

  @override
  String get knowledgeNoteAlsoBlog => '블로그로도 게시';

  @override
  String get knowledgeFilePreview => '미리보기';

  @override
  String get knowledgeFileOpenOnHome => '홈에서 열기';

  @override
  String get knowledgeFileOpenedOnHome => '홈 컴퓨터에서 열림';

  @override
  String get knowledgeFilePublish => '게시';

  @override
  String get knowledgeFileMakePrivate => '비공개로 설정';

  @override
  String get knowledgeBrowseImportAndPublish => '가져오기 및 게시';

  @override
  String get knowledgeBrowsePublishImportOnly => '가져온 항목만 게시';

  @override
  String get knowledgeBrowsePublishImportNoDoc =>
      '가져옴 — 문서 ID가 없어 게시를 건너뛰었습니다.';

  @override
  String get knowledgeBrowseImportedAndPublished => '가져와서 게시했습니다.';

  @override
  String get knowledgeBrowsePublishImportHint => '가져온 뒤 연락처에 게시할 수 있습니다.';

  @override
  String get knowledgeFileMore => '더보기';

  @override
  String get knowledgeFileConvert => 'Markdown 노트로 변환';

  @override
  String knowledgeFileConvertOk(String path) {
    return 'Markdown 노트 저장됨: $path';
  }

  @override
  String get knowledgeFileConvertFailed => 'Markdown 변환 실패';

  @override
  String get knowledgeFileDeleteTitle => '파일을 삭제할까요?';

  @override
  String knowledgeFileDeleteBody(String title) {
    return '홈 볼트에서 “$title”을(를) 삭제할까요?';
  }

  @override
  String get knowledgeFileDeleteConfirm => '삭제';

  @override
  String get meKnowledge => '지식 설정';

  @override
  String get meKnowledgeHint => '볼트 질문의 인덱스 및 검색';

  @override
  String get meKnowledgePlugins => '지식 플러그인';

  @override
  String get meKnowledgePluginsHint => 'Obsidian 연결 및 Notion/MCP';

  @override
  String get knowledgeBrowseFilterAll => '전체';

  @override
  String get knowledgeBrowseFiltersLabel => '표시';

  @override
  String get knowledgeBrowseFilterNotes => '노트';

  @override
  String get knowledgeBrowseFilterObsidian => 'Obsidian';

  @override
  String get knowledgeBrowseFilterNotion => 'Notion';

  @override
  String get knowledgeBrowseFilterBlog => '블로그';

  @override
  String get knowledgeBrowseFilterDocuments => '문서';

  @override
  String get knowledgeBrowseFilterPublished => '게시됨';

  @override
  String knowledgeBrowseIndexReady(int count) {
    return '$count개 인덱싱됨';
  }

  @override
  String knowledgeBrowseIndexReadyLinked(int count, int linked) {
    return '$count개 인덱싱됨 · Obsidian $linked개 연결';
  }

  @override
  String get knowledgeBrowseIndexIndexing => '인덱싱 중…';

  @override
  String get knowledgeBrowseIndexEmpty => '인덱스 비어 있음';

  @override
  String get knowledgeBrowseIndexChipHint => '인덱스 관리는 \'지식 → 설정\'을 여세요.';

  @override
  String get contentNewPost => '새 게시물';

  @override
  String get chatsTitle => '채팅';

  @override
  String get chatsEmpty => '아직 대화가 없습니다';

  @override
  String get chatsEmptyHint => '홈 노드와 페어링하여 시작하세요.';

  @override
  String get chatsSearchHint => '채팅 검색…';

  @override
  String get pairingScanTitle => 'QR 스캔';

  @override
  String get pairingConfirmTitle => '페어링 확인';

  @override
  String get pairingFamilyInvite => '가족 초대';

  @override
  String get pairingOwnerPair => '소유자 페어링';

  @override
  String get engagementLike => '좋아요';

  @override
  String get engagementUnlike => '좋아요 취소';

  @override
  String get engagementComment => '댓글';

  @override
  String get engagementRemoveComment => '댓글을 삭제할까요?';

  @override
  String get engagementRemove => '삭제';

  @override
  String get feedDelete => '삭제';

  @override
  String get blogDelete => '삭제';

  @override
  String get blogTitle => '블로그';

  @override
  String get blogEmpty => '게시물이 없습니다. 첫 블로그를 작성하세요.';

  @override
  String get blogHint => '메시에서 게시하는 긴 글.';

  @override
  String get feedTitle => '피드';

  @override
  String get feedComposeTitle => '새 피드 게시물';

  @override
  String get commonBack => '뒤로';

  @override
  String get commonAccept => '수락';

  @override
  String get commonDecline => '거절';

  @override
  String get commonDismiss => '닫기';

  @override
  String get commonOpen => '열기';

  @override
  String get commonRefresh => '새로고침';

  @override
  String get commonEdit => '수정';

  @override
  String get commonPost => '게시';

  @override
  String get commonPosting => '게시 중…';

  @override
  String get commonPublish => '발행';

  @override
  String get commonShare => '공유';

  @override
  String get commonSend => '보내기';

  @override
  String get commonClear => '지우기';

  @override
  String get commonInvite => '초대';

  @override
  String get commonJoin => '참여';

  @override
  String get commonYou => '나';

  @override
  String get commonUnknown => '알 수 없음';

  @override
  String get commonCopied => '클립보드에 복사됨';

  @override
  String get commonNotConnectedHome => '홈 노드에 연결되지 않음';

  @override
  String get commonSaving => '저장 중…';

  @override
  String get commonGenerating => '생성 중…';

  @override
  String get commonHide => '숨기기';

  @override
  String get commonAdd => '추가';

  @override
  String get commonRemove => '제거';

  @override
  String get commonSearch => '검색';

  @override
  String get connOffline => '오프라인';

  @override
  String get connDirect => '직접';

  @override
  String get connP2p => 'P2P';

  @override
  String get connRelay => '릴레이';

  @override
  String get connLanDirect => 'LAN (직접)';

  @override
  String get connPublicDirect => '공인 IP (직접)';

  @override
  String get connRelayWs => '릴레이 WebSocket';

  @override
  String get connTooltipDirect => '직접 연결';

  @override
  String get connTooltipConnecting => '연결 중…';

  @override
  String get connTooltipOffline => '연결되지 않음';

  @override
  String get connTooltipError => '연결 오류';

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
  String get chatsSectionAi => 'AI';

  @override
  String get chatsSectionCoding => '코딩';

  @override
  String get chatsCodingPi => 'Pi';

  @override
  String get chatsCodingPiHint => '코딩 에이전트(터미널)';

  @override
  String get chatsCodingEh => 'Envoy';

  @override
  String get chatsCodingEhHint => '코딩 에이전트(채팅)';

  @override
  String get chatsEhNew => '새 코딩 채팅';

  @override
  String get chatsEhRemoveTitle => '코딩 채팅을 제거할까요?';

  @override
  String chatsEhRemoveBody(String name) {
    return '코딩 목록에서 “$name”을(를) 제거할까요? 홈 노드의 채팅 기록이 삭제됩니다.';
  }

  @override
  String get chatsEhThinking => 'Envoy가 생각 중…';

  @override
  String get chatsEhPromptHint => 'Envoy에게 코딩·리팩터·설명을 요청…';

  @override
  String get chatsSectionFamily => '가족';

  @override
  String get chatsSectionContacts => '연락처';

  @override
  String get chatsSectionHomeContacts => '홈 연락처';

  @override
  String get chatsSectionPhoneContacts => '이 휴대폰';

  @override
  String get chatsSectionGroups => '그룹';

  @override
  String get chatsSectionTerminals => '터미널';

  @override
  String get chatsFabNew => '새로 만들기';

  @override
  String get chatsCreateBot => 'Bot 만들기';

  @override
  String get chatsCreateBotHint => '홈 노드의 AI 캐릭터';

  @override
  String get chatsNewPi => '새 Pi';

  @override
  String get chatsNewPiHint => 'Pi 코딩 터미널 시작';

  @override
  String get chatsNewEnvoy => '새 Envoy';

  @override
  String get chatsNewEnvoyHint => 'Envoy Harness TUI 시작';

  @override
  String get ehChooseProjectTitle => 'Envoy 프로젝트 폴더 선택';

  @override
  String get ehChangeProjectTitle => 'Envoy 프로젝트 폴더 변경';

  @override
  String get ehChooseProjectDesc =>
      'Envoy는 이 폴더에서 실행됩니다(AGENTS.md 읽기, 파일 편집, 셸 실행).';

  @override
  String get ehStartWithProject => '시작';

  @override
  String get ehRestartWithProject => '여기서 Envoy 다시 시작';

  @override
  String get ehEnsuringTerminal => 'Envoy TUI 시작 중…';

  @override
  String get ehPermissionTitle => '도구 권한';

  @override
  String get ehPermissionAllow => '허용';

  @override
  String get ehPermissionDeny => '거부';

  @override
  String get ehQuestionTitle => 'Envoy가 입력을 요청합니다';

  @override
  String get ehRecommended => '추천';

  @override
  String get ehSlashWhileBusy => '먼저 현재 턴을 끝내거나 /cancel 하세요.';

  @override
  String get ehChatReset => '이 프로젝트의 새 채팅을 시작했습니다.';

  @override
  String get ehTurnCancelled => '턴이 취소되었습니다.';

  @override
  String get ehStatusRefreshed => '상태를 새로고침했습니다.';

  @override
  String get ehNoPeers => '피어 클러스터가 구성되지 않았습니다.';

  @override
  String get ehSearchUsage => '사용법: /search <검색어> — 이 대화를 검색합니다.';

  @override
  String ehSearchNoMatches(String term) {
    return '“$term”에 대한 결과가 없습니다.';
  }

  @override
  String ehModelShow(String model) {
    return '활성 모델: $model';
  }

  @override
  String get ehModelUnknown => '구성된 모델 없음 — 설정 → AI에서 설정하세요.';

  @override
  String ehProjectCurrent(String path) {
    return '프로젝트 폴더: $path';
  }

  @override
  String get ehProjectUnset => '프로젝트 폴더 없음 — /cd <경로>를 사용하세요.';

  @override
  String ehProjectSet(String path) {
    return '프로젝트 폴더 → $path';
  }

  @override
  String get ehProjectSetUnknown => '프로젝트 폴더가 업데이트되었습니다.';

  @override
  String ehProjectSetFailed(String error) {
    return '프로젝트 폴더 설정 실패: $error';
  }

  @override
  String get ehConfigureModel => '설정 → AI에서 모델을 구성하세요.';

  @override
  String get ehNotReady => 'envoy-harness가 준비되지 않았습니다.';

  @override
  String get termQuickHelp => '/help';

  @override
  String get termQuickCancel => '/cancel';

  @override
  String get chatsNewTerminal => '새 터미널';

  @override
  String get chatsNewTerminalHint => '홈 노드에서 Shell 열기';

  @override
  String get chatsNewGroup => '새 그룹 채팅';

  @override
  String get chatsNewGroupHint => '본드된 연락처와의 메시 그룹';

  @override
  String get chatsNewFamilyGroup => '새 가족 그룹';

  @override
  String get chatsNewFamilyGroupHint => '가족 구성원과의 로컬 그룹';

  @override
  String get chatsDeleteBotTitle => 'Bot을 삭제할까요?';

  @override
  String chatsDeleteBotBody(String name) {
    return '홈 노드에서 \"$name\"을(를) 제거할까요? 되돌릴 수 없습니다.';
  }

  @override
  String get chatsBotOptions => 'Bot 옵션';

  @override
  String get chatsEditBot => 'Bot 수정';

  @override
  String get chatsBotNameRequired => 'Bot 이름이 필요합니다';

  @override
  String get chatsBotPromptRequired => '성격 / 시스템 프롬프트가 필요합니다';

  @override
  String get chatsBotName => 'Bot 이름';

  @override
  String get chatsBotNameHint => '예: 사서 Luna';

  @override
  String get chatsBotPrompt => '성격 / 시스템 프롬프트';

  @override
  String get chatsBotPromptHint =>
      '캐릭터 관점으로 작성하세요(\"당신은 …\"). \"Luna는 …\" 또는 \"나는 AI…\"는 피하세요. 저장 시 재구성됩니다.';

  @override
  String get chatsBotDesc => '짧은 설명(선택)';

  @override
  String get chatsBotDescHint => '채팅 목록용 한 줄 설명. 비우면 성격에서 자동 채웁니다.';

  @override
  String get chatsAvatarColor => '아바타 색상';

  @override
  String get chatsShellHint => 'Shell (예: zsh, bash)';

  @override
  String get chatsCwdHint => '작업 디렉터리(선택)';

  @override
  String get chatsPiTitle => 'Pi 시작';

  @override
  String get chatsPiBody => '홈 컴퓨터의 프로젝트 폴더를 선택해 Pi 코딩 터미널을 여세요.';

  @override
  String get chatsPiFolder => '프로젝트 폴더';

  @override
  String get chatsPiFolderHint => '/Users/you/project';

  @override
  String get chatsPiFolderRequired => '프로젝트 폴더 경로를 입력하세요.';

  @override
  String get chatsGroupName => '그룹 이름';

  @override
  String get chatsNoFamilyMembers => '아직 다른 가족 구성원이 없습니다.';

  @override
  String get chatVoiceCall => '음성 통화';

  @override
  String get chatVideoCall => '영상 통화';

  @override
  String get chatPublishedContent => '게시된 콘텐츠';

  @override
  String get chatClearThread => '스레드 지우기';

  @override
  String get chatClearThreadTitle => '스레드를 지울까요?';

  @override
  String get chatClearThreadBody => '이 스레드의 모든 메시지가 삭제됩니다.';

  @override
  String get chatAiManual => '수동';

  @override
  String get chatAiAssistant => '어시스턴트';

  @override
  String get chatAiAuto => '자동';

  @override
  String get chatAiManualTooltip => '수동: 직접 입력';

  @override
  String get chatAiAssistantTooltip => '어시스턴트: AI가 초안 제안';

  @override
  String get chatAiAutoTooltip => '자동 응답: AI가 자동으로 응답';

  @override
  String get chatAgentMode => '에이전트';

  @override
  String get chatAgentModeOffTooltip => '에이전트 모드 꺼짐 — 어시스턴트는 공개 지식만 사용';

  @override
  String get chatAgentModeOnTooltip =>
      '에이전트 모드 켜짐 — OpenClaw가 홈 파일, 비공개 지식, 도구 사용 가능';

  @override
  String get chatAgentModeConfirmTitle => '이 채팅의 에이전트 모드를 활성화할까요?';

  @override
  String get chatAgentModeConfirmBody =>
      '에이전트 모드는 EnvoyAI/OpenClaw를 사용하며 로컬 파일과 비공개 지식을 읽고 홈 노드에서 도구를 실행할 수 있습니다. 완전히 신뢰하는 연락처에게만 활성화하세요.';

  @override
  String get chatAgentModeConfirmEnable => '에이전트 모드 활성화';

  @override
  String get chatSuggestedReply => '추천 답변';

  @override
  String get chatSuggestedReplyUse => '사용';

  @override
  String get chatSuggestedReplyDismiss => '무시';

  @override
  String get chatDeleteMessageTitle => '메시지를 삭제할까요?';

  @override
  String get chatNoMessages => '아직 메시지가 없습니다';

  @override
  String get chatTypeMessage => '메시지 입력…';

  @override
  String get chatRecordVoice => '음성 녹음';

  @override
  String get chatStopRecording => '녹음 중지';

  @override
  String get chatInviteToGroup => '그룹에 초대';

  @override
  String get chatNoContactsInvite => '초대할 연락처가 없습니다.';

  @override
  String chatInvitedSnack(String name) {
    return '$name 초대됨';
  }

  @override
  String get chatVoiceSending => '음성 메모 전송 중…';

  @override
  String get chatVoiceSent => '음성 메모가 전송됨';

  @override
  String get chatVoiceRecording => '녹음 중';

  @override
  String get chatVoiceReady => '전송 준비됨';

  @override
  String get chatVoiceCancel => '취소';

  @override
  String get chatVoiceSend => '보내기';

  @override
  String get chatVoiceSendHint => '끝나면 보내기 · 취소하면 삭제';

  @override
  String get chatVoiceReadyHint => '전송 실패 · 보내기로 재시도 · 취소하면 삭제';

  @override
  String get chatVoiceSendFailed => '음성 메모 전송 실패';

  @override
  String get chatSentFile => '파일을 보냈습니다';

  @override
  String get chatSentVoice => '음성 메시지를 보냈습니다';

  @override
  String get chatDeliverySent => '보냄';

  @override
  String get chatDeliveryDelivered => '전달됨';

  @override
  String get chatDeliveryFailed => '전달 실패';

  @override
  String get chatMicDenied => '마이크 권한이 거부됨';

  @override
  String get chatRecordFailed => '녹음 시작 실패';

  @override
  String get chatCallFailed => '통화 시작 실패';

  @override
  String get chatAiDisabled => 'AI 모델이 비활성화되었습니다. 설정 → AI에서 제공자를 활성화하세요.';

  @override
  String get chatAiDisabledFamily => '이 가족 프로필에서는 AI를 사용할 수 없습니다.';

  @override
  String get inboxPublishedUpdates => '게시 업데이트';

  @override
  String get inboxPublishedEmpty =>
      '아직 게시 알림이 없습니다. 본드된 연락처가 웹 콘텐츠를 게시하면 여기에 표시됩니다.';

  @override
  String get inboxPendingIntros => '대기 중인 소개';

  @override
  String get inboxPendingEmpty => '대기 중인 소개가 없습니다';

  @override
  String get inboxWantsToConnect => '연결을 원함';

  @override
  String get pairingInvalidQr => '잘못된 페어링 QR 코드';

  @override
  String get pairingPasteUri => '또는 페어링 URI 붙여넣기';

  @override
  String get pairingUriHint => 'envoy://pair?… 또는 envoy://invite?…';

  @override
  String get pairingNeedHomeHint =>
      '직접 홈을 만드시나요? 먼저 Mac/Windows PC에 EnvoyMesh를 설치한 뒤 QR을 스캔하세요. 가족에 참여하시나요? 초대 QR만 스캔하면 됩니다(PC 설치 불필요).';

  @override
  String get pairRequiredBody =>
      'EnvoyGo는 컴퓨터의 휴대용 동반 앱입니다 — 채팅, 콘텐츠, 파일, 터미널, 지식, AI가 모두 그 컴퓨터에서 실행됩니다. Mac 또는 Windows PC에 EnvoyMesh를 설치하고 QR을 스캔하거나, 가족 홈의 초대로 참여하세요(PC 설치 불필요).';

  @override
  String get pairingDownloadEnvoyMesh => 'EnvoyMesh 데스크톱 다운로드';

  @override
  String get pairingJoinFamily => '가족 참여';

  @override
  String pairingConnectTo(String name) {
    return '$name에 연결할까요?';
  }

  @override
  String pairingWelcomeFamily(String name) {
    return '$name 가족에 오신 것을 환영합니다!';
  }

  @override
  String get pairingImNew => '처음입니다';

  @override
  String get pairingImBack => '돌아왔습니다';

  @override
  String get pairingDisplayNameOptional => '표시 이름(선택)';

  @override
  String get pairingYourName => '이름';

  @override
  String get pairingAvatarColor => '아바타 색상';

  @override
  String get pairingOwnerNameHint => '이 노드에서 소유자 프로필 이름으로 표시됩니다';

  @override
  String get pairingCopyError => '복사 오류';

  @override
  String get pairingRetryMembers => '멤버 다시 불러오기';

  @override
  String get pairingWhoAreYou => '누구신가요?';

  @override
  String get pairingAlreadyOnHome => '이미 이 홈에 있음';

  @override
  String get pairingSelectProfile => '프로필 선택';

  @override
  String get pairingNoMembersFirst => '아직 가족 구성원이 없습니다 — 첫 번째가 됩니다.';

  @override
  String get pairingNoExistingProfiles =>
      '기존 가족 프로필이 없습니다. \"처음입니다\"로 전환해 만드세요.';

  @override
  String get pairingNameRequired => '이름을 입력하세요';

  @override
  String get pairingSelectRequired => '프로필을 선택하세요';

  @override
  String get pairingLanAvailable => 'LAN: 사용 가능';

  @override
  String get pairingRelayAvailable => 'Relay: 사용 가능';

  @override
  String pairingPeer(String peer) {
    return 'Peer: $peer';
  }

  @override
  String get pairingNameHintDad => '예: 아빠';

  @override
  String get pairingNameHintMom => '예: 엄마, Alex';

  @override
  String get pairingChooseUniqueName => '아래에 아직 사용되지 않은 이름을 선택하세요.';

  @override
  String get pairingSameNameHint => '첫 번째 휴대폰에서 만든 것과 같은 이름을 사용하세요.';

  @override
  String get pairingTapIfSecondPhone => '두 번째 휴대폰이면(돌아왔습니다) 이름을 탭하세요.';

  @override
  String get feedEmptyTitle => '서클이 조용합니다';

  @override
  String get feedEmptyHint => '아직 게시물이 없습니다. 본드된 연락처와 업데이트를 공유하세요.';

  @override
  String get feedHint => '나와 본드된 연락처의 업데이트.';

  @override
  String get feedDeleteTitle => '게시물을 삭제할까요?';

  @override
  String get feedDeleteBody => '되돌릴 수 없습니다.';

  @override
  String get blogPairHint => '홈 노드와 페어링하여 블로그 게시물을 작성하고 관리하세요.';

  @override
  String get blogConnectHint => '홈 노드에 연결하여 블로그를 관리하세요.';

  @override
  String get blogDeleteTitle => '게시물을 삭제할까요?';

  @override
  String blogDeleteBody(String title) {
    return '\"$title\"을(를) 삭제할까요? 되돌릴 수 없습니다.';
  }

  @override
  String get feedWhatsOnMind => '무슨 생각을 하고 있나요?';

  @override
  String get feedShareHint => '본드된 연락처와 업데이트 공유…';

  @override
  String get feedPhotos => '사진';

  @override
  String get feedVisibility => '공개 범위';

  @override
  String get feedVisBonded => '본드된 연락처';

  @override
  String get feedVisSelected => '선택한 연락처';

  @override
  String get feedVisOnlyMe => '나만';

  @override
  String get feedNeedTextOrPhoto => '텍스트 또는 사진을 하나 이상 추가하세요';

  @override
  String get feedNeedContact => '연락처를 하나 이상 선택하세요';

  @override
  String get feedSelectedHint => '이 연락처만 이 게시물을 볼 수 있습니다. 최소 한 명을 선택하세요.';

  @override
  String get feedNoContacts => '본드된 연락처가 없습니다 — 먼저 연락처를 추가하거나 본드/나만을 선택하세요.';

  @override
  String get feedAiDraft => 'AI 초안';

  @override
  String get feedDiscard => '버리기';

  @override
  String get feedInsert => '삽입';

  @override
  String get feedReplace => '교체';

  @override
  String get peoplePairHint => '홈 노드와 페어링하여 메시에서 사람을 찾으세요.';

  @override
  String get peopleConnectHint => '홈 노드에 연결하여 사람을 찾으세요.';

  @override
  String get peopleHint => '아직 본드하지 않은 사람을 찾으세요 — 공개 프로필이나 블로그를 열고 인사하세요.';

  @override
  String get peopleTryTopic => '주제 시도';

  @override
  String get peopleTopic => '주제';

  @override
  String get peopleInterest => '관심사';

  @override
  String get peopleTopicHint => '음악, 코딩, 여행…';

  @override
  String get peopleInterestHint => '사진, 요리, 여행…';

  @override
  String get peopleOnMesh => '메시의 사람들';

  @override
  String get peopleResults => '결과';

  @override
  String get peopleEmpty => '표시할 사람이 없습니다.';

  @override
  String get peopleProfile => '프로필';

  @override
  String get peopleBlog => '블로그';

  @override
  String get peopleSayHello => '인사하기';

  @override
  String get peopleHelloSent => '인사를 보냈습니다';

  @override
  String get peoplePendingHop => '곧 연결할 수 있습니다';

  @override
  String get peoplePendingHopHint =>
      '상대방은 온라인이지만 아직 연결을 설정하는 중입니다. 몇 초 후 다시 시도하세요.';

  @override
  String get peopleEnterSearch => '주제나 관심사를 입력해 검색하세요.';

  @override
  String get peopleNoMatches => '해당 검색과 일치하는 결과가 없습니다.';

  @override
  String get peopleNoneFound => '메시에서 공개된 사람을 아직 찾지 못했습니다.';

  @override
  String get peopleSearchReportHint => '주변, 인터넷, 릴레이를 모두 검색했습니다.';

  @override
  String get peopleSearchRelayUnreachable =>
      '릴레이가 응답하지 않았습니다 — 네트워크에서 차단되었거나 상대 기기가 오프라인일 수 있습니다.';

  @override
  String get peopleHelloMessage => '안녕하세요 — Envoy에서 연결하고 싶습니다.';

  @override
  String get peopleOpenLink => '링크 열기';

  @override
  String get filesPairHint => '홈 노드와 페어링하여 내 파일을 관리하세요.';

  @override
  String get filesConnectHint => '홈 노드에 연결하여 파일을 관리하세요.';

  @override
  String get filesSearchHint => '라이브러리 검색';

  @override
  String get filesVaultHint => 'Vault 라이브러리 — 채팅 첨부와 프로필 사진은 채팅/프로필에 유지';

  @override
  String get filesEmpty => '라이브러리에 파일이 없습니다.';

  @override
  String filesImported(String name) {
    return '$name 가져옴';
  }

  @override
  String filesImportFailed(String error) {
    return '가져오기 실패: $error';
  }

  @override
  String filesPreviewFailed(String error) {
    return '미리보기 실패: $error';
  }

  @override
  String get filesNoContactsShare => '공유할 본드된 연락처가 없습니다';

  @override
  String get filesShareWith => '공유 대상…';

  @override
  String get filesShareSent => '공유를 보냈습니다';

  @override
  String filesShareFailed(String error) {
    return '공유 실패: $error';
  }

  @override
  String get filesImport => '가져오기';

  @override
  String filesPreviewUnavailable(String mime, int bytes) {
    return '$mime($bytes바이트) 미리보기를 사용할 수 없습니다.';
  }

  @override
  String publishedTitle(String name) {
    return '게시된 콘텐츠 — $name';
  }

  @override
  String get publishedPhotoWall => '포토월';

  @override
  String get publishedFeed => '피드';

  @override
  String get engagementCommentHint => '댓글 작성…';

  @override
  String get engagementRemoveCommentTooltip => '댓글 삭제';

  @override
  String get profileTitle => '프로필';

  @override
  String get profileMyTitle => '내 프로필';

  @override
  String get profileUnnamed => '이름 없음';

  @override
  String get profileRemovePhotoTitle => '사진을 삭제할까요?';

  @override
  String get profileNameRequired => '표시 이름 또는 사용자 이름이 필요합니다';

  @override
  String get profileSaved => '프로필이 저장됨';

  @override
  String get profilePhotoFromHome => '사진은 홈 노드 프로필에서 가져옵니다';

  @override
  String get profileUsername => '사용자 이름';

  @override
  String get profileBio => '소개';

  @override
  String get profileHobbiesHint => '예: 요리, 등산';

  @override
  String get profileKnowledgeHint => '예: 홈 네트워킹';

  @override
  String get profileBioHint => '연락처가 알아볼 수 있도록 짧은 소개를 추가하세요.';

  @override
  String get profilePhotos => '사진';

  @override
  String get profileNoPhotosYet => '아직 사진이 없습니다 — 벽에 하나 추가하세요';

  @override
  String get profileNoPhotosShared => '공유된 사진 없음';

  @override
  String get profileLongPressRemove => '사진을 길게 눌러 삭제';

  @override
  String get contactsSearchHint => '연락처 검색…';

  @override
  String get contactsEmpty => '아직 연락처가 없습니다';

  @override
  String get contactsEmptyHint => '본드된 연락처가 여기에 표시됩니다.';

  @override
  String get contactsChat => '채팅';

  @override
  String get callIncoming => '수신 음성 통화';

  @override
  String get callConnected => '연결됨';

  @override
  String get callConnecting => '연결 중…';

  @override
  String get callDisconnected => '연결 끊김';

  @override
  String get callSwitchCamera => '카메라 전환';

  @override
  String get authorPublish => '발행';

  @override
  String get authorType => '유형';

  @override
  String get authorTypeProfile => '프로필';

  @override
  String get authorTypePhoto => '포토월 사진';

  @override
  String get authorTypeBlog => '블로그 게시물';

  @override
  String get authorVisPublic => '공개';

  @override
  String get authorVisBonded => '본드';

  @override
  String get authorVisPrivate => '비공개';

  @override
  String get authorCaption => '캡션';

  @override
  String get authorCaptionOptional => '캡션(선택)';

  @override
  String get authorBody => '본문';

  @override
  String get authorBodyMarkdown => '본문(Markdown)';

  @override
  String get authorTitle => '제목';

  @override
  String get authorTitleRequired => '제목이 필요합니다';

  @override
  String get authorPickPhoto => '먼저 사진을 선택하세요';

  @override
  String get authorChooseAvatar => '아바타 선택';

  @override
  String get authorChoosePhoto => '사진 선택';

  @override
  String get aiDraftButton => 'AI로 작성';

  @override
  String get aiDraftEmphasize => '무엇을 강조할까요?(선택)';

  @override
  String get aiDraftEmphasizeHint => '예: 친구들과 주말 하이킹';

  @override
  String get aiDraftMode => '모드';

  @override
  String get aiDraftTone => '톤';

  @override
  String get aiDraftRewrite => '다시 쓰기';

  @override
  String get aiDraftExpand => '확장';

  @override
  String get aiDraftShorten => '줄이기';

  @override
  String get aiDraftGenerate => '생성';

  @override
  String get aiDraftNoModel => '홈 노드에 AI 모델이 구성되지 않았습니다.';

  @override
  String get aiDraftEmpty => '모델에서 빈 초안 반환';

  @override
  String get aiDraftBio => '소개 작성';

  @override
  String get aiDraftBlog => '블로그 게시물 초안';

  @override
  String get aiDraftFeed => '피드 업데이트 작성';

  @override
  String get aiDraftCaption => '캡션 작성';

  @override
  String get settingsAiModelIntro =>
      '홈 노드 어시스턴트용 클라우드 모델 제공자. 변경은 다음 어시스턴트 턴에 적용됩니다.';

  @override
  String settingsHomeUses(String mode) {
    return '홈에서 $mode 사용';
  }

  @override
  String get settingsEndpoint => 'Endpoint:';

  @override
  String get settingsModelLabel => 'Model:';

  @override
  String get settingsEditOnSocial => '고급 옵션은 홈 노드 소셜 화면에서 이 제공자를 편집하세요.';

  @override
  String get settingsProvider => 'Provider';

  @override
  String get settingsEndpointUrl => 'Endpoint URL';

  @override
  String get settingsModel => 'Model';

  @override
  String get settingsCustomModel => '사용자 지정 모델 이름';

  @override
  String get settingsApiKey => 'API key';

  @override
  String get settingsApiKeySaved => '홈 노드에 키가 이미 저장되어 있습니다';

  @override
  String get settingsAiModelSaved => 'AI 모델 저장됨';

  @override
  String get settingsAiModelTestChat => '채팅 모델 테스트';

  @override
  String get settingsAiModelTestChatBusy => '테스트 중…';

  @override
  String settingsAiModelTestChatOk(String modelName, int latencyMs) {
    return '채팅 모델 OK — $modelName / $latencyMs ms';
  }

  @override
  String settingsAiModelTestChatFail(String error) {
    return '채팅 모델 실패: $error';
  }

  @override
  String settingsSaveFailed(String error) {
    return '저장 실패: $error';
  }

  @override
  String get settingsDefault => '(기본값)';

  @override
  String get settingsAiEngineIntro => '홈 노드가 어시스턴트 턴을 전달할 외부 에이전트를 선택하세요.';

  @override
  String get settingsExternalAgent => 'External agent';

  @override
  String get settingsWebhookUrl => 'Webhook URL';

  @override
  String get settingsHowToStart => '시작 방법';

  @override
  String get settingsBuiltIntoHome => '홈 노드에 내장';

  @override
  String get settingsNoExtProcess => '별도의 Ext Agent 프로세스가 필요하지 않습니다.';

  @override
  String get settingsBridgePort => 'Bridge 수신 포트';

  @override
  String get settingsBridgeEnabled => 'Bridge 사용';

  @override
  String get settingsBridgeHint => '어시스턴트 턴을 선택한 외부 에이전트로 전달합니다.';

  @override
  String get settingsOpenClawEnabled => 'OpenClaw 사용';

  @override
  String get settingsOpenClawHint =>
      '다음 노드 시작 시 내장 OpenClaw 게이트웨이(EnvoyAI)가 활성화됩니다.';

  @override
  String get settingsOpenClawUnavailable => 'OpenClaw 상태를 사용할 수 없음';

  @override
  String settingsOpenClawStatus(String state) {
    return 'OpenClaw $state';
  }

  @override
  String settingsExtAgentStatus(String state) {
    return 'Ext Agent $state';
  }

  @override
  String get settingsEnabled => '사용';

  @override
  String get settingsDisabled => '비활성';

  @override
  String get settingsAiEngineSaved => 'AI 엔진 저장됨';

  @override
  String get settingsNotConnectedNode => '홈 노드에 연결되지 않음';

  @override
  String settingsPiState(String state) {
    return '상태: $state';
  }

  @override
  String get settingsPiBuiltIn => '홈 컴퓨터의 코딩 도구';

  @override
  String get settingsPiLocalOnly =>
      'Envoy Harness는 Coding과 Ext Agent의 내장 엔진입니다. Pi는 홈에 Pi CLI를 설치했을 때만 선택적으로 사용할 수 있습니다.';

  @override
  String get settingsPiEnabled => 'Pi 활성화';

  @override
  String get settingsPiCodingBackend => '활성 엔진';

  @override
  String get settingsPiCodingBackendPi => 'Pi(선택 CLI)';

  @override
  String get settingsPiCodingBackendEh => 'envoy-harness (ACP)';

  @override
  String get settingsPiCodingBackendHint =>
      '코딩 채팅과 승인을 받는 엔진입니다. 다른 엔진 설정은 지워지지 않습니다.';

  @override
  String get settingsPiCodingBackendSaved => '활성 엔진이 업데이트되었습니다';

  @override
  String get settingsPiSectionTitle => 'Pi';

  @override
  String get settingsPiSectionHint => '홈에 Pi CLI가 있을 때 선택 — 활성화 및 모델 재정의';

  @override
  String get settingsEhSectionTitle => 'Envoy Harness';

  @override
  String get settingsEhSectionHint =>
      '코딩 채팅을 담당하며 Terminal에서도 항상 사용 가능 — 자동 실행(프로젝트 폴더는 Envoy 채팅)';

  @override
  String get settingsEhAutoRunPolicy => 'Envoy Harness 자동 실행';

  @override
  String get settingsEhAutoRunAlways => '항상 확인';

  @override
  String get settingsEhAutoRunSafe => '파괴적 작업만 확인';

  @override
  String get settingsEhAutoRunOff => '끔 — 항상 미리보기';

  @override
  String get settingsEhAutoRunNever => '묻지 않음(모두 자동 허용)';

  @override
  String get settingsEhAutoRunSaved => 'Envoy Harness 자동 실행이 업데이트되었습니다';

  @override
  String get settingsEhActiveBadge => '활성';

  @override
  String get settingsPiOverrideHint => 'Pi 모델 재정의(선택). 지우면 AI 모델 설정을 상속합니다.';

  @override
  String get settingsPiModelName => '모델 이름';

  @override
  String get settingsPiEndpoint => 'Endpoint';

  @override
  String get settingsPiLeaveBlankKey => '비워 두면 저장된 키 유지';

  @override
  String get settingsPiSaveOverride => '모델 재정의 저장';

  @override
  String get settingsPiClearOverride => '재정의 지우기(AI 모델 상속)';

  @override
  String get settingsPiModelSaved => 'Pi 모델 저장됨';

  @override
  String get settingsPiModelRequired => '모델 이름이 필요합니다';

  @override
  String get settingsPiInherits => 'Pi는 EnvoyMesh 모델 설정을 상속합니다';

  @override
  String settingsPiFailed(String error) {
    return '실패: $error';
  }

  @override
  String settingsPiClearFailed(String error) {
    return '지우기 실패: $error';
  }

  @override
  String settingsPiProviderCustom(String provider) {
    return '$provider(사용자 지정)';
  }

  @override
  String get aiEngineReadonlyHint =>
      '모바일에서는 두 블록 모두 읽기 전용입니다. 홈 노드(설정 → AI → AI 엔진)에서 구성하세요.';

  @override
  String get aiEngineBuiltInOpenClaw => '내장 OpenClaw';

  @override
  String get aiEngineExtBridge => 'External Agent Bridge';

  @override
  String get aiEngineModeBoth => '내장 + Ext';

  @override
  String get aiEngineModeBuiltIn => '내장만';

  @override
  String get aiEngineModeExt => 'Ext만';

  @override
  String get aiEngineModeNone => '없음';

  @override
  String get aiEngineRunning => '실행 중';

  @override
  String get aiEngineConfigured => '구성됨(실행 안 함)';

  @override
  String get aiEngineDisabled => '비활성';

  @override
  String get browserTitle => '브라우저';

  @override
  String get browserGo => '이동';

  @override
  String get browserBack => '뒤로';

  @override
  String get browserForward => '앞으로';

  @override
  String get browserReload => '새로고침';

  @override
  String get browserPairFirst => '홈 노드에 연결되지 않음 — 먼저 페어링하고 다시 연결하세요.';

  @override
  String get browserIntegrityFailed => '콘텐츠 무결성 검사 실패 — 렌더링 거부';

  @override
  String browserDecodeImageFailed(String error) {
    return '이미지 디코딩 실패: $error';
  }

  @override
  String get browserPhoto => '사진';

  @override
  String get browserPhotos => '사진';

  @override
  String get browserNoPhotos => '아직 사진이 없습니다.';

  @override
  String get browserHint => 'envoy:// URL을 입력해 본드된 연락처가 제공하는 콘텐츠를 탐색하세요.';

  @override
  String get extSwitchTitle => 'Ext Agent 전환';

  @override
  String extSwitchTooltip(String name) {
    return 'Ext Agent 전환 ($name)';
  }

  @override
  String extNotRunningChat(String name) {
    return '$name이(가) 실행 중이 아닙니다 — 채팅 전에 시작하세요.';
  }

  @override
  String extSwitchFailed(String error) {
    return '전환 실패: $error';
  }

  @override
  String extNotRunning(String name) {
    return '$name이(가) 실행 중이 아님';
  }

  @override
  String get extChecking => '확인 중…';

  @override
  String get extCheckAgain => '다시 확인';

  @override
  String get audioLoading => '오디오 로딩 중…';

  @override
  String get audioUnavailable => '오디오를 사용할 수 없음';

  @override
  String get audioVoiceNote => '음성 메모';

  @override
  String meLastAttempt(String time) {
    return '마지막 시도: $time';
  }

  @override
  String get meJustNow => '방금';

  @override
  String get mePublicIpLabel => '호스트(Tailscale, VPN 또는 공인 IP)';

  @override
  String get mePublicIpHint => '예: 100.64.1.2 또는 home.example.com';

  @override
  String get mePublicIpHelp =>
      '집 컴퓨터의 Tailscale/VPN IP 또는 도달 가능한 호스트명을 입력하세요.\nEnvoyGo는 WebSocket으로 host:port(기본 3030)에 연결합니다 — 휴대폰에서는 SSH를 쓰지 않습니다.\nLAN 다음, 릴레이 전에 시도합니다.';

  @override
  String get meNetworkDebug => '네트워크 디버그';

  @override
  String get meRunNetworkTests => '네트워크 테스트 실행';

  @override
  String get meTesting => '테스트 중…';

  @override
  String get meNetworkTestsHint => 'EnvoyGo가 페어링에 사용하는 모든 경로를 테스트합니다.';

  @override
  String get meSwitchNode => '노드 전환';

  @override
  String get chainsRecentTitle => '최근 팀 작업';

  @override
  String get chainsActiveTitle => '진행 중 팀 작업';

  @override
  String get chainsLoadFailed => '체인 불러오기 실패';

  @override
  String get chainsNoReports => '아직 보고서 없음';

  @override
  String get chainsEmptyHint =>
      '홈 노드에서 실행한 팀 작업이 여기에 표시됩니다.\n홈 노드 소셜 화면에서 팀 작업을 만드세요.';

  @override
  String get chainsNoActive => '홈 노드에 활성 체인이 없습니다.\n소셜 화면에서 시작하세요.';

  @override
  String get chainsReportGone => '이 보고서를 더 이상 사용할 수 없습니다';

  @override
  String get chainsReportGoneHint => '90일 GC 정책으로 제거되었을 수 있습니다.';

  @override
  String get chainsBackToRecent => '최근 팀 작업으로 돌아가기';

  @override
  String get chainsLoadReportFailed => '보고서 불러오기 실패';

  @override
  String get chainsSummary => '요약';

  @override
  String get chainsWorkers => '워커';

  @override
  String get chainsSubtasks => '하위 작업';

  @override
  String get chainsSynthesis => '합성';

  @override
  String get chainsDuration => '소요 시간';

  @override
  String get chainsManageOnSocial =>
      '플릿 설정·입찰·레시피는 홈 노드 Social UI에 있습니다. 취소·재조정·고정은 여기에서도 가능합니다.';

  @override
  String get chainsStartTemplatesSaved => '저장된 템플릿';

  @override
  String get chainsStartTemplatesBuiltin => '빠른 시작';

  @override
  String get chainsStartTitle => '팀 작업 시작';

  @override
  String get chainsStartFab => '새 팀 작업';

  @override
  String get chainsStartIntro =>
      '목표를 설명하세요. 홈 노드가 하위 작업을 계획하고 본드된 Agent Network 워커에 할당합니다.';

  @override
  String get chainsStartAssignmentMode => '할당 모드';

  @override
  String get chainsStartModeSkill => '기술 기준';

  @override
  String get chainsStartModeRole => '역할 기준';

  @override
  String get chainsStartModeSkillHint => '워커는 일치하는 기술로 순위가 매겨집니다.';

  @override
  String get chainsStartModeRoleHint => '각 단계는 역할(PM, 프로그래머 등)을 우선합니다.';

  @override
  String get chainsStartTeamStrategy => '팀 전략';

  @override
  String get chainsStartTeamStrategyHint => '이 작업의 워커 선택 방식.';

  @override
  String get chainsStrategyBalanced => '균형';

  @override
  String get chainsStrategyFastest => '가장 빠름';

  @override
  String get chainsStrategyCheapest => '가장 저렴';

  @override
  String get chainsStrategyHighestConfidence => '최고 신뢰도';

  @override
  String get chainsStrategyPrivacyLocal => '개인정보 보호(로컬)';

  @override
  String get chainsStrategyDiverseModel => '모델 다양성';

  @override
  String get chainsStartAvailLease => '리스 준비됨';

  @override
  String get chainsStartAvailLegacy => '레거시 준비됨';

  @override
  String chainsStartReliabilityPct(int pct) {
    return '신뢰도 $pct%';
  }

  @override
  String chainsStartReliabilitySparse(String level, int samples) {
    return '$level · $samples개 샘플';
  }

  @override
  String get chainsStartReliabilityFallbackExact => '이 워커의 기록';

  @override
  String get chainsStartReliabilityFallbackPeerRuntimeSkill => '이 워커의 유사 작업';

  @override
  String get chainsStartReliabilityFallbackPeerRuntime => '이 워커의 런타임';

  @override
  String get chainsStartReliabilityFallbackRuntimeSkill => '이 스킬이 있는 워커';

  @override
  String get chainsStartReliabilityFallbackPrior => '일반 사전 (아직 기록 없음)';

  @override
  String get chainsStartGoalLabel => '목표';

  @override
  String get chainsStartGoalHint => '팀이 무엇을 달성해야 하나요?';

  @override
  String chainsStartGoalTooShort(int min) {
    return '목표는 최소 $min자 이상이어야 합니다';
  }

  @override
  String get chainsStartAttachmentsLabel => '첨부 파일';

  @override
  String get chainsStartAttachmentsAdd => '파일 추가';

  @override
  String get chainsStartAttachmentsHint =>
      '팁: 파일마다 짧은 라벨(예: brief)을 달고 목표에 [brief]를 쓰면, 파일명이 길거나 애매해도 어떤 파일을 쓸지 알 수 있습니다.';

  @override
  String chainsStartAttachmentsMax(int max) {
    return '최대 $max개까지 첨부할 수 있습니다';
  }

  @override
  String chainsStartAttachmentTooLarge(String name, int maxMb) {
    return '$name이(가) 너무 큽니다(최대 $maxMb MB)';
  }

  @override
  String get chainsStartAttachmentUploading => '업로드 중…';

  @override
  String get chainsStartAttachmentFailed => '업로드 실패';

  @override
  String get chainsStartAttachmentLabel => '라벨';

  @override
  String get chainsStartAttachmentLabelHint => '예: brief, 매출 데이터';

  @override
  String get chainsStartAttachmentRemove => '첨부 제거';

  @override
  String get chainsStartPreview => '계획 미리보기';

  @override
  String get chainsStartPreviewing => '계획 중…';

  @override
  String get chainsStartPreviewFailed => '계획을 만들 수 없습니다';

  @override
  String get chainsStartNeedPreview => '시작하기 전에 계획을 미리 보세요';

  @override
  String get chainsStartPlanHeading => '계획';

  @override
  String get chainsStartNoSubtasks => '이 계획에 하위 작업이 없습니다.';

  @override
  String get chainsStartConfirm => '팀 작업 시작';

  @override
  String get chainsStartStarting => '시작 중…';

  @override
  String get chainsStartStarted => '팀 작업이 시작되었습니다';

  @override
  String get chainsStartFailed => '팀 작업을 시작할 수 없습니다';

  @override
  String get chainsStartNoWorkers =>
      '도달 가능한 Agent Network 워커가 없습니다. 먼저 홈 노드의 에이전트와 연락처를 본드하세요.';

  @override
  String get chainsTestNetworkTitle => '에이전트 네트워크 테스트';

  @override
  String get chainsTestNetworkHint => '이 노드의 에이전트 네트워크 경로에 대한 짧은 랩 테스트.';

  @override
  String get chainsTestNetworkRun => '테스트 실행';

  @override
  String get chainsTestNetworkRunning => '테스트 실행 중…';

  @override
  String get chainsTestNetworkFailed => '네트워크 테스트 실패.';

  @override
  String get chainsSpeculationReviewTitle => '결과가 일치하지 않음';

  @override
  String get chainsSpeculationReviewBody =>
      '두 팀원이 이 단계를 서로 다른 결과로 마쳤습니다. 아래에서 결과를 선택하거나 단계를 다시 배정하거나 자동으로 계속하세요.';

  @override
  String get chainsSpeculationReviewNonePass =>
      '어떤 결과도 검사를 통과하지 못했습니다. 최선의 시도를 선택하거나 단계를 다시 배정하거나 자동으로 계속하세요.';

  @override
  String get chainsSpeculationReviewDisagree =>
      '두 결과가 일치하지 않습니다. 결과를 선택하거나 단계를 다시 배정하거나 자동으로 계속하세요.';

  @override
  String get chainsSpeculationReviewPick => '이 결과 사용';

  @override
  String get chainsSpeculationReviewReassign => '단계 다시 배정';

  @override
  String get chainsSpeculationReviewAutoResolve => '자동으로 계속';

  @override
  String get chainsSpeculationReviewResolved => '선택이 저장되었습니다 — 작업을 계속합니다.';

  @override
  String get chainsSpeculationReviewFailed => '이 단계를 처리할 수 없습니다';

  @override
  String get chainsAssignerStrandedTitle => '배정자 오프라인';

  @override
  String get chainsAssignerStrandedBody =>
      '이 팀 작업을 실행하던 컴퓨터가 응답하지 않습니다. 작업을 취소하거나 이 홈에서 계속할 수 있습니다(같은 목표로 새 실행을 시작합니다).';

  @override
  String get chainsAssignerStrandedReclaim => '여기서 계속';

  @override
  String get chainsAssignerStrandedCancel => '작업 취소';

  @override
  String get chainsAssignerStrandedReclaimed => '이 홈에서 작업을 재개했습니다.';

  @override
  String get chainsAssignerStrandedRestarted =>
      '중간 스냅샷이 없습니다 — 이 홈에서 새 실행을 시작했습니다.';

  @override
  String get chainsAssignerStrandedCancelled => '팀 작업이 취소되었습니다.';

  @override
  String get chainsAssignerStrandedFailed => '이 작업을 업데이트할 수 없습니다';

  @override
  String get chainsSpeculationRolePrimary => '기본';

  @override
  String get chainsSpeculationRoleSpeculative => '백업 실행';

  @override
  String get chainsSpeculationRoleReplacement => '대체';

  @override
  String get chainsStepStatePending => '대기';

  @override
  String get chainsStepStateOffered => '제안됨';

  @override
  String get chainsStepStateAwarded => '배정됨';

  @override
  String get chainsStepStateRunning => '실행 중';

  @override
  String get chainsStepStateDone => '완료';

  @override
  String get chainsStepStateFailed => '실패';

  @override
  String get chainsStepStateCancelled => '취소됨';

  @override
  String get chainsWorkerEngineFailed =>
      '워커의 AI 엔진이 이 단계를 완료하지 못했습니다. 잠시 후 다시 시도하세요.';

  @override
  String get chainsReassignUnavailable => '이 홈 노드에서는 다시 배정할 수 없습니다';

  @override
  String get chainsAssignerAutoLabel => '가장 유능한 배정자 선택';

  @override
  String get chainsAssignerAutoHint =>
      '켜면 홈 노드가 이 작업을 계획하고 관리할 가장 강한 본드 피어를 선택합니다.';

  @override
  String get chainsSuggestedAssigner => '추천 배정자';

  @override
  String get chainsAssignerPeerLabel => '배정자';

  @override
  String get chainsAssignerPeerThisNode => '이 홈(기본)';

  @override
  String get chainsAssignerPeerHint => '선택 사항 — 이 홈 대신 본드된 피어에서 배정자를 실행합니다.';

  @override
  String get chainsIterationPreviewOwner => '여러 라운드 — 게시 전에 각 초안을 검토합니다.';

  @override
  String get chainsIterationPreviewAuto => '여러 라운드 — 배정자가 중단 시점을 결정합니다.';

  @override
  String get chainsSpeculationDualWorkersLabel => '중요 단계에서 두 워커 실행';

  @override
  String get chainsSpeculationDualWorkersHint =>
      '두 워커 결과가 다르면 홈이 자동으로 선택하거나 먼저 물어봅니다(홈 기본값 참조).';

  @override
  String get chainsStartReadinessTitle => '워커 준비하기';

  @override
  String get chainsStartReadinessJoinOff =>
      '홈 컴퓨터에서: 팀 작업 → 워커 관리 → 에이전트 네트워크 참여를 켜세요.';

  @override
  String get chainsStartReadinessBond =>
      '발견(Social 또는 이 휴대폰)에서 연락처를 본딩한 뒤, 상대에게도 에이전트 네트워크 참여를 요청하세요.';

  @override
  String get chainsStartReadinessRefresh =>
      'Social 팀 작업에서 워커 관리를 열고 카드를 새로고침한 다음, 여기서 다시 미리보기 하세요.';

  @override
  String get chainsStepsTitle => '작업 단계';

  @override
  String get chainsStepsWaitingOn => '대기 중:';

  @override
  String get chainsAttachmentHonesty =>
      '첨부 파일은 이 홈의 볼트에 저장됩니다. 워커가 배정되면 해당 입력 사본이 팀 작업 작업 공간으로 전달됩니다 — 라이브러리의 상시 미러가 아닙니다.';

  @override
  String get chainsDeliveryTitle => '입력 전달';

  @override
  String get chainsDeliveryRetry => '다시 시도';

  @override
  String get chainsDeliveryRetried => '입력 전달을 다시 시도했습니다';

  @override
  String get chainsDeliveryRetryFailed => '입력 전달을 다시 시도할 수 없습니다';

  @override
  String get chainsDeliveryPhasePending => '대기 중';

  @override
  String get chainsDeliveryPhaseTransferring => '전송 중';

  @override
  String get chainsDeliveryPhaseVerified => '전달됨';

  @override
  String get chainsDeliveryPhaseFailed => '실패';

  @override
  String get chainsInputDeliveryScope => '입력 전달';

  @override
  String get chainsInputDeliveryScopeReferenced => '참조만';

  @override
  String get chainsInputDeliveryScopeAll => '모든 첨부';

  @override
  String get chainsInputDeliveryScopeHint =>
      '「참조만」(기본)은 단계에서 [label]로 언급된 파일을 보냅니다. 일치가 없으면 모든 첨부를 보냅니다. 「모두」는 배정된 각 워커에게 모든 첨부를 보냅니다.';

  @override
  String get chainsIterationAskOwnerTitle => '게시 전 초안 검토';

  @override
  String get chainsIterationAskOwnerBody => '게시하려면 수락하거나, 추가 다듬기 라운드를 계속하세요.';

  @override
  String get chainsIterationAcceptDraft => '수락 및 게시';

  @override
  String get chainsIterationContinue => '계속 다듬기';

  @override
  String get chainsIterationAccepted => '초안 수락됨 — 게시 중';

  @override
  String get chainsIterationContinued => '다른 다듬기 라운드 시작';

  @override
  String get chainsIterationResolveFailed => '결정을 적용할 수 없습니다';

  @override
  String get chainsObservedTitle => '참여 중인 작업';

  @override
  String get chainsObservedHint => '읽기 전용 — 이 작업은 할당자만 관리할 수 있습니다.';

  @override
  String get chainsObservedReadOnly => '읽기 전용';

  @override
  String get chainsStartNeedWorkers =>
      '온라인 워커를 최소 1명 선택하거나, 추천 풀을 복원하려면 다시 미리 보세요.';

  @override
  String get chainsStartWorkersHint =>
      '계획의 온라인 워커. 원하지 않는 워커의 체크를 해제하세요. 모두 해제하면 시작이 차단됩니다 — 추천 풀을 재설정하려면 다시 미리 보세요.';

  @override
  String get chainsStartWorkersHeading => '워커';

  @override
  String get chainsStartNoSuggestedWorkers =>
      '제안된 워커가 아직 없습니다 — 시작 시 홈 노드의 검색 풀을 사용합니다.';

  @override
  String chainsStartWorkerMatches(int count) {
    return '$count개 단계 일치';
  }

  @override
  String get chainsStartWorkerOnline => '온라인';

  @override
  String get chainsStartWorkerRelay => '온라인(릴레이)';

  @override
  String get chainsStartWorkerOffline => '오프라인 / 알 수 없음';

  @override
  String get chainsActiveGone => '이 팀 작업은 더 이상 활성 상태가 아닙니다';

  @override
  String chainsBudgetLine(String spent, String max) {
    return '예산 $spent / $max USD';
  }

  @override
  String get chainsBudgetWarn => '예산 경고 — 예산 추가를 고려하세요.';

  @override
  String get chainsBudgetExceeded => '예산 초과 — 재조정 전까지 작업이 멈출 수 있습니다.';

  @override
  String chainsPartialCount(int count) {
    return '$count개의 부분 결과';
  }

  @override
  String get chainsCancelTitle => '팀 작업을 취소할까요?';

  @override
  String get chainsCancelBody => '워커에게 중단을 알립니다. 이미 수집된 부분 결과는 유지됩니다.';

  @override
  String get chainsCancelConfirm => '작업 취소';

  @override
  String get chainsCancelDone => '팀 작업이 취소되었습니다';

  @override
  String get chainsCancelReason => 'EnvoyGo에서 취소됨';

  @override
  String get chainsCancelStep => '단계 취소';

  @override
  String get chainsCancelStepTitle => '이 단계를 취소할까요?';

  @override
  String get chainsCancelStepBody =>
      '이 단계와 이에 의존하는 단계가 중지됩니다. 이미 수집된 부분 결과는 유지됩니다.';

  @override
  String get chainsCancelStepFailed => '이 단계를 취소할 수 없습니다';

  @override
  String get chainsReassignStep => '재배정';

  @override
  String get chainsStepCancelled => '단계가 취소됨';

  @override
  String get chainsStepReassigned => '단계가 재배정됨';

  @override
  String get chainsReassignFailed => '이 단계를 재배정할 수 없습니다';

  @override
  String get chainsCancelStepReason => 'EnvoyGo에서 단계 취소됨';

  @override
  String get chainsDetailCancelled => '이 작업은 취소되었습니다.';

  @override
  String get chainsDetailPublished => '이 작업이 완료되어 보고서를 게시했습니다.';

  @override
  String get chainsDetailRecovering => '복구 중';

  @override
  String chainsAttemptCount(int count) {
    return '시도: $count';
  }

  @override
  String get chainsExecutionDetails => '실행 세부정보';

  @override
  String chainsProvenanceSummaryLine(
    int attempts,
    String worker,
    String state,
  ) {
    return '$attempts회 · $worker · $state';
  }

  @override
  String chainsLastReason(String reason) {
    return '최근 이유: $reason';
  }

  @override
  String get chainsTechnicalDetails => '기술 세부정보';

  @override
  String get chainsProvenanceEmpty => '출처 데이터가 없습니다.';

  @override
  String get chainsProvenanceFailed => '출처를 불러오지 못했습니다.';

  @override
  String get chainsArtifactGraphTitle => '산출물 전달';

  @override
  String get chainsArtifactGraphEmpty => '이 단계의 중간 산출물이 없습니다.';

  @override
  String get chainsHomesTitle => '이 작업의 홈';

  @override
  String get chainsHomesAssigner => 'Assigner 홈';

  @override
  String get chainsHomesWorkers => '워커 홈';

  @override
  String get chainsHomesWatchingRemote => '다른 컴퓨터에서 실행 중 — 진행 상황이 여기에 표시됩니다.';

  @override
  String get chainsHomesThisHomeAssigner => '홈 노드가 Assigner입니다.';

  @override
  String get chainsRebalanceHeading => '예산 추가';

  @override
  String get chainsRebalanceHint => '비용 한도를 높이고 할당되지 않은 단계를 재시도합니다.';

  @override
  String get chainsRebalanceAmount => '추가 USD';

  @override
  String get chainsRebalanceAction => '추가 후 재시도';

  @override
  String get chainsRebalanceInvalidAmount => '양의 달러 금액을 입력하세요';

  @override
  String get chainsRebalanceDone => '예산이 업데이트되었습니다';

  @override
  String get chainsRebalanceFailed => '재조정할 수 없습니다';

  @override
  String get chainsPin => '보고서 고정';

  @override
  String get chainsUnpin => '보고서 고정 해제';

  @override
  String get chainsPinDone => '보고서가 고정되었습니다(90일 정리 후에도 유지)';

  @override
  String get chainsUnpinDone => '보고서 고정이 해제되었습니다';

  @override
  String chainsPublished(String date) {
    return '$date 게시됨';
  }

  @override
  String chainsChainId(String id) {
    return '체인 $id';
  }

  @override
  String get termNone => '터미널 세션 없음';

  @override
  String termAttachFailed(String error) {
    return '터미널 연결 실패: $error';
  }

  @override
  String get termCopied => '클립보드에 복사됨';

  @override
  String get termReconnecting => '다시 연결 중…';

  @override
  String get termCopyAll => '전체 출력 복사';

  @override
  String get termPaste => '붙여넣기';

  @override
  String get termCloseSession => '세션 닫기';

  @override
  String get chatImagePlaceholder => '[이미지]';

  @override
  String get chatsBotSyncing => '업데이트 동기화 중…';

  @override
  String get chatsBotSavedHint => '홈 노드에 저장됨. 준비되면 채팅하세요.';

  @override
  String get chatsBotNotFound => '홈 노드에서 봇을 찾을 수 없음';

  @override
  String get chatAiDisabledAskOwner => '가족 채팅용 AI 모델을 홈 소유자에게 요청하세요.';

  @override
  String get chatFamilyAttachNoThread => '여기에 첨부할 수 없습니다 — 가족 대화가 없습니다';

  @override
  String chatPhotoSendFailed(String error) {
    return '사진 전송 실패: $error';
  }

  @override
  String get chatMoreAttach => '첨부 추가';

  @override
  String get chatAttachPhoto => '사진';

  @override
  String get chatAttachFile => '파일';

  @override
  String get chatShareFromVault => '볼트에서 공유';

  @override
  String get chatNoVaultFilesToShare => '공유할 볼트 파일이 없습니다';

  @override
  String get chatAttachFilesAgent => '파일 첨부';

  @override
  String get chatUploading => '업로드 중…';

  @override
  String get chatSending => '보내는 중…';

  @override
  String chatFileTooLarge(String name, String maxMb) {
    return '$name: 파일이 너무 큽니다(최대 $maxMb MiB)';
  }

  @override
  String get chatAgentAttachOwnerOnly => '에이전트 채팅에 파일을 첨부할 수 있는 것은 노드 소유자뿐입니다.';

  @override
  String get chatAttachHomeFile => '홈 파일';

  @override
  String get chatAttachPhoneFile => '폰 파일';

  @override
  String pairingLoadProfilesFailed(String error) {
    return '기존 프로필을 불러올 수 없음: $error';
  }

  @override
  String pairingFailed(String error) {
    return '페어링 실패: $error';
  }

  @override
  String get pairingFailedHomeTimeout =>
      '페어링을 끝내지 못했습니다 — 홈 컴퓨터가 제때 응답하지 않았습니다. EnvoyAI를 열어 두고 온라인 상태로 유지한 뒤 새 QR을 스캔하세요.';

  @override
  String get pairingFailedHomeUnreachable =>
      '홈 컴퓨터에 연결할 수 없습니다. 홈과 같은 Wi‑Fi에 연결하거나, 홈 앱에 릴레이 연결이 표시될 때까지 기다린 뒤 새 QR을 스캔하세요.';

  @override
  String get pairingFailedTokenExpired =>
      '이 QR은 만료되었거나 유효하지 않습니다. 홈 소유자에게 새 페어링 QR을 요청하세요.';

  @override
  String get pairingInviteAlreadyUsed =>
      '이 초대 QR은 이미 사용되었습니다. 홈 소유자에게 가족 → 초대 QR 다시 표시를 요청한 뒤, 새 코드를 스캔하고 \'돌아왔어요\'에서 프로필(예: Dad)을 선택하세요.';

  @override
  String get pairingInProgressTitle => '홈 노드와 페어링 중';

  @override
  String pairingInProgressSubtitle(String owner) {
    return '$owner에 연결 중';
  }

  @override
  String pairingElapsed(String time) {
    return '경과 시간: $time';
  }

  @override
  String pairingHomeNodeLabel(String peer) {
    return '홈: $peer';
  }

  @override
  String get pairingStageInitial => '초기화 중';

  @override
  String get pairingStageInitialHint => '홈 노드와의 보안 채널을 설정하는 중입니다.';

  @override
  String get pairingStageConnecting => '홈 노드에 연결 중';

  @override
  String get pairingStageConnectingHint => '로컬 네트워크와 릴레이를 통해 홈 노드를 찾고 있습니다.';

  @override
  String get pairingStageHandshaking => '핸드셰이크 중';

  @override
  String get pairingStageHandshakingHint =>
      '키를 교환하는 중입니다 — 첫 연결에서는 시간이 조금 걸릴 수 있습니다.';

  @override
  String get pairingStageVerifying => '확인 중';

  @override
  String get pairingStageSlowHint =>
      '평소보다 오래 걸립니다. 홈 노드가 같은 Wi‑Fi에 있거나 인터넷에 연결되어 있는지 확인하세요.';

  @override
  String get pairingStageVerySlowHint =>
      '페어링이 예상보다 훨씬 오래 걸립니다. 두 기기가 모두 온라인인지 확인하고 취소 후 다시 시도하세요.';

  @override
  String get pairingCancel => '페어링 취소';

  @override
  String get pairingCancelConfirmTitle => '페어링을 취소할까요?';

  @override
  String get pairingCancelConfirmBody => '핸드셰이크가 중단됩니다. QR 코드에서 다시 시도할 수 있습니다.';

  @override
  String get commonKeepWaiting => '계속 기다리기';

  @override
  String get pairingDontCloseApp => '앱을 닫지 마세요 — 페어링은 백그라운드에서 계속 진행됩니다.';

  @override
  String get pairingNowLan => '로컬 네트워크에서 홈 노드에 연결하는 중…';

  @override
  String get pairingNowP2p => '보안 피어투피어 연결을 설정하는 중…';

  @override
  String get pairingNowRelay => '릴레이 서버를 통해 연결하는 중…';

  @override
  String get pairingStillWorking =>
      '아직 진행 중입니다 — 첫 연결은 1~2분이 걸릴 수 있습니다. 앱을 열어 둔 채로 기다려 주세요.';

  @override
  String get pairingTroubleTitle => '여전히 문제가 있나요?';

  @override
  String get pairingTroubleBody =>
      '홈 노드가 켜져 있고 온라인인지, 이 기기가 인터넷에 연결되어 있는지 확인하세요. 계속 실패하면 취소한 후 다시 시도하세요.';

  @override
  String get feedDefaultTitle => '피드 게시물';

  @override
  String get aiDraftSection => '초안 섹션';

  @override
  String aiDraftFailed(String reason) {
    return '초안을 만들 수 없음 ($reason)';
  }

  @override
  String authorAvatarNamed(String name) {
    return '아바타: $name';
  }

  @override
  String authorPhotoNamed(String name) {
    return '사진: $name';
  }

  @override
  String get peopleEnvoyUser => 'Envoy 사용자';

  @override
  String get commonEllipsis => '…';

  @override
  String get browserCached => '캐시됨';

  @override
  String get browserLoaded => '로드됨';

  @override
  String get browserNotPublished => '아직 게시되지 않음';

  @override
  String get browserNotFound => '콘텐츠를 찾을 수 없음';

  @override
  String get browserAccessDenied => '액세스 거부됨';

  @override
  String browserPdfLoaded(int chars) {
    return 'PDF 로드됨 ($chars base64 문자)';
  }

  @override
  String browserUnsupportedType(String mime) {
    return '지원하지 않는 유형: $mime';
  }

  @override
  String get browserInterests => '관심사';

  @override
  String get browserKnowledge => '지식';

  @override
  String get browserCapabilities => '기능';

  @override
  String get connTooltipP2p => '릴레이 홉을 통한 P2P 연결';

  @override
  String get connTooltipRelay => '릴레이 연결 — 홈에서 전화를 걸 수 있음';

  @override
  String connTooltipConnectedVia(String transport) {
    return '$transport(으)로 연결됨';
  }

  @override
  String get connBootstrap => '부트스트랩';

  @override
  String get settingsRunning => '실행 중';

  @override
  String get settingsNotRunning => '실행 중 아님';

  @override
  String get settingsModelIdHint => 'model-id';

  @override
  String get chainsSections => '섹션';

  @override
  String get chainsWorkerAllocations => '워커 할당';

  @override
  String chainsAwardedSummary(String status, int awarded, int total) {
    return '$status · $awarded/$total 수여됨';
  }

  @override
  String meAttemptN(int n) {
    return '$n번째 시도';
  }

  @override
  String meSecondsAgo(int n) {
    return '$n초 전';
  }

  @override
  String meMinutesAgo(int n) {
    return '$n분 전';
  }

  @override
  String meHoursAgo(int n) {
    return '$n시간 전';
  }

  @override
  String meDaysAgo(int n) {
    return '$n일 전';
  }

  @override
  String get termShowKeyboard => '키보드 표시';

  @override
  String get termHideKeyboard => '키보드 숨기기';

  @override
  String get termCopySelection => '선택 항목 복사';

  @override
  String get pairingImBackHint => '두 번째 휴대폰이면 이름을 탭하세요(다시 옴).';

  @override
  String connP2pDetail(String detail) {
    return 'P2P ($detail)';
  }

  @override
  String get meConnRefused => '연결 거부 / 차단됨';

  @override
  String get meTimeout5s => '시간 초과(5초)';

  @override
  String timeMinutesShort(int n) {
    return '$n분';
  }

  @override
  String timeHoursShort(int n) {
    return '$n시간';
  }

  @override
  String timeDaysShort(int n) {
    return '$n일';
  }

  @override
  String get termCtrlSticky => 'Ctrl 수정 키(고정)';

  @override
  String get termCtrlLetter => 'Ctrl + 문자';

  @override
  String get connStateConnected => '연결됨';

  @override
  String get connStateConnecting => '연결 중…';

  @override
  String get connStateDisconnected => '연결 끊김';

  @override
  String get connStateError => '오류';

  @override
  String get chatsDefaultGroup => '그룹';

  @override
  String get chatsDefaultFamilyGroup => '가족 그룹';

  @override
  String chatsTerminalTitle(String name) {
    return '터미널: $name';
  }

  @override
  String get chatsExtAgent => '외부 에이전트';

  @override
  String browserBytesCount(int count) {
    return '$count바이트';
  }

  @override
  String get commonYouName => '나';

  @override
  String get settingsAiModelEnvoyLocalStandby =>
      'Envoy Local이 홈 노드의 활성 제공자입니다. 탭하여 Local을 관리하거나, 아래에 클라우드 제공자를 대기 상태로 저장하세요.';

  @override
  String get settingsAiModelStrataInUse => 'Strata 사용 중';

  @override
  String get settingsAiModelStrataStandby =>
      'Strata(대형 로컬 모델)가 홈 컴퓨터의 활성 제공자입니다. 데스크톱 설정 → AI에서 관리하거나, 아래에 클라우드를 저장해 전환하세요.';

  @override
  String get settingsEnvoyLocalIntro =>
      '홈 컴퓨터에서 llama.cpp를 제어합니다. 모델은 거기에서 다운로드됩니다 — 이 폰에는 절대 다운로드되지 않습니다.';

  @override
  String get settingsEnvoyLocalStatusHeading => '상태';

  @override
  String get settingsEnvoyLocalInUse => '사용 중';

  @override
  String get settingsEnvoyLocalNotInUse => '사용하지 않음';

  @override
  String get settingsEnvoyLocalStatusDownloading => '다운로드 중…';

  @override
  String get settingsEnvoyLocalStatusDetecting => '감지 중…';

  @override
  String get settingsEnvoyLocalStatusExtracting => '추출 중…';

  @override
  String get settingsEnvoyLocalStatusStarting => '시작 중…';

  @override
  String get settingsEnvoyLocalStatusReady => '준비됨';

  @override
  String get settingsEnvoyLocalStatusError => '오류';

  @override
  String get settingsEnvoyLocalStatusDisabled => '비활성';

  @override
  String get settingsEnvoyLocalIdleTimeout =>
      'Envoy Local 작업이 60분 후 시간 초과되었습니다. 다운로드가 100% 근처에서 멈추면 중국 미러 또는 VPN을 시도한 후 재시도하세요 — 부분 다운로드는 재개됩니다.';

  @override
  String settingsEnvoyLocalRuntime(String status) {
    return '런타임: $status';
  }

  @override
  String settingsEnvoyLocalRuntimeVersion(String version) {
    return '버전: $version';
  }

  @override
  String settingsEnvoyLocalAccel(String accel) {
    return '가속기: $accel';
  }

  @override
  String settingsEnvoyLocalHardware(String summary) {
    return '이 머신: $summary';
  }

  @override
  String settingsEnvoyLocalActiveModel(String model) {
    return '모델: $model';
  }

  @override
  String settingsEnvoyLocalProgressBytes(String received, String total) {
    return '$received / $total MB';
  }

  @override
  String settingsEnvoyLocalProgressReceived(String received) {
    return '$received MB 다운로드됨';
  }

  @override
  String settingsEnvoyLocalLastError(String error) {
    return '마지막 오류: $error';
  }

  @override
  String get settingsEnvoyLocalDownloadRegion => '모델 다운로드 리전';

  @override
  String get settingsEnvoyLocalDownloadRegionHint =>
      '다운로드가 실패하면 중국 미러 또는 Global용 VPN을 시도하세요.';

  @override
  String settingsEnvoyLocalDownloadRegionEffective(String region) {
    return '사용 중: $region';
  }

  @override
  String get settingsEnvoyLocalRegionAuto => '자동(시간대 / 로케일)';

  @override
  String get settingsEnvoyLocalRegionCn => '중국(ModelScope → hf-mirror)';

  @override
  String get settingsEnvoyLocalRegionGlobal => '전역(Hugging Face)';

  @override
  String get settingsEnvoyLocalEnable => '다운로드 및 활성화';

  @override
  String get settingsEnvoyLocalEnabling => '다운로드 중…';

  @override
  String get settingsEnvoyLocalStart => 'Envoy Local 시작';

  @override
  String get settingsEnvoyLocalStarting => '시작 중…';

  @override
  String get settingsEnvoyLocalStop => 'Envoy Local 중지';

  @override
  String get settingsEnvoyLocalRestart => '재시작';

  @override
  String get settingsEnvoyLocalCancelDownload => '다운로드 취소';

  @override
  String get settingsEnvoyLocalStopHint =>
      '중지하면 저장된 클라우드/Ollama 제공자로 어시스턴트가 돌아갑니다.';

  @override
  String get settingsEnvoyLocalRecommended => '추천';

  @override
  String get settingsEnvoyLocalRecommendedBadge => '추천';

  @override
  String get settingsEnvoyLocalDownload => '다운로드';

  @override
  String get settingsEnvoyLocalInstalled => '설치된 모델';

  @override
  String get settingsEnvoyLocalInstalledHint =>
      '홈 노드에 다운로드됨. 어떤 모델을 활성화할지 선택하세요.';

  @override
  String get settingsEnvoyLocalNoInstalled => '아직 설치된 모델이 없습니다.';

  @override
  String get settingsEnvoyLocalSetActive => '활성으로 설정';

  @override
  String get settingsEnvoyLocalActiveBadge => '활성';

  @override
  String get settingsEnvoyLocalInstalledBadge => '설치됨';

  @override
  String get settingsEnvoyLocalCatalog => '카탈로그';

  @override
  String settingsEnvoyLocalHfError(String error) {
    return 'Hugging Face 검색을 사용할 수 없음: $error';
  }

  @override
  String get settingsEnvoyLocalRefresh => '새로고침';

  @override
  String get settingsEnvoyLocalPhoneNote =>
      '고급 서버 매개변수(컨텍스트 크기, GPU 레이어)는 홈 노드 소셜 화면에 남아 있습니다.';

  @override
  String get ehReviewTitle => '이 턴 검토';

  @override
  String get ehReviewUnavailable => '이 이전 턴에 대한 저장된 검토가 없습니다.';

  @override
  String get ehReviewFile => '파일';

  @override
  String get ehReviewOpenFile => '파일 열기';

  @override
  String get ehReviewDiffUnavailable => '이 파일의 텍스트 diff를 사용할 수 없습니다.';

  @override
  String get ehReviewOnly => '태스크 감지 · 검토 전용';

  @override
  String get ehRevertTitle => '이 턴을 되돌릴까요?';

  @override
  String get ehRevertBody => '파일이 턴 이전 내용으로 복원됩니다. 이후 편집은 보호되며 되돌리기가 중단됩니다.';

  @override
  String get ehRevertAction => '되돌리기';

  @override
  String get ehRevertComplete => '이 턴의 파일 변경이 되돌려졌습니다.';

  @override
  String get ehRevertUnavailable => '이 턴은 더 이상 안전하게 되돌릴 수 없습니다.';

  @override
  String ehRevertConflict(String files) {
    return '이후에 변경되어 되돌리기를 중단했습니다: $files';
  }

  @override
  String get ehSearchTranscript => '대화 검색';

  @override
  String get ehSearchClose => '검색 닫기';

  @override
  String get ehNoMatches => '일치하는 턴 없음';

  @override
  String get ehCopyTurn => '턴 복사';

  @override
  String get ehShareTurn => '턴 공유';

  @override
  String get ehReviewDiff => 'diff 검토';

  @override
  String get ehRevertThisTurn => '이 턴 되돌리기';

  @override
  String get ehReviewChanges => '변경 사항 검토';

  @override
  String get ehRevertAll => '모두 되돌리기';

  @override
  String ehChangesCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '이번 턴에서 파일 $count개 변경',
      one: '이번 턴에서 파일 1개 변경',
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
  String get ehChangesKeepAll => '모두 유지';

  @override
  String get ehChangesRevert => '모두 되돌리기';

  @override
  String get ehChangesHideList => '목록 숨기기';

  @override
  String get ehChangesShowList => '목록 표시';

  @override
  String get ehReviewKeepFile => '유지';

  @override
  String get ehReviewRevertFile => '되돌리기';

  @override
  String get ehReviewKeptAll => '변경 사항을 유지했습니다.';

  @override
  String ehReviewRevertedFile(String path) {
    return '$path 되돌림';
  }

  @override
  String get ehReviewAutoLabel => '자동 검토 기준 ≥';

  @override
  String get ehReviewAutoAlways => '항상';

  @override
  String ehQueueTitle(int count) {
    return '대기열 ($count)';
  }

  @override
  String get ehQueueClear => '비우기';

  @override
  String get ehQueueBusyHint => '보내면 다음에 대기';

  @override
  String get ehQueueFollowUpHint => '후속 요청 대기열에…';

  @override
  String get ehInjectTooltip => '끼워넣기(취소 후 전송)';

  @override
  String ehFilesChangedCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '파일 $count개 변경',
      one: '파일 1개 변경',
    );
    return '$_temp0';
  }

  @override
  String get ehEmptyReply =>
      'envoy-harness가 보이는 답변을 만들지 않았습니다. 메시지는 그대로입니다 — 다시 시도하거나 바꿔 말하세요.';

  @override
  String get ehConfigureModelHint => '설정 → AI에서 모델을 구성하세요.';

  @override
  String get ehReviewKeepFailed => '변경 사항을 유지하지 못했습니다.';

  @override
  String get ehReviewOpenGitDiff => 'Git diff 열기';

  @override
  String get ehDiffBefore => '이전';

  @override
  String get ehDiffAfter => '이후';

  @override
  String get ehPermsTooltip => '권한 정책';

  @override
  String get ehPermsSafe => '기본(안전한 자동 실행)';

  @override
  String get ehPermsAsk => '항상 묻기';

  @override
  String get ehPermsApprove => '항상 승인';

  @override
  String ehPermsSet(String mode) {
    return '권한 정책 → $mode.';
  }

  @override
  String get ehPermsNextTurn => ' 다음 턴부터 적용됩니다.';

  @override
  String ehPermsFailed(String error) {
    return '권한 정책을 설정하지 못했습니다: $error';
  }

  @override
  String get chainsStatusCancelled => '취소됨';

  @override
  String get chainsStatusPublished => '게시됨';

  @override
  String get chainsStatusRecovering => '복구 중…';

  @override
  String get chainsStatusSynthesizing => '종합 중';

  @override
  String get chainsStatusRunning => '실행 중';

  @override
  String get chainsStatusWaitingWorkers => '워커 대기';

  @override
  String get chainsStatusBidding => '입찰 중';

  @override
  String get chainsStatusAssigning => '할당 중';

  @override
  String get chainsStatusPlanning => '계획 중';

  @override
  String get ehWorking => '작업 중';

  @override
  String get ehCompleted => '완료';

  @override
  String get ehUpdate => '업데이트';

  @override
  String ehToolLabel(String name) {
    return '도구: $name';
  }

  @override
  String ehMatchCount(int count) {
    String _temp0 = intl.Intl.pluralLogic(
      count,
      locale: localeName,
      other: '일치 $count개',
      one: '일치 1개',
    );
    return '$_temp0';
  }

  @override
  String get termMore => '더보기…';

  @override
  String get termCompactContext => '컨텍스트 압축';

  @override
  String get termUpdatePlan => '계획 표시 또는 업데이트';

  @override
  String get termHarnessStatus => 'Harness 상태';

  @override
  String get termPiActions => 'Pi 작업';

  @override
  String get termHarnessActions => 'envoy-harness 작업';

  @override
  String get termPreviousCommand => '이전 명령';

  @override
  String get termNextCommand => '다음 명령';

  @override
  String get termCursorLeft => '커서를 왼쪽으로';

  @override
  String get termCursorRight => '커서를 오른쪽으로';

  @override
  String get termEnterKey => 'Enter 키';

  @override
  String get chainsCancelFailed => '팀 작업을 취소하지 못했습니다.';

  @override
  String get settingsUseForCodingChat => '코딩 채팅에 사용';

  @override
  String get settingsUseForCodingChatHint =>
      '사용 중단 — 코딩 채팅은 항상 Envoy Harness를 사용합니다.';

  @override
  String get welcomeSkip => '건너뛰기';

  @override
  String get welcomeNext => '다음';

  @override
  String get welcomeContinue => '계속';

  @override
  String get welcomeSlide1Title => 'EnvoyGo에 오신 것을 환영합니다';

  @override
  String get welcomeSlide1Body =>
      'EnvoyGo는 EnvoyMesh의 휴대폰 동반 앱입니다. 홈은 컴퓨터에 두고 채팅, 콘텐츠, 원격 접근을 사용하세요.';

  @override
  String get welcomeSlide2Title => 'EnvoyMesh가 당신의 홈입니다';

  @override
  String get welcomeSlide2Body =>
      'Mac 또는 Windows PC에 EnvoyMesh를 설치하세요. 그 컴퓨터가 개인 홈 노드입니다 — 신원, 유대, AI는 당신 곁에 남습니다.';

  @override
  String get welcomeSlide3Title => 'QR로 페어링';

  @override
  String get welcomeSlide3Body =>
      '컴퓨터에서 EnvoyMesh를 열고 페어링 QR을 표시하세요. EnvoyGo에서는 나 → 페어링으로 스캔합니다. 가족 초대도 같습니다.';

  @override
  String get welcomeSlide4Title => '휴대폰 준비, 홈이 뒷받침';

  @override
  String get welcomeSlide4Body =>
      '페어링 후 홈 채팅, 피드, 블로그, 마켓을 씁니다. 페어링 없이도 이 휴대폰 메시에서 탐색과 채팅이 가능합니다.';

  @override
  String get welcomeSlideRequiredTitle => '페어링이 필요합니다';

  @override
  String get welcomeSlideRequiredBody =>
      'EnvoyGo에는 EnvoyMesh가 실행되는 컴퓨터가 필요합니다. 채팅, 콘텐츠, 파일, 터미널, AI가 모두 그 컴퓨터에서 실행됩니다 — 계속하려면 컴퓨터와 페어링하세요.';

  @override
  String get setupGuidePairRequiredTitle => '페어링하고 계속';

  @override
  String get setupGuidePairRequiredBody =>
      'EnvoyGo는 컴퓨터의 휴대용 동반 앱입니다. 페어링된 컴퓨터가 없으면 여기에 표시할 내용이 없습니다.';

  @override
  String get setupGuideTitle => 'EnvoyGo 사용 방법';

  @override
  String get onboardingProfileTitle => '프로필 설정';

  @override
  String get onboardingProfileLede =>
      '이름과 관심사는 다른 사람이 나를 찾는 방법입니다 — 근처에서도, 인터넷에서도. 언제든 Me → 프로필 편집에서 변경할 수 있습니다.';

  @override
  String get onboardingProfileInterestsHint =>
      '관심사를 몇 개 추가하세요 — 다른 사람이 이 항목으로 검색합니다.';

  @override
  String get onboardingProfileSkipHint =>
      '건너뛸 수 있습니다. 관심사를 추가하기 전까지 다른 사람은 주제가 아니라 네트워크 주소로만 이 휴대폰을 찾을 수 있습니다.';

  @override
  String get onboardingProfileNameRequired => '표시 이름을 입력하거나 건너뛰세요.';

  @override
  String get setupGuideIntro =>
      'EnvoyGo는 컴퓨터의 EnvoyMesh와 통신합니다. 한 번 페어링하면 휴대폰에서 소셜, 터미널, 지식을 사용할 수 있습니다.';

  @override
  String get setupGuideStep1Title => '컴퓨터 준비하기';

  @override
  String get setupGuideStep1Body =>
      '같은 네트워크(또는 릴레이로 도달 가능)의 Mac 또는 Windows PC가 필요합니다. 그것이 EnvoyMesh 홈 노드가 됩니다.';

  @override
  String get setupGuideStep2Title => 'EnvoyMesh 다운로드 및 설치';

  @override
  String get setupGuideStep2Body =>
      'EnvoyMesh 다운로드 페이지(GitHub 및 중국 미러)를 연 뒤, 그 컴퓨터에 설치하고 여세요.';

  @override
  String get setupGuideDownloadCta => 'EnvoyMesh 다운로드 열기';

  @override
  String get setupGuideStep3Title => '페어링 QR 표시';

  @override
  String get setupGuideStep3Body =>
      '데스크톱 EnvoyMesh에서 페어링(또는 가족 초대)을 열고 QR을 화면에 유지하세요.';

  @override
  String get setupGuideStep4Title => 'EnvoyGo로 스캔';

  @override
  String get setupGuideStep4Body =>
      '이 앱에서 나 → 페어링(또는 아래 페어링). 카메라를 허용한 뒤 QR을 스캔하세요. envoy:// 링크를 붙여넣을 수도 있습니다.';

  @override
  String get setupGuideStep5Title => '연결되었습니다';

  @override
  String get setupGuideStep5Body =>
      '페어링이 끝나면 소셜에 홈 채팅과 콘텐츠가 표시됩니다. 홈 노드가 온라인이면 구름 아이콘이 연결됨으로 바뀝니다.';

  @override
  String get setupGuidePhoneOnlyTitle => '홈 없이 EnvoyGo 사용';

  @override
  String get setupGuidePhoneOnlyBody =>
      '휴대폰 채팅과 탐색을 위해 소셜을 열 수 있습니다. EnvoyMesh를 설치한 뒤 나에서 언제든 페어링하세요.';

  @override
  String get setupGuideNoHomeTitle => '나중에 페어링해도 됩니다';

  @override
  String get setupGuideNoHomeBody =>
      '지금 계속하고 나 → 페어링에서 언제든 페어링할 수 있습니다. 채팅, 콘텐츠, 파일, 터미널, AI는 모두 컴퓨터에서 실행되므로 해당 화면은 먼저 페어링을 요청합니다.';

  @override
  String get setupGuidePairCta => '지금 페어링';

  @override
  String get setupGuidePairLaterCta => '나중에 페어링';

  @override
  String get setupGuideSkipCta => '먼저 둘러보기';

  @override
  String get setupGuideDoneCta => '알겠습니다';

  @override
  String get homeConnectionSheetTitle => '홈 연결';

  @override
  String homeConnectionStatusConnected(String name, String status) {
    return '$name에 연결됨 · $status';
  }

  @override
  String get phoneMeshSheetTitle => '이 휴대폰';

  @override
  String get phoneMeshStatusConnected => '연결됨';

  @override
  String get phoneMeshStatusConnecting => '연결 중…';

  @override
  String get phoneMeshStatusError => '오류';

  @override
  String get phoneMeshStatusOffline => '준비 안 됨';

  @override
  String get phoneMeshDescConnected =>
      '휴대폰 메시가 실행 중입니다. 홈 없이도 이 휴대폰에서 채팅하고 탐색할 수 있습니다.';

  @override
  String get phoneMeshDescConnectedDiscovering =>
      '휴대폰 메시가 실행 중이며 광고 중이라 다른 사람이 이 휴대폰의 당신을 찾을 수 있습니다.';

  @override
  String get phoneMeshDescConnecting => '휴대폰 메시를 시작하는 중… 잠시만 기다려 주세요.';

  @override
  String get phoneMeshDescOffline => '휴대폰 메시가 아직 준비되지 않았습니다.';

  @override
  String get phoneMeshRetryNow => '지금 다시 시도';

  @override
  String get phoneMeshLanHint =>
      '같은 Wi‑Fi 근처 검색이 꺼져 있습니다 — iPhone에서는 설정 → EnvoyGo에서 \'로컬 네트워크\'를 허용하세요. 인터넷 검색은 계속 작동합니다.';

  @override
  String get phoneMeshDescErrorGeneric =>
      '휴대폰 메시에 문제가 있습니다. 소셜을 나갔다가 다시 들어오거나 앱을 다시 시작하세요.';

  @override
  String phoneMeshDescError(String error) {
    return '휴대폰 메시 오류: $error';
  }

  @override
  String get envoyAiConversations => '대화';

  @override
  String get envoyAiMainConversation => '기본 대화';

  @override
  String envoyAiNewIn(String name) {
    return '$name에 새 메시지가 있습니다';
  }

  @override
  String get envoyAiOpenConversation => '열기';

  @override
  String get envoyAiNewConversation => '새 대화';

  @override
  String get envoyAiUntitled => '제목 없는 대화';

  @override
  String get envoyAiRename => '이름 바꾸기';

  @override
  String get envoyAiDeleteConversation => '이 대화를 삭제할까요?';

  @override
  String get envoyAiDeleteConversationBody => '메시지와 일정도 함께 삭제됩니다.';

  @override
  String get envoyAiSearching => '정보를 찾는 중…';

  @override
  String get envoyAiFiles => '파일 작업 중…';

  @override
  String get envoyAiBrowsing => '웹을 탐색하는 중…';

  @override
  String get envoyAiWorking => '작업하는 중…';

  @override
  String get envoyAiWriting => '작성하는 중…';

  @override
  String get envoyAiStop => '중지';

  @override
  String get envoyAiStopping => '중지하는 중…';

  @override
  String get envoyAiStopped => '중지됨';

  @override
  String get envoyAiApprovalClosed => '이미 처리되었거나 만료되었습니다';

  @override
  String get envoyAiApprovalFailed => '완료하지 못했습니다. 다시 시도하세요.';

  @override
  String get envoyAiFileFailed => '이 파일을 열 수 없습니다.';

  @override
  String get envoyAiSchedules => '일정';

  @override
  String get envoyAiSchedulesDesc =>
      '알림을 받거나 정해진 시간에 EnvoyAI가 일을 처리하게 하세요. 컴퓨터가 켜져 있어야 합니다.';

  @override
  String get envoyAiNoSchedules => '아직 예약된 일정이 없습니다.';

  @override
  String get envoyAiReminder => '알림';

  @override
  String get envoyAiTask => 'EnvoyAI 작업';

  @override
  String get envoyAiKind => '종류';

  @override
  String get envoyAiReminderText => '무엇을 알려 드릴까요?';

  @override
  String get envoyAiTaskText => 'EnvoyAI가 무엇을 할까요?';

  @override
  String get envoyAiWhen => '시간';

  @override
  String get envoyAiRepeat => '반복';

  @override
  String get envoyAiOnce => '한 번';

  @override
  String get envoyAiDaily => '매일';

  @override
  String get envoyAiWeekdays => '평일';

  @override
  String get envoyAiWeekly => '매주';

  @override
  String get envoyAiCustom => '반복됨';

  @override
  String envoyAiNextRun(String time) {
    return '다음: $time';
  }

  @override
  String get envoyAiAddSchedule => '일정 추가';

  @override
  String get envoyAiFutureTime => '미래의 시간을 선택하세요.';

  @override
  String get envoyAiFailed => '문제가 발생했습니다. 다시 시도하세요.';

  @override
  String get envoyAiThinking => '생각하는 중…';

  @override
  String get envoyAiApprove => '승인';

  @override
  String get envoyAiReject => '거절';

  @override
  String get envoyAiApproved => '승인됨';

  @override
  String get envoyAiRejected => '거절됨';

  @override
  String get envoyAiSources => '출처';

  @override
  String get envoyAiApprovalExpired => '만료됨';

  @override
  String get envoyAiApprovalRetry => '실행하지 못했습니다. 연결을 확인하고 다시 시도하세요.';

  @override
  String get envoyAiShowMore => '더 보기';

  @override
  String get envoyAiShowLess => '접기';

  @override
  String get envoyAiYes => '예';

  @override
  String get envoyAiActChatSend => '메시지 보내기';

  @override
  String get envoyAiActShareSend => '파일 공유';

  @override
  String get envoyAiActNoteCreate => '노트 만들기';

  @override
  String get envoyAiActObsidian => '노트를 Obsidian으로 내보내기';

  @override
  String get envoyAiActNotesMcp => '연결된 도구로 노트 보내기';

  @override
  String get envoyAiActIpfs => 'IPFS에 파일 게시';

  @override
  String get envoyAiActRevoke => '에이전트 접근 권한 해제';

  @override
  String get envoyAiActTaskCancel => '작업 취소';

  @override
  String get envoyAiActAutopilot => '새 친구 찾기';

  @override
  String get envoyAiActOther => 'EnvoyAI가 승인을 요청합니다';

  @override
  String get envoyAiFTo => '받는 사람';

  @override
  String get envoyAiFMessage => '메시지';

  @override
  String get envoyAiFFile => '파일';

  @override
  String get envoyAiFFiles => '파일';

  @override
  String get envoyAiFContent => '내용';

  @override
  String get envoyAiFFolder => '폴더';

  @override
  String get envoyAiFVisibility => '볼 수 있는 사람';

  @override
  String get envoyAiFObsidian => 'Obsidian으로도 내보내기';

  @override
  String get envoyAiFMcp => '연결된 도구로도 보내기';

  @override
  String get envoyAiFDestination => '대상';

  @override
  String get envoyAiFReason => '이유';

  @override
  String get envoyAiFNote => '메모';

  @override
  String get envoyAiFMaxReplies => '최대 응답 수';

  @override
  String get envoyAiFAgent => '에이전트';

  @override
  String get envoyAiFTask => '작업';

  @override
  String get envoyAiFMode => '모드';

  @override
  String get envoyAiVPublic => '모든 사람';

  @override
  String get envoyAiVFriends => '친구';

  @override
  String get envoyAiVPrivate => '나만';

  @override
  String get envoyAiPostIn => '보낼 대화';

  @override
  String get envoyAiEditSchedule => '일정 편집';

  @override
  String get envoyAiDeleteSchedule => '이 일정을 삭제할까요?';

  @override
  String envoyAiUnread(int count) {
    return '새 메시지: $count';
  }

  @override
  String get envoyAiErrTooManyConversations => '대화가 너무 많습니다. 먼저 오래된 대화를 삭제하세요.';

  @override
  String get envoyAiErrConversationGone => '이 대화는 더 이상 존재하지 않습니다.';

  @override
  String get envoyAiErrTooManySchedules => '일정이 너무 많습니다. 먼저 오래된 일정을 삭제하세요.';

  @override
  String get envoyAiErrScheduleGone => '이 일정은 더 이상 존재하지 않습니다.';

  @override
  String get envoyAiErrOwnerOnly => '이 홈의 소유자만 할 수 있습니다.';

  @override
  String get envoyAiApprovals => '승인 요청';

  @override
  String get envoyAiNoApprovals => '승인할 항목이 없습니다.';

  @override
  String get envoyAiBackToMain => '기본 대화로 돌아가기';

  @override
  String get envoyAiNoPreview =>
      '이 파일은 여기서 미리 볼 수 없습니다. 저장하거나 공유하여 다른 앱에서 여세요.';

  @override
  String get envoyAiSaved => '파일을 저장했습니다';

  @override
  String get envoyAiUpdateDesktop => '여기서 승인을 확인하려면 컴퓨터의 EnvoyMesh를 업데이트하세요.';

  @override
  String get envoyAiPlay => '재생';

  @override
  String get envoyAiPause => '일시정지';
}
