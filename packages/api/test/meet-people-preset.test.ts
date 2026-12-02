import { describe, expect, it } from "vitest";
import { meetPeoplePresetPatch } from "../src/meet-people-preset.js";

describe("meetPeoplePresetPatch", () => {
  it("enables trust mode + daily friend autopilot and clears kill switch", () => {
    expect(meetPeoplePresetPatch()).toEqual({
      trustModeEnabled: true,
      friendAutopilotEnabled: true,
      friendAutopilotIntervalHours: 24,
      autonomousKillSwitch: false,
    });
  });
});
