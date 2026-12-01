import { NextResponse, type NextRequest } from "next/server";
import { cookies } from "next/headers";
import { DeleteObjectCommand, GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { getSignedUrl } from "@aws-sdk/s3-request-presigner";
import { getServerBackend } from "@/utils/backend/server";

export const dynamic = "force-dynamic";

// Arrangement audio lives in the S3 bucket the infra/ stack creates, which
// the Amplify `arrangement_audio` integration connects to this app: it sets
// BUCKET_NAME and BUCKET_REGION and lets the environment's role use the
// bucket. The browser never gets AWS credentials. It asks here for a URL
// signed for one object under its own user's prefix, then uploads or
// downloads with it directly, so audio never passes through this compute
// (whose request bodies are capped).

const URL_TTL_SECONDS = 300;
const AUDIO_TYPES = new Set(["audio/webm", "audio/mp4", "audio/ogg"]);
// <user id>/<sheet id>/<track id>.<ext>, as ArrangementStore builds it.
const PATH = /^([A-Za-z0-9_-]+)\/[A-Za-z0-9-]+\/[A-Za-z0-9-]+\.(webm|m4a|ogg)$/;

const fail = (status: number, error: string) => NextResponse.json({ error }, { status });

let s3: S3Client | null = null;

export async function POST(request: NextRequest) {
  const bucket = process.env.BUCKET_NAME;
  if (!bucket) return fail(503, "Audio storage isn't connected here.");

  const { user } = await getServerBackend(await cookies());
  if (!user) return fail(401, "Sign in to sync arrangement audio.");

  const body = (await request.json().catch(() => null)) as
    | { op?: string; path?: string; contentType?: string }
    | null;
  const match = body?.path ? PATH.exec(body.path) : null;
  if (!match) return fail(400, "Not an arrangement audio path.");
  if (match[1] !== user.id) return fail(403, "That track belongs to another account.");
  const Key = body!.path!;

  s3 ??= new S3Client({ region: process.env.BUCKET_REGION });

  switch (body!.op) {
    case "put": {
      const contentType = (body!.contentType ?? "").split(";")[0].trim();
      if (!AUDIO_TYPES.has(contentType)) return fail(400, "Unsupported audio type.");
      const url = await getSignedUrl(s3, new PutObjectCommand({ Bucket: bucket, Key, ContentType: contentType }), {
        expiresIn: URL_TTL_SECONDS,
      });
      return NextResponse.json({ url, contentType });
    }
    case "get": {
      const url = await getSignedUrl(s3, new GetObjectCommand({ Bucket: bucket, Key }), { expiresIn: URL_TTL_SECONDS });
      return NextResponse.json({ url });
    }
    case "delete": {
      await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key }));
      return NextResponse.json({ ok: true });
    }
    default:
      return fail(400, "op must be put, get or delete.");
  }
}
