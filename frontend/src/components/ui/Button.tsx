import React from "react";
import { cn } from "@/lib/utils";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "outline" | "ghost" | "accent";
  size?: "sm" | "md" | "lg";
  isLoading?: boolean;
  leftIcon?: React.ReactNode;
  rightIcon?: React.ReactNode;
}

const variantClasses = {
  primary:
    "bg-primary text-primary-foreground hover:bg-primary-hover active:scale-[0.99] shadow-subtle border border-transparent",
  secondary:
    "bg-secondary text-secondary-foreground hover:bg-secondary-hover active:scale-[0.99] border border-transparent",
  outline:
    "bg-transparent text-primary border border-border hover:border-border-hover hover:bg-surface-subtle active:scale-[0.99]",
  ghost:
    "bg-transparent text-text-main hover:bg-surface-subtle hover:text-primary active:scale-[0.99] border border-transparent",
  accent:
    "bg-accent text-accent-foreground hover:bg-accent-hover active:scale-[0.99] shadow-subtle border border-transparent",
};

const sizeClasses = {
  sm: "text-[11px] uppercase tracking-widest font-medium py-2 px-4 h-9 gap-1.5",
  md: "text-xs uppercase tracking-widest font-medium py-3 px-6 h-11 gap-2",
  lg: "text-xs uppercase tracking-widest font-semibold py-4 px-8 h-13 gap-2.5",
};

export const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  (
    {
      variant = "primary",
      size = "md",
      isLoading = false,
      leftIcon,
      rightIcon,
      className,
      disabled,
      children,
      ...props
    },
    ref
  ) => {
    return (
      <button
        ref={ref}
        disabled={disabled || isLoading}
        className={cn(
          "inline-flex items-center justify-center rounded-btn transition-colors duration-200 select-none cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-accent focus-visible:ring-offset-2",
          "disabled:opacity-50 disabled:cursor-not-allowed disabled:pointer-events-none",
          variantClasses[variant],
          sizeClasses[size],
          className
        )}
        {...props}
      >
        {isLoading ? (
          <span className="inline-block w-4 h-4 border-2 border-current border-t-transparent rounded-full animate-spin mr-2" />
        ) : (
          leftIcon && <span className="inline-flex shrink-0">{leftIcon}</span>
        )}
        <span>{children}</span>
        {!isLoading && rightIcon && (
          <span className="inline-flex shrink-0">{rightIcon}</span>
        )}
      </button>
    );
  }
);

Button.displayName = "Button";
