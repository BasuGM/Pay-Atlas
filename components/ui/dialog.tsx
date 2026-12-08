"use client";

import { X } from "lucide-react";
import * as Dialog from "@radix-ui/react-dialog";
import type { ReactNode } from "react";

export function DialogPanel({ title, children, trigger, className = "", description }: {
  title: string;
  children: ReactNode;
  trigger: ReactNode;
  className?: string;
  description?: string;
}) {
  return (
    <Dialog.Root>
      <Dialog.Trigger asChild>{trigger}</Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Overlay className="dialog-overlay" />
        <Dialog.Content className={`dialog-panel ${className}`}>
          <div className="dialog-heading">
            <Dialog.Title>{title}</Dialog.Title>
            <Dialog.Close asChild><button className="icon-button" type="button" aria-label="Close"><X size={19} /></button></Dialog.Close>
          </div>
          <Dialog.Description className={description ? "dialog-description" : "sr-only"}>
            {description ?? title}
          </Dialog.Description>
          {children}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
