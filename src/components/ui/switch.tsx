import * as React from "react";
import * as RadixSwitch from "@radix-ui/react-switch";
import { cn } from "@/lib/utils";

export interface SwitchProps
  extends React.ComponentPropsWithoutRef<typeof RadixSwitch.Root> {
  thumbClassName?: string;
}

export const Switch = React.forwardRef<
  React.ElementRef<typeof RadixSwitch.Root>,
  SwitchProps
>(({ className, thumbClassName, ...props }, ref) => (
  <RadixSwitch.Root
    ref={ref}
    className={cn(
      "inline-flex h-6 w-10 items-center rounded-full bg-secondary transition-colors data-[state=checked]:bg-primary",
      className
    )}
    {...props}
  >
    <RadixSwitch.Thumb
      className={cn(
        "block h-5 w-5 translate-x-0.5 rounded-full bg-white transition-transform data-[state=checked]:translate-x-4",
        thumbClassName
      )}
    />
  </RadixSwitch.Root>
));
Switch.displayName = "Switch";
