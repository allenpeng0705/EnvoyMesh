/** @vitest-environment jsdom */
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, screen, waitFor } from "@testing-library/react";
import type {
  EnvoyLocalStrataCatalogEntry,
  EnvoyLocalStrataStatus,
} from "@envoymesh/api";
import { partialNodeService } from "../helpers/node-service-mock.js";
import { renderWithI18n } from "../helpers/render-with-i18n.js";
import { StrataSettingsCard } from "../../src/components/views/settings/StrataSettingsCard.js";

const mocks = vi.hoisted(() => ({
  getEnvoyLocalStrataStatus: vi.fn(),
  listEnvoyLocalStrataCatalog: vi.fn(),
  installEnvoyLocalStrata: vi.fn(),
  downloadEnvoyLocalStrataModel: vi.fn(),
  uninstallEnvoyLocalStrataModel: vi.fn(),
  startEnvoyLocalStrata: vi.fn(),
  stopEnvoyLocalStrata: vi.fn(),
  cancelEnvoyLocalStrataDownload: vi.fn(),
  registerEnvoyLocalStrataProvider: vi.fn(),
  setEnvoyLocalStrataDownloadRegion: vi.fn(),
}));

vi.mock("../../src/hooks/useNodeService.js", () => ({
  useNodeService: () =>
    partialNodeService({
      getEnvoyLocalStrataStatus: mocks.getEnvoyLocalStrataStatus,
      listEnvoyLocalStrataCatalog: mocks.listEnvoyLocalStrataCatalog,
      installEnvoyLocalStrata: mocks.installEnvoyLocalStrata,
      downloadEnvoyLocalStrataModel: mocks.downloadEnvoyLocalStrataModel,
      uninstallEnvoyLocalStrataModel: mocks.uninstallEnvoyLocalStrataModel,
      startEnvoyLocalStrata: mocks.startEnvoyLocalStrata,
      stopEnvoyLocalStrata: mocks.stopEnvoyLocalStrata,
      cancelEnvoyLocalStrataDownload: mocks.cancelEnvoyLocalStrataDownload,
      registerEnvoyLocalStrataProvider: mocks.registerEnvoyLocalStrataProvider,
      setEnvoyLocalStrataDownloadRegion: mocks.setEnvoyLocalStrataDownloadRegion,
    }),
}));

function baseStatus(over: Partial<EnvoyLocalStrataStatus> = {}): EnvoyLocalStrataStatus {
  return {
    enabled: true,
    platformSupported: true,
    cliInstalled: true,
    running: false,
    sleeping: false,
    borrowed: false,
    phase: "idle",
    port: 18792,
    endpoint: "http://127.0.0.1:18792/v1",
    activeFamilyId: "qwen3-32b",
    hardwareSummary: "Metal · 36 GB unified",
    providerSelected: false,
    downloadRegion: "global",
    downloadRegionPreference: "auto",
    ...over,
  };
}

const CATALOG: EnvoyLocalStrataCatalogEntry[] = [
  {
    id: "qwen3-32b",
    family: "qwen3",
    model: "32b",
    label: "Qwen 3 32B",
    description: "Strong general model.",
    approxBytes: 20_000_000_000,
    minEffectiveMemoryBytes: 24_000_000_000,
    tags: [],
    fit: "fits",
  },
  {
    id: "glm-huge",
    family: "glm",
    label: "GLM Huge",
    description: "Too large for this machine.",
    approxBytes: 60_000_000_000,
    minEffectiveMemoryBytes: 80_000_000_000,
    tags: [],
    fit: "does-not-fit",
  },
];

beforeEach(() => {
  for (const m of Object.values(mocks)) m.mockReset();
  mocks.getEnvoyLocalStrataStatus.mockResolvedValue(baseStatus());
  mocks.listEnvoyLocalStrataCatalog.mockResolvedValue({
    families: CATALOG,
    hardwareSummary: "Metal · 36 GB unified",
  });
  mocks.installEnvoyLocalStrata.mockResolvedValue(baseStatus());
  mocks.downloadEnvoyLocalStrataModel.mockResolvedValue(baseStatus({ phase: "downloading-model" }));
  mocks.uninstallEnvoyLocalStrataModel.mockResolvedValue(baseStatus());
  mocks.startEnvoyLocalStrata.mockResolvedValue(baseStatus({ running: true, phase: "starting" }));
  mocks.stopEnvoyLocalStrata.mockResolvedValue(baseStatus());
  mocks.registerEnvoyLocalStrataProvider.mockResolvedValue(
    baseStatus({ running: true, providerSelected: true }),
  );
  mocks.setEnvoyLocalStrataDownloadRegion.mockResolvedValue(
    baseStatus({ downloadRegionPreference: "cn", downloadRegion: "cn" }),
  );
});

afterEach(() => {
  cleanup();
});

describe("StrataSettingsCard", () => {
  it("renders heading, status badge, and fit badges for fitting models", async () => {
    renderWithI18n(<StrataSettingsCard />);
    await waitFor(() => screen.getByTestId("strata-settings-card"));
    await waitFor(() => screen.getByTestId("strata-family-qwen3-32b"));
    expect(screen.getByTestId("strata-status-badge").textContent).toBe("Off");
    expect(screen.getByTestId("strata-fit-qwen3-32b").textContent).toBe("Fits");
    // does-not-fit entry stays hidden until the checkbox is toggled
    expect(screen.queryByTestId("strata-family-glm-huge")).toBeNull();
  });

  it("reveals too-big models after the checkbox toggle", async () => {
    renderWithI18n(<StrataSettingsCard />);
    await waitFor(() => screen.getByTestId("strata-family-qwen3-32b"));
    fireEvent.click(screen.getByTestId("strata-show-too-big"));
    await waitFor(() => screen.getByTestId("strata-family-glm-huge"));
    expect(screen.getByTestId("strata-fit-glm-huge").textContent).toBe("Too big");
  });

  it("shows the unsupported hint instead of actions on unsupported platforms", async () => {
    mocks.getEnvoyLocalStrataStatus.mockResolvedValue(
      baseStatus({ platformSupported: false, cliInstalled: false }),
    );
    renderWithI18n(<StrataSettingsCard />);
    await waitFor(() => screen.getByTestId("strata-platform-unsupported"));
    expect(screen.queryByTestId("strata-install")).toBeNull();
    expect(screen.queryByTestId("strata-download-qwen3-32b")).toBeNull();
  });

  it("installs the CLI from the install button", async () => {
    mocks.getEnvoyLocalStrataStatus.mockResolvedValue(baseStatus({ cliInstalled: false }));
    renderWithI18n(<StrataSettingsCard />);
    const btn = await waitFor(() => screen.getByTestId("strata-install"));
    fireEvent.click(btn);
    await waitFor(() =>
      expect(mocks.installEnvoyLocalStrata).toHaveBeenCalledTimes(1),
    );
  });

  it("starts a model download with the family id", async () => {
    renderWithI18n(<StrataSettingsCard />);
    const btn = await waitFor(() => screen.getByTestId("strata-download-qwen3-32b"));
    fireEvent.click(btn);
    await waitFor(() =>
      expect(mocks.downloadEnvoyLocalStrataModel).toHaveBeenCalledWith({
        familyId: "qwen3-32b",
      }),
    );
  });

  it("asks before uninstalling and aborts when the user cancels", async () => {
    const confirmSpy = vi.spyOn(window, "confirm").mockReturnValue(false);
    renderWithI18n(<StrataSettingsCard />);
    const btn = await waitFor(() => screen.getByTestId("strata-uninstall-qwen3-32b"));
    fireEvent.click(btn);
    expect(confirmSpy).toHaveBeenCalledTimes(1);
    expect(mocks.uninstallEnvoyLocalStrataModel).not.toHaveBeenCalled();
    confirmSpy.mockReturnValue(true);
    fireEvent.click(btn);
    await waitFor(() =>
      expect(mocks.uninstallEnvoyLocalStrataModel).toHaveBeenCalledWith({
        familyId: "qwen3-32b",
      }),
    );
    confirmSpy.mockRestore();
  });

  it("renders a friendly localized lastError with the machine params line", async () => {
    mocks.getEnvoyLocalStrataStatus.mockResolvedValue(
      baseStatus({
        phase: "error",
        lastError: {
          kind: "disk-insufficient",
          params: { requiredBytes: 40_000_000_000, freeBytes: 10_000_000_000 },
          at: "2026-12-09T00:00:00.000Z",
        },
      }),
    );
    renderWithI18n(<StrataSettingsCard />);
    const el = await waitFor(() => screen.getByTestId("strata-last-error"));
    expect(el.textContent).toContain("Not enough free disk space");
    expect(el.textContent).toContain("37.3 GB");
    expect(screen.getByTestId("strata-last-error-params").textContent).toContain(
      "requiredBytes: 40000000000",
    );
  });

  it("maps the borrowed stop refusal to the borrowed copy", async () => {
    mocks.getEnvoyLocalStrataStatus.mockResolvedValue(
      baseStatus({
        running: true,
        borrowed: true,
        phase: "ready",
        lastError: {
          kind: "engine-busy",
          params: { reason: "borrowed" },
          at: "2026-12-09T00:00:00.000Z",
        },
      }),
    );
    renderWithI18n(<StrataSettingsCard />);
    const el = await waitFor(() => screen.getByTestId("strata-last-error"));
    expect(el.textContent).toContain("managed outside EnvoyMesh");
    expect(screen.getByTestId("strata-borrowed-badge")).toBeTruthy();
    // stop is disabled on a borrowed engine
    expect(
      (screen.getByTestId("strata-stop") as HTMLButtonElement).disabled,
    ).toBe(true);
  });

  it("registers Strata as the provider via Use Strata now", async () => {
    mocks.getEnvoyLocalStrataStatus.mockResolvedValue(
      baseStatus({ running: true, phase: "ready", providerSelected: false }),
    );
    renderWithI18n(<StrataSettingsCard />);
    const btn = await waitFor(() => screen.getByTestId("strata-use-now"));
    fireEvent.click(btn);
    await waitFor(() =>
      expect(mocks.registerEnvoyLocalStrataProvider).toHaveBeenCalledTimes(1),
    );
  });

  it("shows In use and hides Use Strata now when the provider is selected", async () => {
    mocks.getEnvoyLocalStrataStatus.mockResolvedValue(
      baseStatus({ running: true, phase: "ready", providerSelected: true }),
    );
    renderWithI18n(<StrataSettingsCard />);
    await waitFor(() => screen.getByTestId("strata-provider-state"));
    expect(screen.getByTestId("strata-provider-state").textContent).toBe("In use");
    expect(screen.queryByTestId("strata-use-now")).toBeNull();
  });

  it("persists the download region through the dedicated RPC", async () => {
    renderWithI18n(<StrataSettingsCard />);
    const select = await waitFor(() => screen.getByTestId("strata-download-region"));
    fireEvent.change(select, { target: { value: "cn" } });
    await waitFor(() =>
      expect(mocks.setEnvoyLocalStrataDownloadRegion).toHaveBeenCalledWith({
        region: "cn",
      }),
    );
  });

  it("cancels an in-flight model download", async () => {
    mocks.cancelEnvoyLocalStrataDownload.mockResolvedValue(baseStatus());
    mocks.getEnvoyLocalStrataStatus.mockResolvedValue(
      baseStatus({
        phase: "downloading-model",
        operationInProgress: true,
        download: { phase: "downloading-model", label: "Qwen 3 32B", fraction: 0.4 },
      }),
    );
    renderWithI18n(<StrataSettingsCard />);
    const btn = await waitFor(() => screen.getByTestId("strata-cancel-download"));
    fireEvent.click(btn);
    await waitFor(() =>
      expect(mocks.cancelEnvoyLocalStrataDownload).toHaveBeenCalledTimes(1),
    );
  });
});
