import { ApiError } from "../../utils/apiError.js";
import {
  addPaise,
  calculateBpsPaise,
  isValidPaise,
  multiplyPaise,
  subtractPaise,
} from "../../utils/money.js";
import { CategoryModel, type CategoryDocument } from "../categories/category.model.js";
import { ProductModel, type ProductDocument } from "../products/product.model.js";
import {
  evaluateCheckoutReadiness,
  getEffectiveStoreConfig,
  type CheckoutBlockingReason,
} from "../storeConfig/storeConfig.service.js";
import type { CheckoutQuoteInput } from "./checkout.validator.js";

export interface CheckoutQuoteLineItemDTO {
  productId: string;
  slug: string;
  name: string;
  variantId: string;
  sku: string;
  variantName: string;
  quantity: number;
  isPriceApproved: boolean;
  unitPricePaise: number | null;
  originalUnitPricePaise: number | null;
  lineTotalPaise: number | null;
}

export interface CheckoutQuoteDTO {
  currency: "INR";
  canPlaceOrder: boolean;
  canInitiatePayment: boolean;
  blockingReasons: CheckoutBlockingReason[];
  items: CheckoutQuoteLineItemDTO[];
  provisionalMerchandiseSubtotalPaise: number | null;
  provisionalSavingsPaise: number | null;
  shipping: {
    tier: CheckoutQuoteInput["deliveryTier"];
    isConfigured: boolean;
    label: string;
    feePaise: number | null;
    isFree: boolean;
  };
  tax: {
    isConfigured: boolean;
    label: string;
    gstRateBps: number | null;
    taxPaise: number | null;
    isTaxInclusive: boolean;
  };
  payableTotalPaise: number | null;
}

export async function calculateCheckoutQuote(
  input: CheckoutQuoteInput
): Promise<CheckoutQuoteDTO> {
  const productIds = Array.from(new Set(input.items.map((item) => item.productId)));
  const products = await ProductModel.find({ _id: { $in: productIds } });

  const productMap = new Map<string, ProductDocument>();
  const categoryIds = new Set<string>();
  for (const product of products) {
    productMap.set(product._id.toString(), product);
    categoryIds.add(product.category.toString());
  }

  const categories =
    categoryIds.size > 0
      ? await CategoryModel.find({ _id: { $in: Array.from(categoryIds) } })
      : [];
  const categoryMap = new Map<string, CategoryDocument>();
  for (const category of categories) {
    categoryMap.set(category._id.toString(), category);
  }

  // Merge duplicate product/variant quantities in quote input before stock check
  const aggregatedQty = new Map<string, number>();
  for (const item of input.items) {
    const key = `${item.productId}::${item.variantId}`;
    aggregatedQty.set(key, (aggregatedQty.get(key) ?? 0) + item.quantity);
  }

  const lineItems: CheckoutQuoteLineItemDTO[] = [];
  const approvedLineTotals: number[] = [];
  const approvedSavings: number[] = [];
  let hasUnapprovedProductPricing = false;

  for (const [key, quantity] of aggregatedQty.entries()) {
    const [productId, variantId] = key.split("::");
    const product = productMap.get(productId);
    if (!product || !product.isPublished || !product.isActive) {
      throw ApiError.notFound("Product not found or unavailable", "CHECKOUT_PRODUCT_UNAVAILABLE");
    }

    const category = categoryMap.get(product.category.toString());
    if (!category || !category.isActive) {
      throw ApiError.notFound("Product category is unavailable", "CHECKOUT_PRODUCT_UNAVAILABLE");
    }

    const variant = product.variants.find((v) => v.variantId === variantId);
    if (!variant || !variant.isActive) {
      throw ApiError.notFound("Selected variant is unavailable", "CHECKOUT_VARIANT_UNAVAILABLE");
    }

    if (variant.stockQuantity < quantity) {
      throw ApiError.conflict("Insufficient stock for requested quantity", "INSUFFICIENT_STOCK", {
        productId,
        variantId,
        availableStock: variant.stockQuantity,
      });
    }

    const approved =
      variant.isPriceApproved === true &&
      isValidPaise(variant.pricePaise, { allowZero: false });

    let unitPricePaise: number | null = null;
    let originalUnitPricePaise: number | null = null;
    let lineTotalPaise: number | null = null;

    if (approved) {
      unitPricePaise = variant.pricePaise as number;
      lineTotalPaise = multiplyPaise(unitPricePaise, quantity);
      approvedLineTotals.push(lineTotalPaise);

      if (
        isValidPaise(variant.originalPricePaise, { allowZero: false }) &&
        (variant.originalPricePaise as number) > unitPricePaise
      ) {
        originalUnitPricePaise = variant.originalPricePaise as number;
        approvedSavings.push(
          multiplyPaise(subtractPaise(originalUnitPricePaise, unitPricePaise), quantity)
        );
      }
    } else {
      hasUnapprovedProductPricing = true;
    }

    lineItems.push({
      productId,
      slug: product.slug,
      name: product.name,
      variantId: variant.variantId,
      sku: variant.sku,
      variantName: variant.name,
      quantity,
      isPriceApproved: approved,
      unitPricePaise,
      originalUnitPricePaise,
      lineTotalPaise,
    });
  }

  const config = await getEffectiveStoreConfig();
  const readiness = evaluateCheckoutReadiness(config, input.deliveryTier);

  const blockingReasons = new Set<CheckoutBlockingReason>(readiness.blockingReasons);
  if (hasUnapprovedProductPricing) {
    blockingReasons.add("UNAPPROVED_PRODUCT_PRICING");
  }

  const provisionalMerchandiseSubtotalPaise = hasUnapprovedProductPricing
    ? null
    : addPaise(...approvedLineTotals);
  const provisionalSavingsPaise = hasUnapprovedProductPricing
    ? null
    : addPaise(...approvedSavings);

  let shippingFeePaise: number | null = null;
  let isFreeShipping = false;
  if (readiness.isShippingReady && provisionalMerchandiseSubtotalPaise !== null) {
    const threshold = readiness.tierConfig.complimentaryThresholdPaise;
    if (threshold !== null && provisionalMerchandiseSubtotalPaise >= threshold) {
      shippingFeePaise = 0;
      isFreeShipping = true;
    } else {
      shippingFeePaise = readiness.tierConfig.feePaise as number;
    }
  }

  let taxPaise: number | null = null;
  if (readiness.isTaxReady && provisionalMerchandiseSubtotalPaise !== null) {
    const rateBps = config.tax.gstRateBps as number;
    taxPaise = config.tax.isTaxInclusive
      ? Math.round((provisionalMerchandiseSubtotalPaise * rateBps) / (10_000 + rateBps))
      : calculateBpsPaise(provisionalMerchandiseSubtotalPaise, rateBps);
  }

  const canPlaceOrder = blockingReasons.size === 0;
  let payableTotalPaise: number | null = null;
  if (
    canPlaceOrder &&
    provisionalMerchandiseSubtotalPaise !== null &&
    shippingFeePaise !== null &&
    taxPaise !== null
  ) {
    payableTotalPaise = config.tax.isTaxInclusive
      ? addPaise(provisionalMerchandiseSubtotalPaise, shippingFeePaise)
      : addPaise(provisionalMerchandiseSubtotalPaise, shippingFeePaise, taxPaise);
  }

  return {
    currency: "INR",
    canPlaceOrder,
    canInitiatePayment: canPlaceOrder,
    blockingReasons: Array.from(blockingReasons),
    items: lineItems,
    provisionalMerchandiseSubtotalPaise,
    provisionalSavingsPaise,
    shipping: {
      tier: input.deliveryTier,
      isConfigured: readiness.isShippingReady,
      label: readiness.isShippingReady
        ? readiness.tierConfig.label
        : "Pending shipping configuration approval",
      feePaise: shippingFeePaise,
      isFree: isFreeShipping,
    },
    tax: {
      isConfigured: readiness.isTaxReady,
      label: readiness.isTaxReady
        ? `GST (${((config.tax.gstRateBps as number) / 100).toFixed(2).replace(/\.00$/, "")}%)`
        : "Pending GST configuration approval",
      gstRateBps: readiness.isTaxReady ? config.tax.gstRateBps : null,
      taxPaise,
      isTaxInclusive: config.tax.isTaxInclusive,
    },
    payableTotalPaise,
  };
}
