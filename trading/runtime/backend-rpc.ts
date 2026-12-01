// Calls the trading functions in the app's Amplify backend
// (migrations/20261201000000_initial_schema.sql) as service_role.
//
// The Lambdas run in the backend's own AWS account, so the call is SigV4-signed
// with the Lambda's role, which the stack grants amplifygen3:Connect on the
// production branch. There is no key or token to keep: the functions are
// granted to service_role only, which nothing outside this account can be.
//
// The backend's host names no AWS region, so the signature uses AWS_REGION,
// which Lambda always sets.

import { createClient, type AwsCredentialsProvider } from '@aws-amplifygen3/backend-client-js';
import { fromNodeProviderChain } from '@aws-sdk/credential-providers';

export type BackendRpc = <T = unknown>(fn: string, args: Record<string, unknown>, timeoutMs: number) => Promise<T>;

export interface BackendRpcOptions {
  /** The backend's base URL (AMPLIFY_BACKEND_URL), e.g. https://prod--<app>.backend.amplify.app */
  url: string;
  /** Defaults to the Lambda's own credentials (the Node provider chain). */
  credentials?: AwsCredentialsProvider;
  /** For tests. */
  fetch?: typeof fetch;
}

export function createBackendRpc({ url, credentials, fetch: fetchImpl }: BackendRpcOptions): BackendRpc {
  // Built on first use, so importing this module (tests, the CDK synth) needs no credentials.
  let client: ReturnType<typeof createClient> | null = null;

  return async (fn, args, timeoutMs) => {
    client ??= createClient(url, {
      awsCredentialsProvider: credentials ?? fromNodeProviderChain(),
      ...(fetchImpl ? { global: { fetch: fetchImpl } } : {}),
    });
    const { data, error } = await client.rpc(fn, args).abortSignal(AbortSignal.timeout(timeoutMs));
    if (error) throw new Error(`backend ${fn} ${error.code ?? ''}: ${error.message}`.slice(0, 300));
    return data as never;
  };
}
