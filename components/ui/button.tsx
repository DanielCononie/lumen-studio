import * as React from "react";
import { Slot } from "radix-ui";
import { cva, type VariantProps } from "class-variance-authority";
import { cn } from "@/lib/utils";

const button = cva(
  [
    "inline-flex items-center justify-center gap-2 whitespace-nowrap",
    "font-medium transition-[background-color,color,border-color,box-shadow,transform]",
    "duration-150 ease-(--ease-out-soft)",
    "disabled:pointer-events-none disabled:opacity-45",
    "active:translate-y-px",
    "[&_svg]:pointer-events-none [&_svg]:shrink-0",
  ],
  {
    variants: {
      variant: {
        primary:
          "bg-accent text-ink-inverse shadow-xs hover:bg-accent-hover active:bg-accent-press",
        secondary:
          "bg-surface text-ink border border-line-strong shadow-xs hover:bg-surface-hover hover:border-ink-muted/50",
        ghost: "text-ink-soft hover:bg-sand hover:text-ink",
        subtle: "bg-sand text-ink hover:bg-line",
        danger:
          "bg-rose text-ink-inverse shadow-xs hover:brightness-95 active:brightness-90",
        link: "text-accent underline decoration-accent-line underline-offset-4 hover:decoration-accent",
      },
      size: {
        sm: "h-8 rounded-sm px-3 text-[0.8125rem] [&_svg]:size-3.5",
        md: "h-10 rounded-md px-4 text-sm [&_svg]:size-4",
        lg: "h-12 rounded-md px-6 text-[0.9375rem] [&_svg]:size-[1.125rem]",
        icon: "size-9 rounded-md [&_svg]:size-4",
      },
    },
    defaultVariants: { variant: "primary", size: "md" },
  },
);

export interface ButtonProps
  extends React.ComponentProps<"button">,
    VariantProps<typeof button> {
  /** Render as the child element (e.g. a Next.js `<Link>`) instead of a `<button>`. */
  asChild?: boolean;
}

export function Button({
  className,
  variant,
  size,
  asChild = false,
  ...props
}: ButtonProps) {
  const Comp = asChild ? Slot.Root : "button";
  return (
    <Comp className={cn(button({ variant, size }), className)} {...props} />
  );
}

export { button as buttonVariants };
