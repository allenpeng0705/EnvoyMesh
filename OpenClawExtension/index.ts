import {
  defineBundledChannelEntry,
  loadBundledEntryExportSync,
  type OpenClawPluginApi,
} from "openclaw/plugin-sdk/channel-entry-contract";

function registerEnvoymeshFull(api: OpenClawPluginApi): void {
  const register = loadBundledEntryExportSync<(api: OpenClawPluginApi) => void>(import.meta.url, {
    specifier: "./api.js",
    exportName: "registerEnvoymeshFull",
  });
  register(api);
}

const entry = defineBundledChannelEntry({
  id: "envoymesh",
  name: "EnvoyMesh",
  description: "EnvoyMesh P2P bridge channel plugin for OpenClaw",
  importMetaUrl: import.meta.url,
  plugin: {
    specifier: "./channel-plugin-api.js",
    exportName: "envoymeshPlugin",
  },
  runtime: {
    specifier: "./api.js",
    exportName: "setEnvoymeshRuntime",
  },
  registerFull: registerEnvoymeshFull,
});

const registerChannelEntry = entry.register;
entry.register = (api: OpenClawPluginApi) => {
  registerChannelEntry(api);
  // OpenClaw looks up web search providers with a discovery-mode load.
  if (api.registrationMode === "discovery") {
    const createProvider = loadBundledEntryExportSync<
      () => Parameters<OpenClawPluginApi["registerWebSearchProvider"]>[0]
    >(import.meta.url, {
      specifier: "./web-search-provider.js",
      exportName: "createEnvoymeshWebSearchProvider",
    });
    api.registerWebSearchProvider(createProvider());
  }
};

export default entry;
