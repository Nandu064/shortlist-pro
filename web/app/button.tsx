import { Slot } from "@radix-ui/react-slot";
import { cva, type VariantProps } from "class-variance-authority";
import { twMerge } from "tailwind-merge";
const variants = cva(
  "inline-flex items-center justify-center gap-2 rounded-xl text-sm font-semibold transition-colors disabled:opacity-50",
  {
    variants: {
      variant: {
        default: "action",
        outline: "outlineBtn",
        ghost: "ghost",
        danger: "danger",
      },
    },
    defaultVariants: { variant: "default" },
  },
);
export function Button({
  variant,
  className,
  asChild = false,
  ...props
}: React.ComponentProps<"button"> &
  VariantProps<typeof variants> & { asChild?: boolean }) {
  const Comp = asChild ? Slot : "button";
  return (
    <Comp className={twMerge(variants({ variant }), className)} {...props} />
  );
}
