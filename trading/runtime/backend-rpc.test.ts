import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createBackendRpc } from './backend-rpc';

const URL = 'https://prod--app-abc123.backend.amplify.app';
const CREDENTIALS = async () => ({ accessKeyId: 'AKIDEXAMPLE', secretAccessKey: 'secret', sessionToken: 'session' });

describe('createBackendRpc', () => {
  // The backend's host names no region; a Lambda always has AWS_REGION set.
  beforeEach(() => vi.stubEnv('AWS_REGION', 'us-east-1'));
  afterEach(() => vi.unstubAllEnvs());

  it('POSTs to /rest/rpc/<fn>, SigV4-signed, with the arguments as the body', async () => {
    const fetchImpl = vi.fn(async () => new Response('[{"id":"a"}]', { status: 200, headers: { 'content-type': 'application/json' } }));
    const rpc = createBackendRpc({ url: URL, credentials: CREDENTIALS, fetch: fetchImpl as unknown as typeof fetch });

    const rows = await rpc<{ id: string }[]>('strategy_deployments_to_run', {}, 1_000);

    expect(rows).toEqual([{ id: 'a' }]);
    const [input, init] = fetchImpl.mock.calls[0] as unknown as [RequestInfo | URL, RequestInit | undefined];
    const request = new Request(input, init);
    expect(request.method).toBe('POST');
    expect(new globalThis.URL(request.url).pathname).toBe('/rest/rpc/strategy_deployments_to_run');
    expect(request.headers.get('authorization')).toMatch(/^AWS4-HMAC-SHA256 Credential=AKIDEXAMPLE\//);
    expect(request.headers.get('apikey')).toBeNull();
  });

  it('throws the backend error rather than returning it', async () => {
    const fetchImpl = vi.fn(
      async () =>
        new Response(JSON.stringify({ code: '42501', message: 'permission denied for function report_trading_fill' }), {
          status: 403,
          headers: { 'content-type': 'application/json' },
        }),
    );
    const rpc = createBackendRpc({ url: URL, credentials: CREDENTIALS, fetch: fetchImpl as unknown as typeof fetch });
    await expect(rpc('report_trading_fill', {}, 1_000)).rejects.toThrow('backend report_trading_fill 42501');
  });
});
