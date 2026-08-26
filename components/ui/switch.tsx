"use client";

import * as React from "react";
import { Switch as S } from "radix-ui";
import { cn } from "@/lib/utils";

export function Switch({
  className,
  ...props
}: React.ComponentProps<typeof S.Root>) {
  return (
    <S.Root
      className={cn(
        "peer inline-flex h-[1.375rem] w-9 shrink-0 cursor-pointer items-center rounded-full border border-transparent",
        "transition-colors duration-200 ease-(--ease-out-soft)",
        "bg-line-strong data-[state=checked]:bg-sage",
        "disabled:cursor-not-allowed disabled:opacity-45",
        className,
      )}
      {...props}
    >
      <S.Thumb
        className={cn(
          "pointer-events-none block size-4.5 rounded-full bg-surface shadow-sm",
          "transition-transform duration-200 ease-(--ease-out-soft)",
          "translate-x-0.5 data-[state=checked]:translate-x-[1.0625rem]",
        )}
      />
    </S.Root>
  );
}
