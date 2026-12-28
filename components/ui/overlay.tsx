"use client";
import { X } from "lucide-react";
import { AlertDialog, Dialog as D, DropdownMenu, Tabs as T, Tooltip as TT } from "radix-ui";
import type { ComponentProps, ReactNode } from "react";
import { cn } from "@/lib/cn";
import { Button } from "./button";

const overlay = "fixed inset-0 z-50 bg-bg/80 animate-fade";
const panel = "fixed z-50 inset-x-0 bottom-0 max-h-[92dvh] overflow-y-auto rounded-t-lg border bg-card p-5 animate-rise sm:inset-auto sm:top-1/2 sm:left-1/2 sm:w-[calc(100%-32px)] sm:max-w-lg sm:-translate-x-1/2 sm:-translate-y-1/2 sm:rounded-lg sm:p-6 sm:animate-fade";

export function Dialog({ trigger, title, description, children, open, onOpenChange }: { trigger?: ReactNode; title: string; description?: string; children: ReactNode; open?: boolean; onOpenChange?: (o: boolean) => void }) {
  return (
    <D.Root open={open} onOpenChange={onOpenChange}>
      {trigger && <D.Trigger asChild>{trigger}</D.Trigger>}
      <D.Portal>
        <D.Overlay className={overlay} />
        <D.Content className={panel} {...(description ? {} : { "aria-describedby": undefined })}>
          <div className="mb-4 flex items-start justify-between gap-4">
            <div><D.Title className="text-xl font-semibold">{title}</D.Title>{description && <D.Description className="mt-1 text-[15px] text-soft">{description}</D.Description>}</div>
            <D.Close asChild><Button variant="ghost" size="icon" className="-mt-2 -mr-2" aria-label="Close"><X /></Button></D.Close>
          </div>
          {children}
        </D.Content>
      </D.Portal>
    </D.Root>
  );
}
export function Confirm({ trigger, title, description, confirmLabel, onConfirm, danger }: { trigger: ReactNode; title: string; description: string; confirmLabel: string; onConfirm: () => void; danger?: boolean }) {
  return (
    <AlertDialog.Root>
      <AlertDialog.Trigger asChild>{trigger}</AlertDialog.Trigger>
      <AlertDialog.Portal>
        <AlertDialog.Overlay className={overlay} />
        <AlertDialog.Content className={panel}>
          <AlertDialog.Title className="text-xl font-semibold">{title}</AlertDialog.Title>
          <AlertDialog.Description className="mt-2 text-[15px] text-soft">{description}</AlertDialog.Description>
          <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <AlertDialog.Cancel asChild><Button variant="secondary">Cancel</Button></AlertDialog.Cancel>
            <AlertDialog.Action asChild><Button variant={danger ? "danger" : "primary"} onClick={onConfirm}>{confirmLabel}</Button></AlertDialog.Action>
          </div>
        </AlertDialog.Content>
      </AlertDialog.Portal>
    </AlertDialog.Root>
  );
}
export function Tooltip({ content, children }: { content: ReactNode; children: ReactNode }) {
  return (
    <TT.Provider delayDuration={200}><TT.Root><TT.Trigger asChild>{children}</TT.Trigger>
      <TT.Portal><TT.Content sideOffset={6} className="z-50 max-w-64 rounded-md border bg-elevated px-3 py-2 text-sm text-ink animate-fade">{content}</TT.Content></TT.Portal>
    </TT.Root></TT.Provider>
  );
}
export const Tabs = T.Root;
export const TabsContent = ({ className, ...p }: ComponentProps<typeof T.Content>) => <T.Content className={cn("pt-6", className)} {...p} />;
export const TabsList = ({ className, ...p }: ComponentProps<typeof T.List>) => <T.List className={cn("-mx-4 flex gap-1 overflow-x-auto border-b px-4 sm:mx-0 sm:px-0", className)} {...p} />;
export const TabsTrigger = ({ className, ...p }: ComponentProps<typeof T.Trigger>) => <T.Trigger className={cn("-mb-px h-11 shrink-0 border-b-2 border-transparent px-3 text-[15px] font-medium text-soft hover:text-ink data-[state=active]:border-lime data-[state=active]:text-ink", className)} {...p} />;

export const Menu = DropdownMenu.Root;
export const MenuTrigger = DropdownMenu.Trigger;
export const MenuContent = ({ className, ...p }: ComponentProps<typeof DropdownMenu.Content>) => <DropdownMenu.Portal><DropdownMenu.Content align="end" sideOffset={8} collisionPadding={12} className={cn("z-50 min-w-52 rounded-lg border bg-elevated p-1.5 animate-fade", className)} {...p} /></DropdownMenu.Portal>;
export const MenuItem = ({ className, ...p }: ComponentProps<typeof DropdownMenu.Item>) => <DropdownMenu.Item className={cn("flex min-h-10 cursor-pointer items-center gap-2.5 rounded-sm px-3 text-[15px] outline-none data-highlighted:bg-card [&_svg]:size-4 [&_svg]:text-soft", className)} {...p} />;
export const MenuLabel = ({ className, ...p }: ComponentProps<typeof DropdownMenu.Label>) => <DropdownMenu.Label className={cn("px-3 py-2 text-sm text-soft", className)} {...p} />;
export const MenuSeparator = () => <DropdownMenu.Separator className="my-1.5 h-px bg-line" />;
