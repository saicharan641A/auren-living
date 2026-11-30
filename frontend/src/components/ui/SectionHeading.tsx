import React from "react";
import { cn } from "@/lib/utils";

export interface SectionHeadingProps {
  eyebrow?: string;
  title: string;
  description?: string;
  align?: "left" | "center" | "right";
  action?: React.ReactNode;
  className?: string;
}

export const SectionHeading: React.FC<SectionHeadingProps> = ({
  eyebrow,
  title,
  description,
  align = "left",
  action,
  className,
}) => {
  return (
    <div
      className={cn(
        "flex flex-col mb-10 sm:mb-14",
        align === "center" && "items-center text-center",
        align === "right" && "items-end text-right",
        align === "left" && "items-start text-left",
        className
      )}
    >
      <div className={cn(
        "w-full flex flex-col md:flex-row md:items-end justify-between gap-4",
        align === "center" && "md:flex-col md:items-center"
      )}>
        <div className="max-w-2xl">
          {eyebrow && (
            <p className="text-[11px] font-medium uppercase tracking-[0.2em] text-accent mb-2.5">
              {eyebrow}
            </p>
          )}
          <h2 className="text-2xl sm:text-3xl md:text-4xl font-normal font-heading text-primary tracking-tight">
            {title}
          </h2>
          {description && (
            <p className="mt-3 text-sm sm:text-base text-text-muted leading-relaxed font-light">
              {description}
            </p>
          )}
        </div>

        {action && (
          <div className="shrink-0 mt-4 md:mt-0">
            {action}
          </div>
        )}
      </div>
    </div>
  );
};
