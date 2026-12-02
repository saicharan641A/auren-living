import crypto from "node:crypto";

/**
 * Generates a cryptographically secure random URL-safe token.
 */
export function generateSecureToken(byteLength = 32): string {
  if (!Number.isInteger(byteLength) || byteLength < 16) {
    throw new Error("byteLength must be an integer >= 16");
  }
  return crypto.randomBytes(byteLength).toString("base64url");
}

/**
 * Computes a hex-encoded SHA-256 hash of a raw token for safe persistence.
 */
export function hashTokenSha256(rawToken: string): string {
  if (!rawToken) {
    throw new Error("Cannot hash an empty token");
  }
  return crypto.createHash("sha256").update(rawToken, "utf8").digest("hex");
}

/**
 * Constant-time string comparison that handles unequal lengths safely.
 */
export function timingSafeEqualStrings(a: string, b: string): boolean {
  const bufA = Buffer.from(a, "utf8");
  const bufB = Buffer.from(b, "utf8");

  if (bufA.length !== bufB.length) {
    // Perform a dummy comparison of equal length before returning false
    crypto.timingSafeEqual(bufA, bufA);
    return false;
  }

  return crypto.timingSafeEqual(bufA, bufB);
}
