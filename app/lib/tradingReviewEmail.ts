// send_trading_review: emails the daily strategy review to the site owner
// through Amazon SES, signed with the deployment's own AWS role, so the
// Claude routine that writes the review needs no AWS access of its own.
//
// The MCP server has no login, so this tool is locked two ways: it only ever
// sends to the owner (TRADING_REVIEW_EMAIL_TO, else OWNER_EMAIL), and it
// needs TRADING_REVIEW_EMAIL_TOKEN, set in the Amplify environment and given
// to the routine. Unset, the tool refuses.
//
// Setup: verify the sender (TRADING_REVIEW_EMAIL_FROM, else the recipient) in
// SES in SES_REGION (default us-east-1). In the SES sandbox the recipient must
// be verified too, which it is when it is the sender.
//
// Production runs in Amplify's SCOPED permissions mode, where each
// deployment's session policy leaves SES out, so the compute role can't send.
// The client therefore signs with its own key: SES_ACCESS_KEY_ID and
// SES_SECRET_ACCESS_KEY, an IAM user allowed only ses:SendEmail on the
// sender identity. Unset, it falls back to the default credential chain.

import { timingSafeEqual } from "node:crypto";
import { SESv2Client, SendEmailCommand } from "@aws-sdk/client-sesv2";
import { OWNER_EMAIL } from "./ownerBackend";
import { reviewEmailContent } from "./tradingReviewEmailContent";

function tokenMatches(given: unknown, expected: string): boolean {
  if (typeof given !== "string") return false;
  const a = Buffer.from(given);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

let client: SESv2Client | null = null;

export async function sendTradingReview(args: Record<string, unknown>) {
  const expected = process.env.TRADING_REVIEW_EMAIL_TOKEN;
  if (!expected) throw new Error("Review email is not set up: TRADING_REVIEW_EMAIL_TOKEN is unset on the server");
  if (!tokenMatches(args.token, expected)) throw new Error("Invalid token");

  const { subject, text, html } = reviewEmailContent(args.subject, args.body);
  const to = process.env.TRADING_REVIEW_EMAIL_TO || OWNER_EMAIL;
  const from = process.env.TRADING_REVIEW_EMAIL_FROM || to;

  const accessKeyId = process.env.SES_ACCESS_KEY_ID;
  const secretAccessKey = process.env.SES_SECRET_ACCESS_KEY;
  client ??= new SESv2Client({
    region: process.env.SES_REGION || "us-east-1",
    ...(accessKeyId && secretAccessKey ? { credentials: { accessKeyId, secretAccessKey } } : {}),
  });
  const res = await client.send(
    new SendEmailCommand({
      FromEmailAddress: `iCodeForBananas trading <${from}>`,
      Destination: { ToAddresses: [to] },
      Content: {
        Simple: {
          Subject: { Data: subject, Charset: "UTF-8" },
          Body: { Text: { Data: text, Charset: "UTF-8" }, Html: { Data: html, Charset: "UTF-8" } },
        },
      },
    })
  );
  return { sent: true, messageId: res.MessageId ?? null, subject };
}
