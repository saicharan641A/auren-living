import { isValidPaise } from "../../utils/money.js";
function serializeVariant(variant) {
    const approved = variant.isPriceApproved === true &&
        isValidPaise(variant.pricePaise, { allowZero: false });
    const validOriginal = approved &&
        isValidPaise(variant.originalPricePaise, { allowZero: false }) &&
        variant.originalPricePaise > variant.pricePaise
        ? variant.originalPricePaise
        : null;
    return {
        variantId: variant.variantId,
        sku: variant.sku,
        name: variant.name,
        hex: variant.hex,
        ...(variant.image ? { image: variant.image } : {}),
        isPriceApproved: approved,
        pricePaise: approved ? variant.pricePaise : null,
        originalPricePaise: validOriginal,
        stockQuantity: variant.stockQuantity,
        inStock: variant.isActive === true && variant.stockQuantity > 0,
        isActive: variant.isActive === true,
    };
}
/**
 * Derives top-level product pricing strictly from active variants.
 * If variants have mixed approval states or any active variant is unapproved,
 * top-level pricePaise and originalPricePaise remain null and isPriceApproved is false.
 */
function deriveTopLevelPricing(serializedVariants) {
    const activeVariants = serializedVariants.filter((v) => v.isActive);
    const inStock = activeVariants.some((v) => v.stockQuantity > 0);
    if (activeVariants.length === 0) {
        return {
            isPriceApproved: false,
            pricePaise: null,
            originalPricePaise: null,
            inStock: false,
        };
    }
    const allActiveApproved = activeVariants.every((v) => v.isPriceApproved && v.pricePaise !== null);
    if (!allActiveApproved) {
        return {
            isPriceApproved: false,
            pricePaise: null,
            originalPricePaise: null,
            inStock,
        };
    }
    let minVariant = activeVariants[0];
    for (const variant of activeVariants) {
        if (variant.pricePaise < minVariant.pricePaise) {
            minVariant = variant;
        }
    }
    return {
        isPriceApproved: true,
        pricePaise: minVariant.pricePaise,
        originalPricePaise: minVariant.originalPricePaise,
        inStock,
    };
}
function resolveCategoryInfo(doc) {
    const cat = doc.categoryDoc || doc.category;
    if (cat && typeof cat === "object" && "name" in cat && "slug" in cat) {
        return { name: cat.name, slug: cat.slug };
    }
    return { name: "", slug: "" };
}
function serializeSpecs(specs) {
    if (!specs)
        return {};
    if (specs instanceof Map) {
        return Object.fromEntries(specs.entries());
    }
    return { ...specs };
}
export function serializeProductSummary(doc) {
    const variants = (doc.variants || []).map(serializeVariant);
    const pricing = deriveTopLevelPricing(variants);
    const categoryInfo = resolveCategoryInfo(doc);
    return {
        id: String(doc._id),
        slug: doc.slug,
        name: doc.name,
        subtitle: doc.subtitle || "",
        category: categoryInfo.name,
        categorySlug: categoryInfo.slug,
        ...(doc.subCategorySlug ? { subCategorySlug: doc.subCategorySlug } : {}),
        isPriceApproved: pricing.isPriceApproved,
        pricePaise: pricing.pricePaise,
        originalPricePaise: pricing.originalPricePaise,
        rating: doc.rating ?? 0,
        reviewCount: doc.reviewCount ?? 0,
        inStock: pricing.inStock,
        isNewArrival: Boolean(doc.isNewArrival),
        isBestseller: Boolean(doc.isBestseller),
        images: doc.images || [],
        materials: doc.materials || [],
        dimensions: doc.dimensions || "",
        variants,
    };
}
export function serializeProductDetail(doc) {
    const summary = serializeProductSummary(doc);
    return {
        ...summary,
        description: doc.description || "",
        specs: serializeSpecs(doc.specs),
        careInstructions: doc.careInstructions || "",
        origin: doc.origin || "",
        leadTime: doc.leadTime || "",
    };
}
export function serializeProductSearchResult(doc) {
    const summary = serializeProductSummary(doc);
    return {
        id: summary.id,
        slug: summary.slug,
        name: summary.name,
        category: summary.category,
        isPriceApproved: summary.isPriceApproved,
        pricePaise: summary.pricePaise,
        image: summary.images[0] || null,
    };
}
