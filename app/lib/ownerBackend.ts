// The site owner's backend, for server routes that answer without a login
// (the MCP server at /api/mcp and the public /api/trading/review).
//
// A caller with no session can't carry a user's identity, so these sign with
// the deployment's own AWS role (SigV4, amplifygen3:Connect) for
// service_role: no key to store, and RLS is bypassed. An empty result
// therefore means zero rows, not zero permitted rows, and every query has to
// filter by the owner explicitly. Single-user app: the owner is found by
// email.

import { createClient as createAmplifyClient } from "@aws-amplifygen3/backend-client-js";
import { createServerAdmin, defaultChainCredentialsProvider } from "@aws-amplifygen3/auth-js/server";
import { amplifyBackendUrl } from "@/utils/backend/config";

export const OWNER_EMAIL = "icodeforbananas@gmail.com";
let ownerIdPromise: Promise<string> | null = null;

function resolveOwnerId(): Promise<string> {
  ownerIdPromise ??= createServerAdmin({ baseUrl: `${amplifyBackendUrl}/auth` })
    .listUsers({ search: { field: "email", value: OWNER_EMAIL } })
    .then(({ data, error }) => {
      if (error) throw error;
      const owner = data?.users.find((u) => u.email?.toLowerCase() === OWNER_EMAIL);
      if (!owner) throw new Error(`No account for ${OWNER_EMAIL}`);
      return owner.id;
    })
    .catch((err) => {
      ownerIdPromise = null;
      throw err;
    });
  return ownerIdPromise;
}

/** A service-role client and the owner's user id. */
export async function getOwnerBackend() {
  if (!amplifyBackendUrl) throw new Error("Backend not configured");
  const db = createAmplifyClient(amplifyBackendUrl, {
    awsCredentialsProvider: defaultChainCredentialsProvider("mcp"),
  });
  return { db, ownerId: await resolveOwnerId() };
}

export type OwnerBackend = Awaited<ReturnType<typeof getOwnerBackend>>;
