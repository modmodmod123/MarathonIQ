import "server-only";
import { createCipheriv, createDecipheriv, randomBytes } from "node:crypto";
import { env } from "@/lib/env";

function key() {
  const k = Buffer.from(env.tokenKey ?? "", "base64");
  if (k.length !== 32) throw new Error("INTEGRATION_ENCRYPTION_KEY must be 32 bytes, base64 encoded");
  return k;
}
/** AES-256-GCM. The context (integration id) is authenticated, so a token cannot be copied to another account's row. */
export function encrypt(text: string, context: string) {
  const iv = randomBytes(12), c = createCipheriv("aes-256-gcm", key(), iv);
  c.setAAD(Buffer.from(context));
  const body = Buffer.concat([c.update(text, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), body]).toString("base64");
}
export function decrypt(data: string, context: string) {
  const b = Buffer.from(data, "base64"), d = createDecipheriv("aes-256-gcm", key(), b.subarray(0, 12));
  d.setAAD(Buffer.from(context));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8");
}
