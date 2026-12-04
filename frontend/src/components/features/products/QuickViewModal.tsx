"use client";

import React, { useState, useEffect } from "react";
import Image from "next/image";
import { X, Star, ShoppingBag, ShieldCheck, Truck, RefreshCw } from "lucide-react";
import { Product } from "@/types/product.types";
import { Price } from "@/components/ui/Price";
import { Button } from "@/components/ui/Button";
import { paiseToRupees } from "@/lib/api";
import { isProductPurchasable, isVariantPurchasable } from "@/lib/catalog-api";

interface QuickViewContentProps {
  product: Product;
  onClose: () => void;
  onAddToCart: (
    product: Product,
    quantity: number,
    selectedColor?: string,
    variantId?: string
  ) => void;
}

const QuickViewContent: React.FC<QuickViewContentProps> = ({
  product,
  onClose,
  onAddToCart,
}) => {
  const [selectedImageIndex, setSelectedImageIndex] = useState(0);
  const variants = product.variants ?? [];
  const [selectedVariantId, setSelectedVariantId] = useState<string | undefined>(
    variants[0]?.variantId
  );
  const [selectedColor, setSelectedColor] = useState<string | undefined>(
    variants[0]?.name || product.colors?.[0]?.name
  );
  const [quantity, setQuantity] = useState(1);

  const selectedVariant = variants.find((v) => v.variantId === selectedVariantId);
  const currentImage =
    selectedVariant?.image ||
    product.images[selectedImageIndex] ||
    product.images[0] ||
    "/brands/auren-living/logos/logo-mark.svg";

  const displayPriceApproved = selectedVariant
    ? selectedVariant.isPriceApproved === true &&
      typeof selectedVariant.pricePaise === "number" &&
      selectedVariant.pricePaise > 0
    : product.isPriceApproved !== false && product.price > 0;

  const displayPrice = selectedVariant
    ? displayPriceApproved
      ? paiseToRupees(selectedVariant.pricePaise as number)
      : 0
    : product.price;

  const displayOriginalPrice =
    selectedVariant &&
    displayPriceApproved &&
    typeof selectedVariant.originalPricePaise === "number" &&
    selectedVariant.originalPricePaise > (selectedVariant.pricePaise as number)
      ? paiseToRupees(selectedVariant.originalPricePaise)
      : !selectedVariant
      ? product.originalPrice
      : undefined;

  const canAddToCart = selectedVariant
    ? isVariantPurchasable(selectedVariant)
    : isProductPurchasable(product);

  const handleAdd = () => {
    if (!canAddToCart) return;
    onAddToCart(
      product,
      quantity,
      selectedVariant?.name || selectedColor,
      selectedVariant?.variantId
    );
    onClose();
  };

  return (
    <div
      className="relative w-full max-w-4xl max-h-[90vh] overflow-y-auto bg-surface border border-border rounded-card shadow-elevated animate-scaleUp"
      onClick={(e) => e.stopPropagation()}
    >
      {/* Close Button */}
      <button
        type="button"
        onClick={onClose}
        aria-label="Close modal"
        className="absolute top-4 right-4 z-20 p-2 text-text-muted hover:text-primary rounded-btn hover:bg-surface-subtle transition-colors"
      >
        <X className="w-5 h-5 stroke-[1.5]" />
      </button>

      <div className="grid grid-cols-1 md:grid-cols-2">
        {/* Gallery Column */}
        <div className="p-6 sm:p-8 flex flex-col gap-4 bg-surface-subtle/50 border-b md:border-b-0 md:border-r border-border">
          <div className="relative aspect-[4/5] w-full rounded-card overflow-hidden bg-surface border border-border shadow-subtle">
            <Image
              src={currentImage}
              alt={product.name}
              fill
              sizes="(max-width: 768px) 100vw, 50vw"
              className="object-cover object-center"
              priority
            />
          </div>

          {/* Thumbnails */}
          {product.images.length > 1 && (
            <div className="flex gap-2 overflow-x-auto pb-1">
              {product.images.map((img, idx) => (
                <button
                  key={idx}
                  type="button"
                  onClick={() => setSelectedImageIndex(idx)}
                  className={`relative w-16 h-20 rounded-btn overflow-hidden border transition-all shrink-0 ${
                    selectedImageIndex === idx
                      ? "border-primary ring-1 ring-primary"
                      : "border-border hover:border-border-hover opacity-70 hover:opacity-100"
                  }`}
                >
                  <Image
                    src={img}
                    alt={`${product.name} view ${idx + 1}`}
                    fill
                    className="object-cover"
                  />
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Details Column */}
        <div className="p-6 sm:p-8 flex flex-col justify-between space-y-6">
          <div className="space-y-4">
            <div>
              <span className="text-[10px] font-semibold uppercase tracking-[0.2em] text-accent">
                {product.category}
              </span>
              <h2 className="text-xl sm:text-2xl font-normal font-heading text-primary mt-1">
                {product.name}
              </h2>
              {product.subtitle && (
                <p className="text-xs text-text-muted font-light mt-1">
                  {product.subtitle}
                </p>
              )}
            </div>

            {/* Rating */}
            {product.rating && (
              <div className="flex items-center gap-2 text-xs text-text-muted">
                <div className="flex items-center text-accent">
                  {[...Array(5)].map((_, i) => (
                    <Star
                      key={i}
                      className={`w-3.5 h-3.5 ${
                        i < Math.floor(product.rating || 5)
                          ? "fill-accent text-accent"
                          : "text-border"
                      }`}
                    />
                  ))}
                </div>
                <span>{product.rating}</span>
                <span>({product.reviewCount || 24} reviews)</span>
              </div>
            )}

            {/* Price */}
            <div className="pt-2 border-t border-border/60">
              <Price
                price={displayPrice}
                originalPrice={displayOriginalPrice}
                isPriceApproved={displayPriceApproved}
                size="lg"
              />
              {selectedVariant && (
                <p className="mt-1 text-[11px] text-text-muted">
                  SKU: <span className="font-mono">{selectedVariant.sku}</span> ·{" "}
                  {!selectedVariant.isActive
                    ? "Variant unavailable"
                    : selectedVariant.inStock && selectedVariant.stockQuantity > 0
                    ? `${selectedVariant.stockQuantity} in stock`
                    : "Out of stock"}
                </p>
              )}
            </div>

            {/* Variant / Color Selection */}
            {variants.length > 0 ? (
              <div className="space-y-2 pt-2">
                <label className="block text-[11px] font-medium uppercase tracking-widest text-text-muted">
                  Finish: <span className="text-text-main font-semibold">{selectedVariant?.name || selectedColor}</span>
                </label>
                <div className="flex gap-2">
                  {variants.map((v) => (
                    <button
                      key={v.variantId}
                      type="button"
                      onClick={() => {
                        setSelectedVariantId(v.variantId);
                        setSelectedColor(v.name);
                      }}
                      className={`group relative p-0.5 rounded-full border transition-all ${
                        selectedVariantId === v.variantId
                          ? "border-primary ring-2 ring-primary/20"
                          : "border-border hover:border-text-muted"
                      } ${!v.isActive ? "opacity-40" : ""}`}
                      title={v.isActive ? v.name : `${v.name} (Unavailable)`}
                    >
                      <span
                        className="block w-6 h-6 rounded-full"
                        style={{ backgroundColor: v.hex }}
                      />
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              product.colors &&
              product.colors.length > 0 && (
                <div className="space-y-2 pt-2">
                  <label className="block text-[11px] font-medium uppercase tracking-widest text-text-muted">
                    Finish: <span className="text-text-main font-semibold">{selectedColor}</span>
                  </label>
                  <div className="flex gap-2">
                    {product.colors.map((c) => (
                      <button
                        key={c.name}
                        type="button"
                        onClick={() => setSelectedColor(c.name)}
                        className={`group relative p-0.5 rounded-full border transition-all ${
                          selectedColor === c.name
                            ? "border-primary ring-2 ring-primary/20"
                            : "border-border hover:border-text-muted"
                        }`}
                        title={c.name}
                      >
                        <span
                          className="block w-6 h-6 rounded-full"
                          style={{ backgroundColor: c.hex }}
                        />
                      </button>
                    ))}
                  </div>
                </div>
              )
            )}

            {/* Materials & Dimensions */}
            <div className="space-y-2 pt-2 text-xs text-text-muted">
              {product.materials && (
                <p>
                  <span className="text-text-main font-medium">Materials:</span>{" "}
                  {product.materials.join(" • ")}
                </p>
              )}
              {product.dimensions && (
                <p>
                  <span className="text-text-main font-medium">Dimensions:</span>{" "}
                  {product.dimensions}
                </p>
              )}
            </div>
          </div>

          {/* Actions: Quantity & Add to Cart */}
          <div className="space-y-4 pt-4 border-t border-border">
            <div className="flex items-center gap-3">
              <div className="flex items-center border border-border rounded-btn bg-surface">
                <button
                  type="button"
                  onClick={() => setQuantity((q) => Math.max(1, q - 1))}
                  aria-label="Decrease quantity"
                  className="px-3 py-2 text-sm text-text-muted hover:text-primary transition-colors cursor-pointer"
                >
                  -
                </button>
                <span className="px-3 py-2 text-xs font-semibold text-primary min-w-[32px] text-center select-none">
                  {quantity}
                </span>
                <button
                  type="button"
                  onClick={() => setQuantity((q) => q + 1)}
                  aria-label="Increase quantity"
                  className="px-3 py-2 text-sm text-text-muted hover:text-primary transition-colors cursor-pointer"
                >
                  +
                </button>
              </div>

              <Button
                variant="primary"
                size="md"
                onClick={handleAdd}
                disabled={!canAddToCart}
                leftIcon={<ShoppingBag className="w-4 h-4" />}
                className="flex-1"
              >
                {canAddToCart
                  ? "Add to Sanctuary Bag"
                  : !displayPriceApproved
                  ? "Price on Request"
                  : "Unavailable"}
              </Button>
            </div>

            {/* Guarantees */}
            <div className="grid grid-cols-3 gap-2 pt-2 text-[10px] text-text-muted text-center border-t border-border/50">
              <div className="flex flex-col items-center gap-1">
                <Truck className="w-3.5 h-3.5 text-accent" />
                <span>White-Glove Delivery</span>
              </div>
              <div className="flex flex-col items-center gap-1">
                <ShieldCheck className="w-3.5 h-3.5 text-accent" />
                <span>10-Yr Warranty</span>
              </div>
              <div className="flex flex-col items-center gap-1">
                <RefreshCw className="w-3.5 h-3.5 text-accent" />
                <span>30-Day Trial</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export interface QuickViewModalProps {
  product: Product | null;
  isOpen: boolean;
  onClose: () => void;
  onAddToCart: (
    product: Product,
    quantity: number,
    selectedColor?: string,
    variantId?: string
  ) => void;
}

export const QuickViewModal: React.FC<QuickViewModalProps> = ({
  product,
  isOpen,
  onClose,
  onAddToCart,
}) => {
  // Lock body scroll and handle Escape key
  useEffect(() => {
    if (isOpen) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "unset";
    }

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape" && isOpen) {
        onClose();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      document.body.style.overflow = "unset";
    };
  }, [isOpen, onClose]);

  if (!isOpen || !product) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`Quick View for ${product.name}`}
      className="fixed inset-0 z-50 flex items-center justify-center p-4 sm:p-6 lg:p-8 bg-primary/50 backdrop-blur-sm animate-fadeIn"
      onClick={onClose}
    >
      <QuickViewContent
        key={product.id}
        product={product}
        onClose={onClose}
        onAddToCart={onAddToCart}
      />
    </div>
  );
};
