/**
 * @vitest-environment jsdom
 *
 * Settings → Network "Help me meet people" button: click applies
 * `meetPeoplePresetPatch()` via updateNodeConfig and toasts success.
 */
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { meetPeoplePresetPatch } from "@envoymesh/api";
import { MeetPeoplePresetButton } from "../../src/components/views/SettingsNodeTab.js";
import { I18nTestProvider } from "../../src/context/I18nContext.js";

describe("MeetPeoplePresetButton", () => {
  const updateNodeConfig = vi.fn();
  const showToast = vi.fn();

  beforeEach(() => {
    updateNodeConfig.mockReset();
    showToast.mockReset();
    updateNodeConfig.mockResolvedValue(undefined);
  });
  afterEach(() => cleanup());

  function renderButton() {
    return render(
      <I18nTestProvider locale="en">
        <MeetPeoplePresetButton updateNodeConfig={updateNodeConfig} showToast={showToast} />
      </I18nTestProvider>,
    );
  }

  it("click applies meetPeoplePresetPatch and shows success toast", async () => {
    renderButton();
    fireEvent.click(screen.getByTestId("meet-people-preset"));
    await waitFor(() => {
      expect(updateNodeConfig).toHaveBeenCalledTimes(1);
    });
    expect(updateNodeConfig).toHaveBeenCalledWith(meetPeoplePresetPatch());
    await waitFor(() => {
      expect(showToast).toHaveBeenCalledWith(
        expect.stringMatching(/meet people|Trust mode/i),
        "success",
      );
    });
  });

  it("surfaces update failures via error toast", async () => {
    updateNodeConfig.mockRejectedValueOnce(new Error("config write failed"));
    renderButton();
    fireEvent.click(screen.getByTestId("meet-people-preset"));
    await waitFor(() => {
      expect(showToast).toHaveBeenCalledWith("config write failed", "error");
    });
  });
});
