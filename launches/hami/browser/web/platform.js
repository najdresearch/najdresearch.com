import { hmac } from "@noble/hashes/hmac";
import { sha256 } from "@noble/hashes/sha2";
import { bytesToHex } from "@noble/hashes/utils";

export const mac = (secret, value) => hmac(sha256, secret, value);
export const hex = bytesToHex;
export const randomBytes = (size) =>
  crypto.getRandomValues(new Uint8Array(size));
export const firstWord = (bytes) =>
  new DataView(bytes.buffer, bytes.byteOffset, bytes.byteLength).getUint32(0);

export function isIP(value) {
  if (/^[\da-f:]+$/i.test(value) && value.includes(":")) {
    try {
      new URL("http://[" + value + "]/");
      return 6;
    } catch {
      return 0;
    }
  }
  const parts = value.split(".");
  return parts.length === 4 &&
    parts.every((part) => /^(0|[1-9]\d{0,2})$/.test(part) && +part <= 255)
    ? 4
    : 0;
}
