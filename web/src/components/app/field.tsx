import { cn } from "cn";
import { Label } from "@/components/ui/label";

/** Label yang membungkus satu kontrol (seperti pola lama), dengan jarak dan tipografi shadcn. */
export function Field({ className, ...props }: React.ComponentProps<typeof Label>) {
  return <Label className={cn("grid gap-1.5", className)} {...props} />;
}

/** Tata letak isian: satu kolom di ponsel, dua kolom di layar lebar. */
export function FormGrid({ className, ...props }: React.ComponentProps<"form">) {
  return <form className={cn("grid gap-4 sm:grid-cols-2", className)} {...props} />;
}
