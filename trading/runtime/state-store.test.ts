import { describe, expect, it, vi } from 'vitest';
import type { BackendRpc } from './backend';
import type { DeploymentState } from './run';
import { createBackendStateStore, STATE_TIMEOUT_MS } from './state-store';

const STATE = { pk: 'ibs-qqq', strategyId: 'ibs-mean-reversion', symbol: 'QQQ', lastProcessedBarTime: 1, tradesClosed: 3 } as DeploymentState;

describe('createBackendStateStore', () => {
  it('loads the state from Postgres', async () => {
    const rpc = vi.fn(async () => STATE) as unknown as BackendRpc;
    const legacy = vi.fn(async () => null);
    expect(await createBackendStateStore(rpc, legacy).load('ibs-qqq')).toEqual(STATE);
    expect(rpc).toHaveBeenCalledWith('load_trading_state', { p_deployment_id: 'ibs-qqq' }, STATE_TIMEOUT_MS);
    expect(legacy).not.toHaveBeenCalled();
  });

  it('falls back to the old store when Postgres has no row yet', async () => {
    const rpc = vi.fn(async () => null) as unknown as BackendRpc;
    const legacy = vi.fn(async () => STATE);
    expect(await createBackendStateStore(rpc, legacy).load('ibs-qqq')).toEqual(STATE);
    expect(legacy).toHaveBeenCalledWith('ibs-qqq');
    expect(await createBackendStateStore(rpc).load('ibs-qqq')).toBeNull();
  });

  it('saves the state stamped with the bar it was written for', async () => {
    const rpc = vi.fn(async () => null) as unknown as BackendRpc;
    await createBackendStateStore(rpc).save(STATE, 5_000);
    expect(rpc).toHaveBeenCalledWith(
      'save_trading_state',
      { p_deployment_id: 'ibs-qqq', p_state: { ...STATE, lastProcessedBarTime: 5_000 }, p_bar_time: 5_000 },
      STATE_TIMEOUT_MS,
    );
  });

  it('fails the save when the database refuses it (a later bar already written)', async () => {
    const rpc = vi.fn(async () => {
      throw new Error('Backend save_trading_state 400: state for ibs-qqq already written for bar 5000 or later');
    }) as unknown as BackendRpc;
    await expect(createBackendStateStore(rpc).save(STATE, 5_000)).rejects.toThrow('already written');
  });
});
