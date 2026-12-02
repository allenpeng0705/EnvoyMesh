/**
 * One-click "Help me meet people" autonomy posture.
 * Enables Trust mode + friend autopilot on a daily schedule (social proxy
 * remains off so the simpler broadcast_search path runs).
 */

export type MeetPeoplePresetPatch = {
  trustModeEnabled: true;
  friendAutopilotEnabled: true;
  friendAutopilotIntervalHours: 24;
  autonomousKillSwitch: false;
};

export function meetPeoplePresetPatch(): MeetPeoplePresetPatch {
  return {
    trustModeEnabled: true,
    friendAutopilotEnabled: true,
    friendAutopilotIntervalHours: 24,
    autonomousKillSwitch: false,
  };
}
