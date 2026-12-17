// Calls to the site's Amplify backend (the Data API the /trading/trading-leaderboard
// reads from). The Lambdas run in the AWS account that owns the backend, so
// they sign each request with their own role (SigV4, signing name
// `amplifygen3`, authorized as amplifygen3:Connect) and run as service_role:
// no key or token to store. The functions they call are granted to
// service_role only (migrations/20261201000000_initial_schema.sql).
//
// The gateway strips `/rest/` and hands the rest to PostgREST, so an RPC is
// POST {url}/rest/rpc/{fn} with its arguments as the JSON body.

import { Sha256 } from '@aws-crypto/sha256-js';
import { defaultProvider } from '@aws-sdk/credential-provider-node';
import { SignatureV4 } from '@smithy/signature-v4';

export interface BackendConfig {
  /** The backend's base URL (AMPLIFY_BACKEND_URL). */
  url: string;
  /** The region the backend runs in: a deployed backend's URL doesn't name it. */
  region: string;
}

export interface UnsignedRequest {
  method: string;
  protocol: string;
  hostname: string;
  port?: number;
  path: string;
  headers: Record<string, string>;
  body: string;
}

/** Signs a request; the default signs with the Lambda's role. */
export type Signer = (req: UnsignedRequest) => Promise<{ headers: Record<string, string> }>;

export type BackendRpc = <T = unknown>(fn: string, args: Record<string, unknown>, timeoutMs: number) => Promise<T>;

export function sigV4Signer(region: string): Signer {
  const signer = new SignatureV4({ credentials: defaultProvider(), region, service: 'amplifygen3', sha256: Sha256, uriEscapePath: false });
  return (req) => signer.sign({ ...req, query: {} }) as Promise<{ headers: Record<string, string> }>;
}

/** POSTs to a backend RPC as service_role and returns its parsed result (null when empty). */
export function createBackendRpc(config: BackendConfig, sign: Signer = sigV4Signer(config.region), fetchImpl: typeof fetch = fetch): BackendRpc {
  const base = new URL(config.url.replace(/\/+$/, '') + '/');
  return async <T>(fn: string, args: Record<string, unknown>, timeoutMs: number): Promise<T> => {
    const url = new URL(`rest/rpc/${fn}`, base);
    const body = JSON.stringify(args);
    const signed = await sign({
      method: 'POST',
      protocol: url.protocol,
      hostname: url.hostname,
      port: url.port ? Number(url.port) : undefined,
      path: url.pathname,
      headers: { host: url.host, 'content-type': 'application/json' },
      body,
    });
    const res = await fetchImpl(url.toString(), { method: 'POST', headers: signed.headers, body, signal: AbortSignal.timeout(timeoutMs) });
    if (!res.ok) throw new Error(`Backend ${fn} ${res.status}: ${(await res.text()).slice(0, 200)}`);
    const text = await res.text();
    return (text ? JSON.parse(text) : null) as T;
  };
}

/** The backend config from the Lambda's environment, or an error naming what's missing. */
export function backendConfigFromEnv(env: NodeJS.ProcessEnv = process.env): BackendConfig {
  const url = env.AMPLIFY_BACKEND_URL;
  const region = env.AMPLIFY_BACKEND_REGION || env.AWS_REGION;
  if (!url || !region) throw new Error('AMPLIFY_BACKEND_URL and AMPLIFY_BACKEND_REGION (or AWS_REGION) must be set');
  return { url, region };
}
