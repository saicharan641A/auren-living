import type { OrderDocument, OrderStatus, PaymentMethod, PaymentStatus } from "./order.model.js";
import type { DeliveryTier } from "../storeConfig/storeConfig.model.js";

export interface OrderItemDTO {
  productId: string;
  productName: string;
  productSlug: string;
  variantId: string;
  sku: string;
  variantName: string;
  variantHex: string;
  image?: string;
  quantity: number;
  unitPricePaise: number;
  originalUnitPricePaise: number | null;
  lineTotalPaise: number;
}

export interface OrderDTO {
  id: string;
  orderReference: string;
  orderStatus: OrderStatus;
  paymentStatus: PaymentStatus;
  paymentMethod: PaymentMethod;
  currency: "INR";
  merchandiseSubtotalPaise: number;
  savingsPaise: number;
  shippingFeePaise: number;
  taxPaise: number;
  gstRateBps: number;
  isTaxInclusive: boolean;
  totalPaise: number;
  customer: OrderDocument["customer"];
  shippingAddress: OrderDocument["shippingAddress"];
  delivery: {
    tier: DeliveryTier;
    label: string;
    window?: string;
    notes?: string;
  };
  shipment?: {
    carrier: string;
    trackingNumber: string;
    trackingUrl?: string;
    dispatchedAt?: string;
    estimatedDelivery?: string;
    notes?: string;
  };
  poReference?: string;
  items: OrderItemDTO[];
  reservationExpiresAt: string | null;
  inventoryReleased: boolean;
  createdAt: string;
}

export function serializeOrder(doc: OrderDocument): OrderDTO {
  return {
    id: doc._id.toString(),
    orderReference: doc.orderReference,
    orderStatus: doc.orderStatus,
    paymentStatus: doc.paymentStatus,
    paymentMethod: doc.paymentMethod,
    currency: doc.currency,
    merchandiseSubtotalPaise: doc.merchandiseSubtotalPaise,
    savingsPaise: doc.savingsPaise,
    shippingFeePaise: doc.shippingFeePaise,
    taxPaise: doc.taxPaise,
    gstRateBps: doc.gstRateBps,
    isTaxInclusive: doc.isTaxInclusive,
    totalPaise: doc.totalPaise,
    customer: doc.customer,
    shippingAddress: doc.shippingAddress,
    delivery: doc.delivery,
    ...(doc.shipment
      ? {
          shipment: {
            carrier: doc.shipment.carrier,
            trackingNumber: doc.shipment.trackingNumber,
            ...(doc.shipment.trackingUrl ? { trackingUrl: doc.shipment.trackingUrl } : {}),
            ...(doc.shipment.dispatchedAt
              ? { dispatchedAt: doc.shipment.dispatchedAt.toISOString() }
              : {}),
            ...(doc.shipment.estimatedDelivery
              ? { estimatedDelivery: doc.shipment.estimatedDelivery }
              : {}),
            ...(doc.shipment.notes ? { notes: doc.shipment.notes } : {}),
          },
        }
      : {}),
    ...(doc.poReference ? { poReference: doc.poReference } : {}),
    items: doc.items.map((item) => ({
      productId: item.product.toString(),
      productName: item.productName,
      productSlug: item.productSlug,
      variantId: item.variantId,
      sku: item.sku,
      variantName: item.variantName,
      variantHex: item.variantHex,
      ...(item.image ? { image: item.image } : {}),
      quantity: item.quantity,
      unitPricePaise: item.unitPricePaise,
      originalUnitPricePaise: item.originalUnitPricePaise,
      lineTotalPaise: item.lineTotalPaise,
    })),
    reservationExpiresAt: doc.reservationExpiresAt
      ? doc.reservationExpiresAt.toISOString()
      : null,
    inventoryReleased: doc.inventoryReleased,
    createdAt: doc.createdAt.toISOString(),
  };
}
