import { describe, expect, it, vi } from 'vitest';
import type { BackendRpc } from './backend-rpc';
import { createEquityReporter, REPORT_TIMEOUT_MS, type EquitySnapshot, type FillRecord } from './equity-report';

/** A backend that records each call and answers with `answer`. */
function fakeRpc(answer: () => Promise<unknown> = async () => null) {
  const rpc = vi.fn(async () => answer());
  return { rpc: rpc as unknown as BackendRpc, calls: rpc.mock.calls as unknown as [string, Record<string, unknown>, number][] };
}

const SNAPSHOT: EquitySnapshot = {
  deploymentId: 'ibs-qqq',
  barTime: Date.UTC(2026, 10, 9, 15, 0),
  strategyId: 'ibs-mean-reversion',
  symbol: 'QQQ',
  interval: '15min',
  equity: 12_345.5,
  realizedPnl: 300,
  unrealizedPnl: 45.5,
  positionShares: -10,
  tradesClosed: 4,
  winningTrades: 3,
};

const FILL: FillRecord = {
  deploymentId: 'ibs-qqq',
  orderId: '41780107',
  strategyId: 'ibs-mean-reversion',
  symbol: 'QQQ',
  interval: '15min',
  action: 'close',
  positionSide: 'short',
  orderSide: 'buy_to_cover',
  shares: 16,
  fillPrice: 620,
  fillTime: Date.UTC(2026, 10, 17, 14, 30, 5),
  placedAt: null,
  reason: 'IBS 0.30 < 0.35',
  entryPrice: 640,
  realizedPnl: 320,
  tradePnl: 320,
  positionSharesAfter: 0,
  realizedPnlTotal: 738.1,
  equityAfter: 10_738.1,
  tradesClosed: 2,
  winningTrades: 2,
  pnlScale: 1,
  source: 'live',
};

describe('reportFill', () => {
  it('calls report_trading_fill with every column and no token', async () => {
    const { rpc, calls } = fakeRpc();
    await createEquityReporter(rpc).reportFill(FILL);
    const [fn, args, timeoutMs] = calls[0];
    expect(fn).toBe('report_trading_fill');
    expect(timeoutMs).toBe(REPORT_TIMEOUT_MS);
    expect(args).toEqual({
      p_deployment_id: 'ibs-qqq',
      p_order_id: '41780107',
      p_strategy_id: 'ibs-mean-reversion',
      p_symbol: 'QQQ',
      p_bar_interval: '15min',
      p_action: 'close',
      p_position_side: 'short',
      p_order_side: 'buy_to_cover',
      p_shares: 16,
      p_fill_price: 620,
      p_fill_time: '2026-11-17T14:30:05.000Z',
      p_placed_at: null,
      p_reason: 'IBS 0.30 < 0.35',
      p_entry_price: 640,
      p_realized_pnl: 320,
      p_trade_pnl: 320,
      p_position_shares_after: 0,
      p_realized_pnl_total: 738.1,
      p_equity_after: 10_738.1,
      p_trades_closed: 2,
      p_winning_trades: 2,
      p_pnl_scale: 1,
      p_source: 'live',
    });
  });
});

describe('createEquityReporter', () => {
  it('calls report_trading_equity with the snapshot and no token', async () => {
    const { rpc, calls } = fakeRpc();
    await createEquityReporter(rpc).report(SNAPSHOT);
    const [fn, args] = calls[0];
    expect(fn).toBe('report_trading_equity');
    expect(args).toEqual({
      p_deployment_id: 'ibs-qqq',
      p_bar_time: '2026-11-09T15:00:00.000Z',
      p_strategy_id: 'ibs-mean-reversion',
      p_symbol: 'QQQ',
      p_bar_interval: '15min',
      p_equity: 12_345.5,
      p_realized_pnl: 300,
      p_unrealized_pnl: 45.5,
      p_position_shares: -10,
      p_trades_closed: 4,
      p_winning_trades: 3,
    });
  });

  it('passes a backend error on to the caller', async () => {
    const { rpc } = fakeRpc(async () => {
      throw new Error('backend report_trading_equity 42501: permission denied');
    });
    await expect(createEquityReporter(rpc).report(SNAPSHOT)).rejects.toThrow('42501');
  });

  it('gives up rather than hanging the run', async () => {
    vi.useFakeTimers();
    try {
      const { rpc } = fakeRpc(() => new Promise(() => {}));
      const result = expect(createEquityReporter(rpc).report(SNAPSHOT)).rejects.toThrow('timed out');
      await vi.advanceTimersByTimeAsync(REPORT_TIMEOUT_MS);
      await result;
    } finally {
      vi.useRealTimers();
    }
  });
});
