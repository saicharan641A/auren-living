import { isValidPaise } from "../../utils/money.js";
import {
  StoreConfigModel,
  type DeliveryTier,
  type ShippingTierConfig,
  type StoreConfigState,
} from "./storeConfig.model.js";
import {
  serializeStoreConfig,
  type PublicStoreConfigDTO,
} from "./storeConfig.serializer.js";

export type CheckoutBlockingReason =
  | "UNAPPROVED_PRODUCT_PRICING"
  | "INR_PRICING_APPROVAL_PENDING"
  | "TAX_CONFIGURATION_PENDING"
  | "SHIPPING_CONFIGURATION_PENDING"
  | "RESERVATION_CONFIGURATION_PENDING"
  | "COD_CONFIGURATION_PENDING";

const DEFAULT_PENDING_STORE_CONFIG: StoreConfigState = {
  isPricingApproved: false,
  tax: {
    isApproved: false,
    gstRateBps: null,
    hsnDefault: null,
    isTaxInclusive: false,
  },
  shipping: {
    isApproved: false,
    tiers: {
      "white-glove": {
        isEnabled: false,
        feePaise: null,
        complimentaryThresholdPaise: null,
        label: "White-Glove Delivery",
      },
      expedited: {
        isEnabled: false,
        feePaise: null,
        complimentaryThresholdPaise: null,
        label: "Expedited Courier",
      },
      "studio-pickup": {
        isEnabled: false,
        feePaise: null,
        complimentaryThresholdPaise: null,
        label: "Studio Pickup",
      },
    },
  },
  reservation: {
    isApproved: false,
    durationMinutes: null,
  },
  delayedPayment: {
    autoRefundOnLateCapture: false,
    gracePeriodMinutes: null,
  },
  cod: {
    isApproved: false,
    isEnabled: false,
    maxOrderTotalPaise: null,
  },
};

export async function getEffectiveStoreConfig(): Promise<StoreConfigState> {
  const doc = await StoreConfigModel.findOne({ key: "default" }).lean();
  if (!doc) {
    return structuredClone(DEFAULT_PENDING_STORE_CONFIG);
  }

  return {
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
        "white-glove": doc.shipping?.tiers?.["white-glove"] ?? DEFAULT_PENDING_STORE_CONFIG.shipping.tiers["white-glove"],
        expedited: doc.shipping?.tiers?.expedited ?? DEFAULT_PENDING_STORE_CONFIG.shipping.tiers.expedited,
        "studio-pickup": doc.shipping?.tiers?.["studio-pickup"] ?? DEFAULT_PENDING_STORE_CONFIG.shipping.tiers["studio-pickup"],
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
  };
}

export async function getPublicStoreConfig(): Promise<PublicStoreConfigDTO> {
  const config = await getEffectiveStoreConfig();
  return serializeStoreConfig(config);
}

export function evaluateCheckoutReadiness(
  config: StoreConfigState,
  deliveryTier: DeliveryTier,
  paymentMethod?: "card" | "upi" | "cod"
): {
  isPricingReady: boolean;
  isTaxReady: boolean;
  isShippingReady: boolean;
  isReservationReady: boolean;
  isCodReady: boolean;
  blockingReasons: CheckoutBlockingReason[];
  tierConfig: ShippingTierConfig;
} {
  const blockingReasons: CheckoutBlockingReason[] = [];

  const isPricingReady = config.isPricingApproved === true;
  if (!isPricingReady) {
    blockingReasons.push("INR_PRICING_APPROVAL_PENDING");
  }

  const isTaxReady =
    config.tax.isApproved === true &&
    typeof config.tax.gstRateBps === "number" &&
    Number.isSafeInteger(config.tax.gstRateBps) &&
    config.tax.gstRateBps >= 0;
  if (!isTaxReady) {
    blockingReasons.push("TAX_CONFIGURATION_PENDING");
  }

  const tierConfig = config.shipping.tiers[deliveryTier];
  const isShippingReady =
    config.shipping.isApproved === true &&
    Boolean(tierConfig?.isEnabled) &&
    isValidPaise(tierConfig.feePaise, { allowZero: true });
  if (!isShippingReady) {
    blockingReasons.push("SHIPPING_CONFIGURATION_PENDING");
  }

  const isReservationReady =
    config.reservation.isApproved === true &&
    typeof config.reservation.durationMinutes === "number" &&
    Number.isSafeInteger(config.reservation.durationMinutes) &&
    config.reservation.durationMinutes > 0;

  if (paymentMethod !== "cod" && !isReservationReady) {
    blockingReasons.push("RESERVATION_CONFIGURATION_PENDING");
  }

  const isCodReady = config.cod.isApproved === true && config.cod.isEnabled === true;
  if (paymentMethod === "cod" && !isCodReady) {
    blockingReasons.push("COD_CONFIGURATION_PENDING");
  }

  return {
    isPricingReady,
    isTaxReady,
    isShippingReady,
    isReservationReady,
    isCodReady,
    blockingReasons,
    tierConfig,
  };
}
