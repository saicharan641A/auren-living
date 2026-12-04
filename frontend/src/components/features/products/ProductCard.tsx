"use client";

import React, { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Heart, ShoppingBag, Eye } from "lucide-react";
import { Product } from "@/types/product.types";
import { Price } from "@/components/ui/Price";
import { isProductPurchasable } from "@/lib/catalog-api";
import { useWishlistStore } from "@/store/wishlist.store";
import { cn } from "@/lib/utils";

export interface ProductCardProps {
  product: Product;
  onAddToCart?: (product: Product) => void;
  onQuickView?: (product: Product) => void;
  className?: string;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  onAddToCart,
  onQuickView,
  className,
}) => {
  const router = useRouter();
  const wishlistIds = useWishlistStore((state) => state.productIds);
  const toggleWishlist = useWishlistStore((state) => state.toggleWishlist);
  const isWishlisted = wishlistIds.includes(product.id);
  const [isHovered, setIsHovered] = useState(false);

  const primaryImage = product.images[0] || "/brands/auren-living/logos/logo-mark.svg";
  const secondaryImage = product.images[1] || primaryImage;
  const productHref = `/products/${encodeURIComponent(product.slug || product.id)}`;
  const purchasable = isProductPurchasable(product);
  const priceApproved = product.isPriceApproved !== false && product.price > 0;

  return (
    <article
      className={cn(
        "group flex flex-col bg-surface border border-border/80 rounded-card overflow-hidden hover:border-border-hover hover:shadow-card transition-all duration-300",
        className
      )}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {/* Media Container */}
      <div className="relative aspect-[4/5] w-full bg-surface-subtle overflow-hidden">
        {/* Badges */}
        <div className="absolute top-3 left-3 z-10 flex flex-col gap-1.5">
          {product.isNewArrival && (
            <span className="text-[10px] uppercase tracking-widest font-semibold px-2 py-0.5 rounded-badge bg-primary text-primary-foreground">
              New
            </span>
          )}
          {product.isBestseller && !product.isNewArrival && (
            <span className="text-[10px] uppercase tracking-widest font-semibold px-2 py-0.5 rounded-badge bg-accent text-accent-foreground">
              Bestseller
            </span>
          )}
        </div>

        {/* Wishlist Button */}
        <button
          type="button"
          onClick={async (e) => {
            e.preventDefault();
            e.stopPropagation();
            const res = await toggleWishlist(product.id);
            if (res.requiresAuth) {
              const redirect =
                typeof window !== "undefined" ? window.location.pathname : "/";
              router.push(`/account/login?redirect=${encodeURIComponent(redirect)}`);
            }
          }}
          aria-label={isWishlisted ? "Remove from wishlist" : "Add to wishlist"}
          className="absolute top-3 right-3 z-10 p-2 rounded-full bg-surface/90 hover:bg-surface text-text-main shadow-subtle backdrop-blur-sm transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent"
        >
          <Heart
            className={cn(
              "w-4 h-4 stroke-[1.5] transition-colors",
              isWishlisted ? "fill-accent text-accent" : "hover:text-primary"
            )}
          />
        </button>

        {/* Product Images with Hover Transition */}
        <Link
          href={productHref}
          className="block w-full h-full relative"
        >
          <Image
            src={primaryImage}
            alt={product.name}
            fill
            sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
            className={cn(
              "object-cover object-center transition-opacity duration-500 ease-out",
              isHovered && product.images.length > 1 ? "opacity-0" : "opacity-100"
            )}
          />
          {product.images.length > 1 && (
            <Image
              src={secondaryImage}
              alt={`${product.name} alternate view`}
              fill
              sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 25vw"
              className={cn(
                "object-cover object-center transition-opacity duration-500 ease-out",
                isHovered ? "opacity-100 scale-105" : "opacity-0"
              )}
            />
          )}
        </Link>

        {/* Hover Quick Action Overlay */}
        <div className="absolute inset-x-3 bottom-3 z-10 flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity duration-200">
          {purchasable ? (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                onAddToCart?.(product);
              }}
              className="flex-1 py-2.5 px-3 bg-primary text-primary-foreground text-[11px] font-medium uppercase tracking-widest rounded-btn flex items-center justify-center gap-1.5 hover:bg-primary-hover shadow-subtle transition-colors"
            >
              <ShoppingBag className="w-3.5 h-3.5" />
              <span>Add to Bag</span>
            </button>
          ) : (
            <Link
              href={productHref}
              className="flex-1 py-2.5 px-3 bg-surface/95 text-primary border border-border text-[11px] font-medium uppercase tracking-widest rounded-btn flex items-center justify-center gap-1.5 hover:bg-surface-subtle shadow-subtle transition-colors"
            >
              <span>{!priceApproved ? "Price on Request" : "Out of Stock"}</span>
            </Link>
          )}

          {onQuickView && (
            <button
              type="button"
              onClick={(e) => {
                e.preventDefault();
                onQuickView(product);
              }}
              aria-label="Quick View"
              className="p-2.5 bg-surface text-primary rounded-btn hover:bg-surface-subtle transition-colors shadow-subtle"
            >
              <Eye className="w-3.5 h-3.5" />
            </button>
          )}
        </div>
      </div>

      {/* Details Container */}
      <div className="p-4 sm:p-5 flex flex-col flex-1 justify-between gap-3">
        <div>
          <p className="text-[10px] font-medium uppercase tracking-[0.2em] text-accent mb-1">
            {product.category}
          </p>
          <h3 className="text-sm font-normal font-heading text-primary line-clamp-1 group-hover:text-accent transition-colors">
            <Link href={productHref}>{product.name}</Link>
          </h3>
          {product.subtitle && (
            <p className="text-xs text-text-muted mt-1 line-clamp-1 font-light">
              {product.subtitle}
            </p>
          )}
        </div>

        <div className="flex items-center justify-between pt-1 border-t border-border/50">
          <Price
            price={product.price}
            originalPrice={product.originalPrice}
            isPriceApproved={product.isPriceApproved}
            size="sm"
          />

          {/* Color swatch indicators */}
          {product.colors && product.colors.length > 0 && (
            <div className="flex items-center gap-1">
              {product.colors.map((color) => (
                <span
                  key={color.name}
                  title={color.name}
                  className="w-2.5 h-2.5 rounded-full border border-border"
                  style={{ backgroundColor: color.hex }}
                />
              ))}
            </div>
          )}
        </div>
      </div>
    </article>
  );
};
