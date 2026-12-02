import { useEffect, useState } from "react";
import type { DiscoveryStatus, NodeConfig } from "@envoymesh/api";
import { useT } from "../../context/I18nContext.js";
import { useNodeService } from "../../hooks/useNodeService.js";
import { discoverOperatorChecklist } from "../../lib/discover-empty-hints.js";

export function DiscoveryTroubleshooter({
  nodeStatus,
  nodeConfig,
  discoveredCount,
}: {
  nodeStatus: string;
  nodeConfig: NodeConfig | null;
  discoveredCount: number;
}) {
  const t = useT();
  const nodeService = useNodeService();
  const [status, setStatus] = useState<DiscoveryStatus | null>(null);

  useEffect(() => {
    if (nodeStatus !== "running") {
      setStatus(null);
      return;
    }
    let cancelled = false;
    void nodeService
      .getDiscoveryStatus()
      .then((s) => {
        if (!cancelled) setStatus(s);
      })
      .catch(() => {
        if (!cancelled) setStatus(null);
      });
    return () => {
      cancelled = true;
    };
  }, [nodeService, nodeStatus, discoveredCount, nodeConfig?.discoveryProfile]);

  if (discoveredCount > 0) return null;

  const online = nodeStatus === "running";
  const mdnsOn = status?.lan.mdnsEnabled ?? nodeConfig?.enableMdns !== false;
  const profile = status?.wan.discoveryProfile ?? nodeConfig?.discoveryProfile;
  const nearbyFriendly =
    mdnsOn && profile !== "contacts-only" && profile !== "relay-only";
  const dhtOn = status?.wan.dhtEnabled === true;
  const reservationLive = status?.wan.reservation.live === true || status?.wan.reservation.state === "reserved";
  const discoverable = status?.wan.profileVisibility === "public";
  const advertised = (status?.wan.advertisedTopicCount ?? 0) > 0;

  return (
    <details className="discovery-troubleshooter">
      <summary>{t("discover.troubleshooter.summary")}</summary>
      <ul className="discovery-troubleshooter__list">
        <li className={online ? "discovery-troubleshooter__ok" : "discovery-troubleshooter__warn"}>
          {online ? t("discover.troubleshooter.connected") : t("discover.troubleshooter.connectFirst")}
        </li>
        <li className={nearbyFriendly ? "discovery-troubleshooter__ok" : "discovery-troubleshooter__warn"}>
          {nearbyFriendly
            ? t("discover.troubleshooter.sameWifiOk")
            : t("discover.troubleshooter.sameWifiWarn")}
        </li>
        <li className={dhtOn || reservationLive ? "discovery-troubleshooter__ok" : "discovery-troubleshooter__warn"}>
          {dhtOn
            ? t("discover.troubleshooter.wanDhtOk", "Wider mesh (DHT) is on.")
            : reservationLive
              ? t("discover.troubleshooter.wanRelayOk", "Relay hop is live — wider search can use the roster.")
              : t(
                  "discover.troubleshooter.wanWeak",
                  "Wider search is weak: turn on Explore public mesh, or wait for a live relay hop.",
                )}
        </li>
        <li className={discoverable && advertised ? "discovery-troubleshooter__ok" : "discovery-troubleshooter__warn"}>
          {discoverable && advertised
            ? t("discover.troubleshooter.advertisingOk", "Your interests are advertised so others can find you.")
            : discoverable
              ? t(
                  "discover.troubleshooter.advertisingPending",
                  "Profile is Discoverable — waiting for topics to advertise on the relay.",
                )
              : t(
                  "discover.troubleshooter.advertisingOff",
                  "Profile is friends-only. Choose Discoverable in Settings → Account to be found by interest.",
                )}
        </li>
        <li>{t("discover.troubleshooter.bothOnline")}</li>
        <li>{t("discover.troubleshooter.usePasteLink")}</li>
        <li className="discovery-troubleshooter__checklist" data-testid="discover-operator-checklist">
          {discoverOperatorChecklist(t)}
        </li>
      </ul>
    </details>
  );
}
