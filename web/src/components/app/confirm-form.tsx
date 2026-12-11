"use client";

import { Button } from "@/components/ui/button";
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/components/ui/alert-dialog";

/**
 * Aksi berbahaya dengan konfirmasi. Server Action tetap yang mengeksekusi (dan memeriksa izin);
 * dialog hanya mencegah klik yang tidak disengaja.
 */
export function ConfirmForm({
  action,
  fields,
  trigger,
  title,
  description,
  confirmLabel,
  size = "sm",
  children,
}: {
  action: (formData: FormData) => void | Promise<void>;
  fields: Record<string, string>;
  trigger: string;
  title: string;
  description: string;
  confirmLabel?: string;
  size?: "sm" | "default";
  /** Isian tambahan yang ikut terkirim, mis. pilihan nasib deposit. */
  children?: React.ReactNode;
}) {
  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button
          variant="outline"
          size={size}
          type="button"
          className="text-destructive hover:text-destructive"
        >
          {trigger}
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>{title}</AlertDialogTitle>
          <AlertDialogDescription>{description}</AlertDialogDescription>
        </AlertDialogHeader>
        <form action={action} className="grid gap-4">
          {Object.entries(fields).map(([k, v]) => (
            <input key={k} type="hidden" name={k} value={v} />
          ))}
          {children}
          <AlertDialogFooter>
            <AlertDialogCancel type="button">Batal</AlertDialogCancel>
            <Button variant="destructive" type="submit">
              {confirmLabel ?? trigger}
            </Button>
          </AlertDialogFooter>
        </form>
      </AlertDialogContent>
    </AlertDialog>
  );
}
