import mongoose, { Types } from "mongoose";
import { ApiError } from "../../utils/apiError.js";
import { isValidPaise } from "../../utils/money.js";
import {
  DELIVERY_TIERS,
  StoreConfigModel,
  type StoreConfigDocument,
} from "../storeConfig/storeConfig.model.js";
import { getEffectiveStoreConfig } from "../storeConfig/storeConfig.service.js";
import type {
  AdminStoreConfigHistoryQuery,
  AdminUpdateStoreConfigInput,
} from "./adminStoreConfig.validator.js";
import { StoreConfigAuditModel } from "./storeConfigAudit.model.js";

export interface AdminStoreConfigDTO {
  currency: "INR";
  locale: "en-IN";
  version: number;
  isPricingApproved: boolean;
  tax: {
    isApproved: boolean;
    gstRateBps: number | null;
    hsnDefault: string | null;
    isTaxInclusive: boolean;
  };
  shipping: StoreConfigDocument["shipping"];
  reservation: {
    isApproved: boolean;
    durationMinutes: number | null;
  };
  delayedPayment: {
    autoRefundOnLateCapture: boolean;
    gracePeriodMinutes: number | null;
  };
  cod: {
    isApproved: boolean;
    isEnabled: boolean;
    maxOrderTotalPaise: number | null;
  };
  paymentGateway: {
    provider: "cashfree";
    environment: "sandbox";
    livePaymentsEnabled: false;
  };
}

export interface StoreConfigAuditDTO {
  id: string;
  configKey: string;
  changedFields: string[];
  previousValue: Record<string, unknown>;
  newValue: Record<string, unknown>;
  reason: string;
  note?: string;
  adminUserId: string;
  createdAt: string;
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

function serializeAdminStoreConfig(
  doc: Pick<
    StoreConfigDocument,
    | "isPricingApproved"
    | "tax"
    | "shipping"
    | "reservation"
    | "delayedPayment"
    | "cod"
  > & { __v?: number }
): AdminStoreConfigDTO {
  return {
    currency: "INR",
    locale: "en-IN",
    version: typeof doc.__v === "number" ? doc.__v : 0,
    isPricingApproved: Boolean(doc.isPricingApproved),
    tax: {
      isApproved: Boolean(doc.tax?.isApproved),
      gstRateBps: doc.tax?.gstRateBps ?? null,
      hsnDefault: doc.tax?.hsnDefault ?? null,
      isTaxInclusive: Boolean(doc.tax?.isTaxInclusive),
    },
    shipping: {
      isApproved: Boolean(doc.shipping?.isApproved),
      tiers: {
        "white-glove": doc.shipping.tiers["white-glove"],
        expedited: doc.shipping.tiers.expedited,
        "studio-pickup": doc.shipping.tiers["studio-pickup"],
      },
    },
    reservation: {
      isApproved: Boolean(doc.reservation?.isApproved),
      durationMinutes: doc.reservation?.durationMinutes ?? null,
    },
    delayedPayment: {
      autoRefundOnLateCapture: Boolean(doc.delayedPayment?.autoRefundOnLateCapture),
      gracePeriodMinutes: doc.delayedPayment?.gracePeriodMinutes ?? null,
    },
    cod: {
      isApproved: Boolean(doc.cod?.isApproved),
      isEnabled: Boolean(doc.cod?.isEnabled),
      maxOrderTotalPaise: doc.cod?.maxOrderTotalPaise ?? null,
    },
    paymentGateway: {
      provider: "cashfree",
      environment: "sandbox",
      livePaymentsEnabled: false,
    },
  };
}

export async function getAdminStoreConfig(): Promise<AdminStoreConfigDTO> {
  const doc = await StoreConfigModel.findOne({ key: "default" }).lean();
  if (!doc) {
    const fallback = await getEffectiveStoreConfig();
    return serializeAdminStoreConfig({ ...fallback, __v: 0 });
  }
  return serializeAdminStoreConfig(doc);
}

export async function updateAdminStoreConfig(
  input: AdminUpdateStoreConfigInput,
  adminUserId: string
): Promise<AdminStoreConfigDTO> {
  const session = await mongoose.startSession();
  let updatedDto: AdminStoreConfigDTO | null = null;

  try {
    await session.withTransaction(async () => {
      let doc = await StoreConfigModel.findOne({ key: "default" }).session(session);
      if (!doc) {
        doc = new StoreConfigModel({ key: "default" });
      }

      const currentVersion = typeof doc.__v === "number" ? doc.__v : 0;
      if (
        input.expectedVersion !== undefined &&
        currentVersion !== input.expectedVersion
      ) {
        throw ApiError.conflict(
          "Store configuration changed concurrently; please refresh and retry",
          "STORE_CONFIG_CONFLICT"
        );
      }

      const changedFields: string[] = [];
      const previousValue: Record<string, unknown> = {};
      const newValue: Record<string, unknown> = {};

      if (input.isPricingApproved !== undefined) {
        changedFields.push("isPricingApproved");
        previousValue.isPricingApproved = doc.isPricingApproved;
        doc.isPricingApproved = input.isPricingApproved;
        newValue.isPricingApproved = doc.isPricingApproved;
      }

      if (input.tax !== undefined) {
        changedFields.push("tax");
        previousValue.tax = {
          isApproved: doc.tax.isApproved,
          gstRateBps: doc.tax.gstRateBps,
          hsnDefault: doc.tax.hsnDefault,
          isTaxInclusive: doc.tax.isTaxInclusive,
        };
        if (input.tax.isApproved !== undefined) doc.tax.isApproved = input.tax.isApproved;
        if (input.tax.gstRateBps !== undefined) doc.tax.gstRateBps = input.tax.gstRateBps;
        if (input.tax.hsnDefault !== undefined) doc.tax.hsnDefault = input.tax.hsnDefault;
        if (input.tax.isTaxInclusive !== undefined) {
          doc.tax.isTaxInclusive = input.tax.isTaxInclusive;
        }
        newValue.tax = {
          isApproved: doc.tax.isApproved,
          gstRateBps: doc.tax.gstRateBps,
          hsnDefault: doc.tax.hsnDefault,
          isTaxInclusive: doc.tax.isTaxInclusive,
        };
      }

      if (input.shipping !== undefined) {
        changedFields.push("shipping");
        previousValue.shipping = structuredClone({
          isApproved: doc.shipping.isApproved,
          tiers: doc.shipping.tiers,
        });
        if (input.shipping.isApproved !== undefined) {
          doc.shipping.isApproved = input.shipping.isApproved;
        }
        if (input.shipping.tiers) {
          for (const tier of DELIVERY_TIERS) {
            const patch = input.shipping.tiers[tier];
            if (!patch) continue;
            if (patch.isEnabled !== undefined) doc.shipping.tiers[tier].isEnabled = patch.isEnabled;
            if (patch.feePaise !== undefined) doc.shipping.tiers[tier].feePaise = patch.feePaise;
            if (patch.complimentaryThresholdPaise !== undefined) {
              doc.shipping.tiers[tier].complimentaryThresholdPaise =
                patch.complimentaryThresholdPaise;
            }
            if (patch.label !== undefined) doc.shipping.tiers[tier].label = patch.label;
          }
        }
        newValue.shipping = structuredClone({
          isApproved: doc.shipping.isApproved,
          tiers: doc.shipping.tiers,
        });
      }

      if (input.reservation !== undefined) {
        changedFields.push("reservation");
        previousValue.reservation = {
          isApproved: doc.reservation.isApproved,
          durationMinutes: doc.reservation.durationMinutes,
        };
        if (input.reservation.isApproved !== undefined) {
          doc.reservation.isApproved = input.reservation.isApproved;
        }
        if (input.reservation.durationMinutes !== undefined) {
          doc.reservation.durationMinutes = input.reservation.durationMinutes;
        }
        newValue.reservation = {
          isApproved: doc.reservation.isApproved,
          durationMinutes: doc.reservation.durationMinutes,
        };
      }

      if (input.delayedPayment !== undefined) {
        changedFields.push("delayedPayment");
        previousValue.delayedPayment = {
          autoRefundOnLateCapture: doc.delayedPayment.autoRefundOnLateCapture,
          gracePeriodMinutes: doc.delayedPayment.gracePeriodMinutes,
        };
        if (input.delayedPayment.autoRefundOnLateCapture !== undefined) {
          doc.delayedPayment.autoRefundOnLateCapture =
            input.delayedPayment.autoRefundOnLateCapture;
        }
        if (input.delayedPayment.gracePeriodMinutes !== undefined) {
          doc.delayedPayment.gracePeriodMinutes =
            input.delayedPayment.gracePeriodMinutes;
        }
        newValue.delayedPayment = {
          autoRefundOnLateCapture: doc.delayedPayment.autoRefundOnLateCapture,
          gracePeriodMinutes: doc.delayedPayment.gracePeriodMinutes,
        };
      }

      if (input.cod !== undefined) {
        changedFields.push("cod");
        previousValue.cod = {
          isApproved: doc.cod.isApproved,
          isEnabled: doc.cod.isEnabled,
          maxOrderTotalPaise: doc.cod.maxOrderTotalPaise,
        };
        if (input.cod.isApproved !== undefined) doc.cod.isApproved = input.cod.isApproved;
        if (input.cod.isEnabled !== undefined) doc.cod.isEnabled = input.cod.isEnabled;
        if (input.cod.maxOrderTotalPaise !== undefined) {
          doc.cod.maxOrderTotalPaise = input.cod.maxOrderTotalPaise;
        }
        newValue.cod = {
          isApproved: doc.cod.isApproved,
          isEnabled: doc.cod.isEnabled,
          maxOrderTotalPaise: doc.cod.maxOrderTotalPaise,
        };
      }

      // Cross-field approval invariants
      if (
        doc.tax.isApproved &&
        (doc.tax.gstRateBps === null ||
          !Number.isSafeInteger(doc.tax.gstRateBps) ||
          doc.tax.gstRateBps < 0)
      ) {
        throw ApiError.badRequest(
          "Approved tax configuration requires a valid gstRateBps",
          "VALIDATION_ERROR"
        );
      }

      if (doc.shipping.isApproved) {
        for (const tier of DELIVERY_TIERS) {
          const tierCfg = doc.shipping.tiers[tier];
          if (tierCfg.isEnabled && !isValidPaise(tierCfg.feePaise, { allowZero: true })) {
            throw ApiError.badRequest(
              `Enabled shipping tier "${tier}" requires a non-negative integer feePaise`,
              "VALIDATION_ERROR"
            );
          }
        }
      }

      if (
        doc.reservation.isApproved &&
        (doc.reservation.durationMinutes === null || doc.reservation.durationMinutes <= 0)
      ) {
        throw ApiError.badRequest(
          "Approved reservation configuration requires a positive durationMinutes",
          "VALIDATION_ERROR"
        );
      }

      try {
        await doc.save({ session });
      } catch (saveErr) {
        if (
          typeof saveErr === "object" &&
          saveErr !== null &&
          ((saveErr as { name?: string }).name === "VersionError" ||
            (saveErr as { code?: number }).code === 11000)
        ) {
          throw ApiError.conflict(
            "Store configuration changed concurrently; please refresh and retry",
            "STORE_CONFIG_CONFLICT"
          );
        }
        throw saveErr;
      }

      await StoreConfigAuditModel.create(
        [
          {
            configKey: "default",
            changedFields,
            previousValue,
            newValue,
            reason: input.reason,
            ...(input.note ? { note: input.note } : {}),
            adminUser: new Types.ObjectId(adminUserId),
          },
        ],
        { session }
      );

      updatedDto = serializeAdminStoreConfig(doc);
    });
  } catch (error) {
    if (isTransactionUnsupportedError(error)) {
      throw ApiError.internal(
        "Transactional store configuration update is unavailable",
        "TRANSACTION_UNAVAILABLE"
      );
    }
    throw error;
  } finally {
    await session.endSession();
  }

  return updatedDto!;
}

export async function listStoreConfigHistory(
  query: AdminStoreConfigHistoryQuery
): Promise<{
  items: StoreConfigAuditDTO[];
  pagination: { page: number; limit: number; total: number; totalPages: number };
}> {
  const skip = (query.page - 1) * query.limit;
  const [docs, total] = await Promise.all([
    StoreConfigAuditModel.find({ configKey: "default" })
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(query.limit)
      .lean(),
    StoreConfigAuditModel.countDocuments({ configKey: "default" }),
  ]);

  return {
    items: docs.map((doc) => ({
      id: doc._id.toString(),
      configKey: doc.configKey,
      changedFields: doc.changedFields,
      previousValue: doc.previousValue,
      newValue: doc.newValue,
      reason: doc.reason,
      ...(doc.note ? { note: doc.note } : {}),
      adminUserId: doc.adminUser.toString(),
      createdAt: doc.createdAt.toISOString(),
    })),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: Math.max(1, Math.ceil(total / query.limit)),
    },
  };
}
