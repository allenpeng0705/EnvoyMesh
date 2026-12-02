/**
 * @vitest-environment jsdom
 *
 * E2E (UI): New Team job empty-worker path shows Office LAN + invite CTAs.
 *
 * Run: `RUN_E2E=1 npx vitest run apps/social/test/e2e/agent-network-no-workers-e2e.test.tsx`
 */
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { I18nTestProvider } from "../../src/context/I18nContext.js";
import { partialNodeService } from "../helpers/node-service-mock.js";

const mocks = vi.hoisted(() => {
  const chainPreviewGoal = vi.fn();
  const chainStartFromGoal = vi.fn();
  const chainSaveRecipe = vi.fn();
  const chainGetDefaults = vi.fn();
  const createCompanyInvite = vi.fn();
  const showToast = vi.fn();
  return {
    chainPreviewGoal,
    chainStartFromGoal,
    chainSaveRecipe,
    chainGetDefaults,
    createCompanyInvite,
    showToast,
    nodeService: {
      chainPreviewGoal,
      chainStartFromGoal,
      chainSaveRecipe,
      chainGetDefaults,
      createCompanyInvite,
    },
  };
});

vi.mock("../../src/hooks/useNodeService.js", () => ({
  useNodeService: () => partialNodeService(mocks.nodeService),
}));

vi.mock("../../src/hooks/useToast.js", () => ({
  useToast: () => ({ showToast: mocks.showToast, toasts: [] }),
  useToastOptional: () => ({ showToast: mocks.showToast }),
  ToastProvider: ({ children }: { children: React.ReactNode }) => children,
}));

afterEach(() => {
  cleanup();
});

beforeEach(() => {
  mocks.chainPreviewGoal.mockReset();
  mocks.chainStartFromGoal.mockReset();
  mocks.chainSaveRecipe.mockReset();
  mocks.chainGetDefaults.mockReset();
  mocks.createCompanyInvite.mockReset();
  mocks.showToast.mockReset();
  mocks.chainGetDefaults.mockResolvedValue({
    defaults: { awardMode: "direct", showCostUi: false, iterationMaxRounds: 1 },
  });
  mocks.createCompanyInvite.mockResolvedValue({
    invite: { inviteId: "inv_e2e" },
    uri: "envoy://invite?token=e2e-worker",
  });
  Object.assign(navigator, {
    clipboard: { writeText: vi.fn().mockResolvedValue(undefined) },
  });
});

describe("E2E Team jobs no_workers onboarding", () => {
  it("skipPreview empty pool shows Office LAN CTA and copies worker invite", async () => {
    const { ChainStartDialog } = await import("../../src/components/ChainStartDialog.js");
    const onClose = vi.fn();
    const onOpenManageWorkers = vi.fn();
    const onOpenDiscover = vi.fn();

    render(
      <I18nTestProvider locale="en">
        <ChainStartDialog
          goal="Draft a joint report"
          onClose={onClose}
          onOpenManageWorkers={onOpenManageWorkers}
          onOpenDiscover={onOpenDiscover}
          localJoinEnabled={true}
          engineReady={true}
          bondedPeerCount={0}
          workerCandidates={[]}
        />
      </I18nTestProvider>,
    );

    await waitFor(() => {
      expect(screen.getByTestId("chain-start-no-workers")).toBeTruthy();
      expect(screen.getByTestId("chain-start-office-lan-cta")).toBeTruthy();
      expect(screen.getByTestId("chain-start-copy-invite")).toBeTruthy();
    });

    fireEvent.click(screen.getByTestId("chain-start-copy-invite"));
    await waitFor(() => {
      expect(mocks.createCompanyInvite).toHaveBeenCalled();
      expect(navigator.clipboard.writeText).toHaveBeenCalledWith(
        "envoy://invite?token=e2e-worker",
      );
    });

    fireEvent.click(screen.getByTestId("chain-start-office-lan-cta"));
    expect(onClose).toHaveBeenCalled();
    expect(onOpenManageWorkers).toHaveBeenCalled();
  });
});
