import bcrypt from "bcryptjs";
import jwt, { type JwtPayload } from "jsonwebtoken";
import {
  ACCESS_TOKEN_TTL_SECONDS,
  BCRYPT_SALT_ROUNDS,
  getJwtAccessSecret,
  getJwtAudience,
  getJwtIssuer,
  getJwtRefreshSecret,
  JWT_ALGORITHM,
  REFRESH_TOKEN_TTL_SECONDS,
} from "../../config/auth.js";
import { ApiError } from "../../utils/apiError.js";
import { generateSecureToken, hashTokenSha256 } from "../../utils/security.js";
import { serializeUser, type PublicUserDTO } from "./auth.serializer.js";
import type { LoginInput, RegisterInput } from "./auth.validator.js";
import { RefreshTokenModel } from "./refreshToken.model.js";
import { UserModel, type UserDocument, type UserRole } from "./user.model.js";

// Pre-computed dummy bcrypt hash used to equalize login timing when an email is not found
const DUMMY_PASSWORD_HASH =
  "$2b$12$C6UzMDM.H6dfI/f/IKcEeO7uQ0nE8gYQz9j8H6X4l0mN1o2P3q4rS";

export interface AccessTokenPayload extends JwtPayload {
  sub: string;
  email: string;
  role: UserRole;
  type: "access";
}

export interface RefreshTokenPayload extends JwtPayload {
  sub: string;
  familyId: string;
  jti: string;
  type: "refresh";
}

export interface AuthSessionResult {
  user: PublicUserDTO;
  accessToken: string;
  refreshToken: string;
}

export function signAccessToken(user: {
  id: string;
  email: string;
  role: UserRole;
}): string {
  return jwt.sign(
    {
      sub: user.id,
      email: user.email,
      role: user.role,
      type: "access",
    },
    getJwtAccessSecret(),
    {
      algorithm: JWT_ALGORITHM,
      issuer: getJwtIssuer(),
      audience: getJwtAudience(),
      expiresIn: ACCESS_TOKEN_TTL_SECONDS,
    }
  );
}

function signRefreshToken(userId: string, familyId: string): string {
  return jwt.sign(
    {
      sub: userId,
      familyId,
      jti: generateSecureToken(16),
      type: "refresh",
    },
    getJwtRefreshSecret(),
    {
      algorithm: JWT_ALGORITHM,
      issuer: getJwtIssuer(),
      audience: getJwtAudience(),
      expiresIn: REFRESH_TOKEN_TTL_SECONDS,
    }
  );
}

export function verifyAccessToken(token: string): AccessTokenPayload {
  try {
    const decoded = jwt.verify(token, getJwtAccessSecret(), {
      algorithms: [JWT_ALGORITHM],
      issuer: getJwtIssuer(),
      audience: getJwtAudience(),
    });

    if (
      typeof decoded !== "object" ||
      decoded === null ||
      decoded.type !== "access" ||
      typeof decoded.sub !== "string" ||
      typeof decoded.email !== "string" ||
      typeof decoded.role !== "string"
    ) {
      throw ApiError.unauthorized("Invalid access token", "INVALID_ACCESS_TOKEN");
    }

    return decoded as AccessTokenPayload;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw ApiError.unauthorized("Invalid or expired access token", "INVALID_ACCESS_TOKEN");
  }
}

function verifyRefreshTokenJwt(token: string): RefreshTokenPayload {
  try {
    const decoded = jwt.verify(token, getJwtRefreshSecret(), {
      algorithms: [JWT_ALGORITHM],
      issuer: getJwtIssuer(),
      audience: getJwtAudience(),
    });

    if (
      typeof decoded !== "object" ||
      decoded === null ||
      decoded.type !== "refresh" ||
      typeof decoded.sub !== "string" ||
      typeof decoded.familyId !== "string"
    ) {
      throw ApiError.unauthorized("Invalid refresh token", "INVALID_REFRESH_TOKEN");
    }

    return decoded as RefreshTokenPayload;
  } catch (error) {
    if (error instanceof ApiError) throw error;
    throw ApiError.unauthorized("Invalid or expired refresh token", "INVALID_REFRESH_TOKEN");
  }
}

async function createSessionForUser(user: UserDocument): Promise<AuthSessionResult> {
  const userDto = serializeUser(user);
  const familyId = generateSecureToken(16);
  const accessToken = signAccessToken({
    id: userDto.id,
    email: userDto.email,
    role: userDto.role,
  });
  const refreshToken = signRefreshToken(userDto.id, familyId);
  const expiresAt = new Date(Date.now() + REFRESH_TOKEN_TTL_SECONDS * 1000);

  await RefreshTokenModel.create({
    user: user._id,
    tokenHash: hashTokenSha256(refreshToken),
    familyId,
    expiresAt,
  });

  return { user: userDto, accessToken, refreshToken };
}

export async function registerUser(input: RegisterInput): Promise<AuthSessionResult> {
  const existing = await UserModel.findOne({ email: input.email }).select("_id").lean();
  if (existing) {
    throw ApiError.conflict(
      "Unable to complete registration with the provided email",
      "REGISTRATION_CONFLICT"
    );
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_SALT_ROUNDS);

  const user = await UserModel.create({
    firstName: input.firstName,
    lastName: input.lastName,
    email: input.email,
    ...(input.phone ? { phone: input.phone } : {}),
    ...(input.studioName ? { studioName: input.studioName } : {}),
    passwordHash,
    role: "customer",
    isActive: true,
  });

  return createSessionForUser(user);
}

export async function loginUser(input: LoginInput): Promise<AuthSessionResult> {
  const user = await UserModel.findOne({ email: input.email }).select("+passwordHash");

  if (!user) {
    await bcrypt.compare(input.password, DUMMY_PASSWORD_HASH);
    throw ApiError.unauthorized("Invalid email or password", "INVALID_CREDENTIALS");
  }

  const passwordMatches = await bcrypt.compare(input.password, user.passwordHash);
  if (!passwordMatches || !user.isActive) {
    throw ApiError.unauthorized("Invalid email or password", "INVALID_CREDENTIALS");
  }

  return createSessionForUser(user);
}

export async function refreshUserSession(
  rawRefreshToken: string | undefined
): Promise<{ accessToken: string; refreshToken: string }> {
  if (!rawRefreshToken) {
    throw ApiError.unauthorized("Refresh token is required", "INVALID_REFRESH_TOKEN");
  }

  const payload = verifyRefreshTokenJwt(rawRefreshToken);
  const tokenHash = hashTokenSha256(rawRefreshToken);

  const tokenRecord = await RefreshTokenModel.findOne({ tokenHash });
  if (!tokenRecord) {
    throw ApiError.unauthorized("Invalid refresh session", "INVALID_REFRESH_TOKEN");
  }

  if (tokenRecord.revokedAt !== null) {
    // Token reuse detected: revoke entire token family immediately
    await RefreshTokenModel.updateMany(
      { familyId: tokenRecord.familyId, revokedAt: null },
      { $set: { revokedAt: new Date() } }
    );
    throw ApiError.unauthorized(
      "Refresh session has been revoked",
      "REFRESH_TOKEN_REUSED"
    );
  }

  if (tokenRecord.expiresAt.getTime() <= Date.now()) {
    throw ApiError.unauthorized("Refresh token has expired", "REFRESH_TOKEN_EXPIRED");
  }

  const user = await UserModel.findOne({
    _id: tokenRecord.user,
    isActive: true,
  });

  if (!user || user._id.toString() !== payload.sub) {
    throw ApiError.unauthorized("Account is unavailable", "INVALID_REFRESH_TOKEN");
  }

  const newRefreshToken = signRefreshToken(user._id.toString(), tokenRecord.familyId);
  const newTokenHash = hashTokenSha256(newRefreshToken);
  const now = new Date();

  // Atomically mark current token as rotated; if already claimed concurrently, revoke family
  const rotated = await RefreshTokenModel.findOneAndUpdate(
    { _id: tokenRecord._id, revokedAt: null },
    { $set: { revokedAt: now, replacedByTokenHash: newTokenHash } },
    { returnDocument: "before" }
  );

  if (!rotated) {
    await RefreshTokenModel.updateMany(
      { familyId: tokenRecord.familyId, revokedAt: null },
      { $set: { revokedAt: now } }
    );
    throw ApiError.unauthorized(
      "Refresh session has been revoked",
      "REFRESH_TOKEN_REUSED"
    );
  }

  await RefreshTokenModel.create({
    user: user._id,
    tokenHash: newTokenHash,
    familyId: tokenRecord.familyId,
    expiresAt: new Date(Date.now() + REFRESH_TOKEN_TTL_SECONDS * 1000),
  });

  const accessToken = signAccessToken({
    id: user._id.toString(),
    email: user.email,
    role: user.role,
  });

  return { accessToken, refreshToken: newRefreshToken };
}

export async function logoutUser(
  rawRefreshToken: string | undefined,
  allDevices = false
): Promise<void> {
  if (!rawRefreshToken) {
    return;
  }

  const tokenHash = hashTokenSha256(rawRefreshToken);
  const tokenRecord = await RefreshTokenModel.findOne({ tokenHash }).lean();

  if (!tokenRecord) {
    return;
  }

  const now = new Date();
  if (allDevices) {
    await RefreshTokenModel.updateMany(
      { user: tokenRecord.user, revokedAt: null },
      { $set: { revokedAt: now } }
    );
  } else {
    await RefreshTokenModel.updateMany(
      { familyId: tokenRecord.familyId, revokedAt: null },
      { $set: { revokedAt: now } }
    );
  }
}

export async function getCurrentUser(userId: string): Promise<PublicUserDTO> {
  const user = await UserModel.findOne({ _id: userId, isActive: true }).lean();
  if (!user) {
    throw ApiError.unauthorized("Authenticated user not found", "UNAUTHORIZED");
  }
  return serializeUser(user);
}
