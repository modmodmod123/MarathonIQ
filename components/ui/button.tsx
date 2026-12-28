import { cva, type VariantProps } from "class-variance-authority";
import { LoaderCircle } from "lucide-react";
import { Slot } from "radix-ui";
import type { ComponentProps } from "react";
import { cn } from "@/lib/cn";

const styles = cva(
  "inline-flex items-center justify-center gap-2 rounded-md font-bold whitespace-nowrap transition-colors select-none disabled:pointer-events-none disabled:opacity-50 aria-busy:pointer-events-none [&_svg]:size-4 [&_svg]:shrink-0",
  {
    variants: {
      variant: {
        primary: "bg-brand text-on-brand hover:bg-brand-hover active:bg-brand-hover/85",
        secondary: "border border-muted text-ink hover:border-ink active:bg-elevated",
        ghost: "text-soft hover:bg-elevated hover:text-ink active:bg-card",
        danger: "border border-error/50 text-error hover:bg-error/10 active:bg-error/20",
        link: "text-ink underline decoration-muted underline-offset-4 hover:decoration-brand",
      },
      size: { md: "h-11 px-5 text-[15px]", sm: "h-9 px-3.5 text-sm max-sm:h-11", lg: "h-15 px-8 text-lg [&_svg]:size-5", icon: "size-11", bare: "h-auto p-0" },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);
type Props = ComponentProps<"button"> & VariantProps<typeof styles> & { asChild?: boolean; loading?: boolean };

export function Button({ className, variant, size, asChild, loading, children, disabled, type = "button", ...props }: Props) {
  if (asChild) return <Slot.Root className={cn(styles({ variant, size }), className)} {...props}>{children}</Slot.Root>;
  return (
    <button type={type} className={cn(styles({ variant, size }), className)} aria-busy={loading || undefined} disabled={disabled || loading} {...props}>
      {loading && <LoaderCircle className="animate-spin" aria-hidden />}
      {children}
    </button>
  );
}
