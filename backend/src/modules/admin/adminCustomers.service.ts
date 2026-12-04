import mongoose, { Types } from "mongoose";
import { ApiError } from "../../utils/apiError.js";
import { RefreshTokenModel } from "../auth/refreshToken.model.js";
import { UserModel, type UserDocument } from "../auth/user.model.js";
import { OrderModel, type OrderStatus, type PaymentMethod, type PaymentStatus } from "../orders/order.model.js";
import type {
  AdminCustomerOrdersQuery,
  AdminListCustomersQuery,
  AdminUpdateCustomerStatusInput,
  AdminUpdateCustomerTypeInput,
  CustomerClassification,
} from "./adminCustomers.validator.js";
import { CustomerAuditModel } from "./customerAudit.model.js";

export interface AdminCustomerDTO {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  studioName?: string;
  role: CustomerClassification;
  isActive: boolean;
  version: number;
  orderCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface AdminCustomerOrderSummaryDTO {
  id: string;
  orderReference: string;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  currency: "INR";
  merchandiseSubtotalPaise: number;
  shippingFeePaise: number;
  taxPaise: number;
  totalPaise: number;
  itemCount: number;
  createdAt: string;
  updatedAt: string;
}

function escapeRegex(raw: string): string {
  return raw.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function isTransactionUnsupportedError(error: unknown): boolean {
  if (!error || typeof error !== "object") return false;
  const err = error as { code?: number; message?: string };
  return (
    err.code === 20 ||
    (typeof err.message === "string" &&
      err.message.includes("Transaction numbers are only allowed"))
  );
}

function isVersionError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    (error as { name?: string }).name === "VersionError"
  );
}

async function runWithOptionalTransaction<T>(
  operation: (session: mongoose.ClientSession | null) => Promise<T>
): Promise<T> {
  const session = await mongoose.startSession();
  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await operation(session);
    });
    return result;
  } catch (error) {
    if (isTransactionUnsupportedError(error)) {
      return operation(null);
    }
    throw error;
  } finally {
    await session.endSession();
  }
}

function serializeAdminCustomer(
  doc: Pick<
    UserDocument,
    | "_id"
    | "firstName"
    | "lastName"
    | "email"
    | "phone"
    | "studioName"
    | "role"
    | "isActive"
    | "createdAt"
    | "updatedAt"
  > & { __v?: number },
  orderCount: number
): AdminCustomerDTO {
  return {
    id: doc._id.toString(),
    firstName: doc.firstName,
    lastName: doc.lastName,
    email: doc.email,
    ...(doc.phone ? { phone: doc.phone } : {}),
    ...(doc.studioName ? { studioName: doc.studioName } : {}),
    role: doc.role as CustomerClassification,
    isActive: Boolean(doc.isActive),
    version: typeof doc.__v === "number" ? doc.__v : 0,
    orderCount,
    createdAt: doc.createdAt.toISOString(),
    updatedAt: doc.updatedAt.toISOString(),
  };
}

export async function listAdminCustomers(query: AdminListCustomersQuery): Promise<{
  items: AdminCustomerDTO[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}> {
  const filter: Record<string, unknown> = {
    role: query.role ? query.role : { $in: ["customer", "trade"] },
  };

  if (query.status === "active") {
    filter.isActive = true;
  } else if (query.status === "inactive") {
    filter.isActive = false;
  }

  if (query.search) {
    const regex = new RegExp(escapeRegex(query.search), "i");
    filter.$or = [{ firstName: regex }, { lastName: regex }, { email: regex }];
  }

  if (query.fromDate || query.toDate) {
    const createdAt: Record<string, Date> = {};
    if (query.fromDate) createdAt.$gte = query.fromDate;
    if (query.toDate) createdAt.$lte = query.toDate;
    filter.createdAt = createdAt;
  }

  const sortDirection = query.sortOrder === "asc" ? 1 : -1;
  const skip = (query.page - 1) * query.limit;

  const [docs, total] = await Promise.all([
    UserModel.find(filter)
      .select("-passwordHash")
      .sort({ [query.sortBy]: sortDirection })
      .skip(skip)
      .limit(query.limit)
      .lean(),
    UserModel.countDocuments(filter),
  ]);

  const userIds = docs.map((d) => d._id);
  const orderCounts =
    userIds.length > 0
      ? await OrderModel.aggregate<{ _id: Types.ObjectId; count: number }>([
          { $match: { user: { $in: userIds } } },
          { $group: { _id: "$user", count: { $sum: 1 } } },
        ])
      : [];

  const countMap = new Map<string, number>();
  for (const row of orderCounts) {
    countMap.set(row._id.toString(), row.count);
  }

  return {
    items: docs.map((doc) =>
      serializeAdminCustomer(doc, countMap.get(doc._id.toString()) ?? 0)
    ),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function getAdminCustomerById(userId: string): Promise<AdminCustomerDTO> {
  const user = await UserModel.findOne({
    _id: userId,
    role: { $in: ["customer", "trade"] },
  })
    .select("-passwordHash")
    .lean();

  if (!user) {
    throw ApiError.notFound("Customer not found", "CUSTOMER_NOT_FOUND");
  }

  const orderCount = await OrderModel.countDocuments({ user: user._id });
  return serializeAdminCustomer(user, orderCount);
}

export async function listAdminCustomerOrders(
  userId: string,
  query: AdminCustomerOrdersQuery
): Promise<{
  items: AdminCustomerOrderSummaryDTO[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}> {
  const user = await UserModel.findOne({
    _id: userId,
    role: { $in: ["customer", "trade"] },
  })
    .select("_id")
    .lean();

  if (!user) {
    throw ApiError.notFound("Customer not found", "CUSTOMER_NOT_FOUND");
  }

  const filter = { user: user._id };
  const skip = (query.page - 1) * query.limit;

  const [orders, total] = await Promise.all([
    OrderModel.find(filter)
      .select(
        "orderReference orderStatus paymentStatus paymentMethod currency merchandiseSubtotalPaise shippingFeePaise taxPaise totalPaise items createdAt updatedAt"
      )
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(query.limit)
      .lean(),
    OrderModel.countDocuments(filter),
  ]);

  return {
    items: orders.map((order) => ({
      id: order._id.toString(),
      orderReference: order.orderReference,
      orderStatus: order.orderStatus,
      paymentStatus: order.paymentStatus,
      paymentMethod: order.paymentMethod,
      currency: order.currency,
      merchandiseSubtotalPaise: order.merchandiseSubtotalPaise,
      shippingFeePaise: order.shippingFeePaise,
      taxPaise: order.taxPaise,
      totalPaise: order.totalPaise,
      itemCount: Array.isArray(order.items)
        ? order.items.reduce((sum, item) => sum + item.quantity, 0)
        : 0,
      createdAt: order.createdAt.toISOString(),
      updatedAt: order.updatedAt.toISOString(),
    })),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}

export async function updateAdminCustomerStatus(
  userId: string,
  input: AdminUpdateCustomerStatusInput,
  adminUserId: string
): Promise<AdminCustomerDTO> {
  if (userId === adminUserId) {
    throw ApiError.forbidden(
      "Administrators cannot modify their own account status",
      "SELF_DEACTIVATION_FORBIDDEN"
    );
  }

  const updatedUser = await runWithOptionalTransaction(async (session) => {
    const query = UserModel.findById(userId).select("-passwordHash");
    if (session) query.session(session);
    const user = await query;

    if (!user) {
      throw ApiError.notFound("Customer not found", "CUSTOMER_NOT_FOUND");
    }

    if (user.role === "admin") {
      throw ApiError.forbidden(
        "Admin accounts cannot be deactivated or modified via customer management",
        "ADMIN_ACCOUNT_PROTECTED"
      );
    }

    if (
      input.expectedVersion !== undefined &&
      (user.__v ?? 0) !== input.expectedVersion
    ) {
      throw ApiError.conflict(
        "Customer record was modified concurrently. Please refresh and retry.",
        "CUSTOMER_CONFLICT"
      );
    }

    if (user.isActive === input.isActive) {
      throw ApiError.badRequest(
        "Customer account already has the requested status",
        "NO_STATUS_CHANGE"
      );
    }

    const previousValue = { isActive: user.isActive };
    const newValue = { isActive: input.isActive };

    user.isActive = input.isActive;
    try {
      await user.save(session ? { session } : undefined);
    } catch (error) {
      if (isVersionError(error)) {
        throw ApiError.conflict(
          "Customer record was modified concurrently. Please refresh and retry.",
          "CUSTOMER_CONFLICT"
        );
      }
      throw error;
    }

    if (!input.isActive) {
      await RefreshTokenModel.updateMany(
        { user: user._id, revokedAt: null },
        { $set: { revokedAt: new Date() } },
        session ? { session } : undefined
      );
    }

    await CustomerAuditModel.create(
      [
        {
          targetUser: user._id,
          activityType: "status_changed",
          previousValue,
          newValue,
          reason: input.reason,
          ...(input.note ? { note: input.note } : {}),
          adminUser: new Types.ObjectId(adminUserId),
        },
      ],
      session ? { session } : undefined
    );

    return user;
  });

  const orderCount = await OrderModel.countDocuments({ user: updatedUser._id });
  return serializeAdminCustomer(updatedUser, orderCount);
}

export async function updateAdminCustomerType(
  userId: string,
  input: AdminUpdateCustomerTypeInput,
  adminUserId: string
): Promise<AdminCustomerDTO> {
  const updatedUser = await runWithOptionalTransaction(async (session) => {
    const query = UserModel.findById(userId).select("-passwordHash");
    if (session) query.session(session);
    const user = await query;

    if (!user) {
      throw ApiError.notFound("Customer not found", "CUSTOMER_NOT_FOUND");
    }

    if (user.role === "admin") {
      throw ApiError.forbidden(
        "Admin accounts cannot be modified via customer management",
        "ADMIN_ACCOUNT_PROTECTED"
      );
    }

    if (
      input.expectedVersion !== undefined &&
      (user.__v ?? 0) !== input.expectedVersion
    ) {
      throw ApiError.conflict(
        "Customer record was modified concurrently. Please refresh and retry.",
        "CUSTOMER_CONFLICT"
      );
    }

    if (user.role === input.role) {
      throw ApiError.badRequest(
        "Customer already has the requested classification",
        "NO_TYPE_CHANGE"
      );
    }

    const previousValue = { role: user.role };
    const newValue = { role: input.role };

    user.role = input.role;
    try {
      await user.save(session ? { session } : undefined);
    } catch (error) {
      if (isVersionError(error)) {
        throw ApiError.conflict(
          "Customer record was modified concurrently. Please refresh and retry.",
          "CUSTOMER_CONFLICT"
        );
      }
      throw error;
    }

    await CustomerAuditModel.create(
      [
        {
          targetUser: user._id,
          activityType: "classification_changed",
          previousValue,
          newValue,
          reason: input.reason,
          ...(input.note ? { note: input.note } : {}),
          adminUser: new Types.ObjectId(adminUserId),
        },
      ],
      session ? { session } : undefined
    );

    return user;
  });

  const orderCount = await OrderModel.countDocuments({ user: updatedUser._id });
  return serializeAdminCustomer(updatedUser, orderCount);
}
