import { forwardRef } from "react";
import { Button, type ButtonProps } from "./button";
import { Tooltip } from "./tooltip";

/** Icon-only action: `label` is both the accessible name and the tooltip. */
export const IconButton = forwardRef<
  HTMLButtonElement,
  Omit<ButtonProps, "size" | "aria-label"> & { label: string }
>(({ label, variant = "ghost", ...props }, ref) => (
  <Tooltip label={label}>
    <Button ref={ref} size="icon" variant={variant} aria-label={label} {...props} />
  </Tooltip>
));
IconButton.displayName = "IconButton";
