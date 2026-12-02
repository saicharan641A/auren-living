import type { UserDocument, UserRole } from "./user.model.js";

export interface PublicUserDTO {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  studioName?: string;
  role: UserRole;
}

export function serializeUser(
  doc: Pick<
    UserDocument,
    "_id" | "firstName" | "lastName" | "email" | "phone" | "studioName" | "role"
  >
): PublicUserDTO {
  return {
    id: doc._id.toString(),
    firstName: doc.firstName,
    lastName: doc.lastName,
    email: doc.email,
    ...(doc.phone ? { phone: doc.phone } : {}),
    ...(doc.studioName ? { studioName: doc.studioName } : {}),
    role: doc.role,
  };
}
