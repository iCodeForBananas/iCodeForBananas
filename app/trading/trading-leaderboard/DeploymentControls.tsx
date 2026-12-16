"use client";

// Turn a deployment off, back on, or tear it down, from the leaderboard's
// deployment panel. The writes go through /api/strategy-deployments, which
// only trading operators can use; anyone else gets its error back here.
// Disabling leaves a position open. Deleting closes it: the dispatcher
// cancels the deployment's order, closes at market on its next tick (at the
// next open if the market is shut), then deletes the row.

import { useState } from "react";
import { Callout } from "@radix-ui/themes";
import { Pause, Play, Trash2 } from "lucide-react";
import { Button } from "@/app/components/ui/button";
import type { DeploymentConfig } from "@/app/lib/deploymentDetails";

export interface DeploymentControlsProps {
  id: string;
  label: string;
  /** undefined when it's no longer deployed. */
  config: DeploymentConfig | undefined;
  /** The new config after a disable, enable or delete. */
  onChange: (id: string, config: DeploymentConfig | null) => void;
}

/**
 * The writes behind a deployment's controls, shared by the panel and the
 * leaderboard row's menu so both do exactly the same thing.
 */
export function useDeploymentActions(id: string, config: DeploymentConfig | undefined, onChange: DeploymentControlsProps["onChange"]) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function send(url: string, init: RequestInit): Promise<boolean> {
    setBusy(true);
    setError(null);
    const res = await fetch(url, init).catch(() => null);
    const json = res ? ((await res.json().catch(() => ({}))) as { error?: string; details?: string[] }) : {};
    setBusy(false);
    if (!res?.ok) {
      setError([json.error ?? "That didn't work.", ...(json.details ?? [])].join(" "));
      return false;
    }
    return true;
  }

  async function setEnabled(enabled: boolean): Promise<boolean> {
    if (!config) return false;
    // Shown at once; put back, with the reason, if the server turns it down.
    onChange(id, { ...config, enabled, tearingDown: enabled ? false : config.tearingDown });
    const ok = await send("/api/strategy-deployments", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ id, enabled }),
    });
    if (!ok) onChange(id, config);
    return ok;
  }

  async function remove(): Promise<boolean> {
    const ok = await send(`/api/strategy-deployments?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (ok && config) onChange(id, { ...config, enabled: false, tearingDown: true });
    return ok;
  }

  return { busy, error, clearError: () => setError(null), setEnabled, remove };
}

export function DeploymentControls({ id, label, config, onChange }: DeploymentControlsProps) {
  const { busy, error, setEnabled, remove } = useDeploymentActions(id, config, onChange);
  const [confirming, setConfirming] = useState(false);

  if (!config) {
    return <p className="text-sm text-ink-muted">Not deployed any more. Deploy it again from the Algo Back Tester.</p>;
  }

  return (
    <div className="flex flex-col gap-3">
      <p className="text-sm text-ink-muted">
        {config.tearingDown
          ? "Deleted. Its position is being closed at market (at the next open if the market is shut); it disappears once flat. Enable it to call the delete off."
          : config.enabled
            ? "Running. Disabling stops it trading from the next bar and leaves any position open; enabling it again picks up where it left off."
            : "Disabled: the dispatcher skips it, and any position stays open. Enable it to resume trading with its state intact."}{" "}
        Deleting closes its position at market first.
      </p>
      <div className="flex flex-wrap gap-2">
        <Button data-track='trading-leaderboard.deployment-controls.enabled' variant="secondary" size="sm" disabled={busy} onClick={() => void setEnabled(!config.enabled)}>
          {config.enabled ? <Pause className="size-3.5" /> : <Play className="size-3.5" />}
          {config.enabled ? "Disable" : "Enable"}
        </Button>
        {config.tearingDown ? null : confirming ? (
          <>
            <Button data-track='trading-leaderboard.deployment-controls.close-the-position-and-delete' variant="danger" size="sm" disabled={busy} onClick={() => void remove().then(() => setConfirming(false))}>
              <Trash2 className="size-3.5" />
              Close the position and delete {label}
            </Button>
            <Button data-track='trading-leaderboard.deployment-controls.cancel' variant="ghost" size="sm" disabled={busy} onClick={() => setConfirming(false)}>
              Cancel
            </Button>
          </>
        ) : (
          <Button data-track='trading-leaderboard.deployment-controls.delete' variant="danger" size="sm" disabled={busy} onClick={() => setConfirming(true)}>
            <Trash2 className="size-3.5" />
            Delete
          </Button>
        )}
      </div>
      {error && (
        <Callout.Root color="red" size="1" role="alert">
          <Callout.Text>{error}</Callout.Text>
        </Callout.Root>
      )}
    </div>
  );
}
