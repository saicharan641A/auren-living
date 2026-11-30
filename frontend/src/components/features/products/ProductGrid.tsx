import React from "react";
import { Product } from "@/types/product.types";
import { ProductCard } from "./ProductCard";
import { cn } from "@/lib/utils";

export interface ProductGridProps {
  products: Product[];
  columns?: 2 | 3 | 4;
  onAddToCart?: (product: Product) => void;
  onQuickView?: (product: Product) => void;
  emptyMessage?: string;
  className?: string;
}

const columnClasses = {
  2: "grid-cols-1 sm:grid-cols-2",
  3: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3",
  4: "grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4",
};

export const ProductGrid: React.FC<ProductGridProps> = ({
  products,
  columns = 4,
  onAddToCart,
  onQuickView,
  emptyMessage = "No furnishings found matching your criteria.",
  className,
}) => {
  if (products.length === 0) {
    return (
      <div className="w-full py-16 text-center text-text-muted text-sm border border-dashed border-border rounded-card bg-surface-subtle">
        {emptyMessage}
      </div>
    );
  }

  return (
    <div className={cn("grid gap-6 sm:gap-8", columnClasses[columns], className)}>
      {products.map((product) => (
        <ProductCard
          key={product.id}
          product={product}
          onAddToCart={onAddToCart}
          onQuickView={onQuickView}
        />
      ))}
    </div>
  );
};
