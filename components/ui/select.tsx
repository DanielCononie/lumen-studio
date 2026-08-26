"use client";

import * as React from "react";
import { Select as S } from "radix-ui";
import { Check, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

export const Select = S.Root;
export const SelectValue = S.Value;
export const SelectGroup = S.Group;

export function SelectTrigger({
  className,
  children,
  ...props
}: React.ComponentProps<typeof S.Trigger>) {
  return (
    <S.Trigger
      className={cn(
        "flex h-10 w-full items-center justify-between gap-2 rounded-md border border-line-strong bg-surface px-3 text-sm text-ink",
        "transition-[border-color,box-shadow] duration-150 hover:border-ink-muted/50",
        "data-[state=open]:border-accent data-[state=open]:ring-3 data-[state=open]:ring-accent/12",
        "data-[placeholder]:text-ink-muted/70",
        "disabled:cursor-not-allowed disabled:bg-canvas-sunk",
        className,
      )}
      {...props}
    >
      {children}
      <S.Icon asChild>
        <ChevronDown className="size-4 shrink-0 text-ink-muted" />
      </S.Icon>
    </S.Trigger>
  );
}

export function SelectContent({
  className,
  children,
  position = "popper",
  ...props
}: React.ComponentProps<typeof S.Content>) {
  return (
    <S.Portal>
      <S.Content
        position={position}
        sideOffset={6}
        className={cn(
          "z-50 max-h-72 min-w-(--radix-select-trigger-width) overflow-hidden rounded-md border border-line bg-surface shadow-lg",
          "data-[state=open]:animate-fade-in",
          className,
        )}
        {...props}
      >
        <S.Viewport className="p-1">{children}</S.Viewport>
      </S.Content>
    </S.Portal>
  );
}

export function SelectItem({
  className,
  children,
  ...props
}: React.ComponentProps<typeof S.Item>) {
  return (
    <S.Item
      className={cn(
        "relative flex cursor-pointer select-none items-center rounded-sm py-2 pl-3 pr-8 text-sm text-ink outline-none",
        "data-[highlighted]:bg-sand data-[disabled]:pointer-events-none data-[disabled]:opacity-45",
        className,
      )}
      {...props}
    >
      <S.ItemText>{children}</S.ItemText>
      <S.ItemIndicator className="absolute right-2.5 flex items-center">
        <Check className="size-3.5 text-accent" />
      </S.ItemIndicator>
    </S.Item>
  );
}

export function SelectLabel({
  className,
  ...props
}: React.ComponentProps<typeof S.Label>) {
  return (
    <S.Label
      className={cn("text-overline px-3 pb-1 pt-2 text-ink-muted", className)}
      {...props}
    />
  );
}
