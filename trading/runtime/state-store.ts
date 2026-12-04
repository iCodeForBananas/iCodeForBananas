// Where the dispatcher keeps each deployment's state: the site's Postgres
// (public.trading_deployment_state, migrations/20261204000000_trading_deployment_state.sql),
// through load_trading_state and save_trading_state as service_role.
//
// The state used to live in the DynamoDB table tradier-trading-app-state. A
// deployment with no row here yet is read from there once (`legacy`), and its
// next save lands here, so the move needs no copy step.

import type { BackendRpc } from './backend';
import type { DeploymentState, StateStore } from './run';

/** A state read or write never holds a run up for longer than this. */
export const STATE_TIMEOUT_MS = 10_000;

export function createBackendStateStore(rpc: BackendRpc, legacy?: (pk: string) => Promise<Partial<DeploymentState> | null>): StateStore {
  return {
    async load(pk) {
      const state = await rpc<Partial<DeploymentState> | null>('load_trading_state', { p_deployment_id: pk }, STATE_TIMEOUT_MS);
      if (state) return state;
      return legacy ? legacy(pk) : null;
    },
    async save(state, barTime) {
      await rpc(
        'save_trading_state',
        { p_deployment_id: state.pk, p_state: { ...state, lastProcessedBarTime: barTime }, p_bar_time: barTime },
        STATE_TIMEOUT_MS,
      );
    },
  };
}
