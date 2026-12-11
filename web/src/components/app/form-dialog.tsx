"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

/**
 * Tombol yang membuka dialog berisi formulir. Formulirnya (Server Action) dirender di server dan
 * dikirim sebagai children; setelah dikirim, halaman dimuat ulang sehingga dialog tertutup.
 */
export function FormDialog({
  trigger,
  title,
  description,
  children,
  variant = "default",
}: {
  trigger: string;
  title: string;
  description?: string;
  children: React.ReactNode;
  variant?: "default" | "outline";
}) {
  const [open, setOpen] = useState(false);
  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button variant={variant}>{trigger}</Button>
      </DialogTrigger>
      <DialogContent className="max-h-[90dvh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          <DialogDescription>{description ?? "Isi data lalu simpan."}</DialogDescription>
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}
