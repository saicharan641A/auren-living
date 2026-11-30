import React from "react";
import Image from "next/image";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { Category } from "@/types/product.types";
import { cn } from "@/lib/utils";

export interface CategoryCardProps {
  category: Category;
  aspectRatio?: "portrait" | "square" | "landscape";
  className?: string;
}

const aspectClasses = {
  portrait: "aspect-[3/4]",
  square: "aspect-square",
  landscape: "aspect-[16/10]",
};

export const CategoryCard: React.FC<CategoryCardProps> = ({
  category,
  aspectRatio = "portrait",
  className,
}) => {
  return (
    <Link
      href={`/collections/${category.slug}`}
      className={cn(
        "group relative block w-full rounded-card overflow-hidden shadow-card border border-border/60",
        aspectClasses[aspectRatio],
        className
      )}
    >
      {/* Background Image with Zoom Effect */}
      <Image
        src={category.image}
        alt={category.name}
        fill
        sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
        className="object-cover object-center group-hover:scale-105 transition-transform duration-700 ease-out"
      />

      {/* Luxury Gradient Overlay */}
      <div className="absolute inset-0 bg-gradient-to-t from-primary/85 via-primary/25 to-transparent transition-opacity duration-300 group-hover:from-primary/95" />

      {/* Content Container */}
      <div className="absolute inset-0 p-6 flex flex-col justify-end text-primary-foreground">
        <span className="text-[10px] uppercase tracking-[0.2em] font-medium text-accent mb-1.5">
          {category.itemCount} Curated Pieces
        </span>

        <h3 className="text-xl sm:text-2xl font-normal font-heading text-primary-foreground tracking-tight">
          {category.name}
        </h3>

        {category.description && (
          <p className="mt-1 text-xs text-primary-foreground/75 font-light line-clamp-2">
            {category.description}
          </p>
        )}

        <div className="mt-4 inline-flex items-center gap-1.5 text-xs font-medium uppercase tracking-widest text-primary-foreground group-hover:text-accent transition-colors">
          <span>Explore Category</span>
          <ArrowRight className="w-3.5 h-3.5 group-hover:translate-x-1 transition-transform" />
        </div>
      </div>
    </Link>
  );
};
