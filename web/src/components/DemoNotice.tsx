import { Alert, AlertDescription } from "@/components/ui/alert";
import { env } from "@/server/env";

/** Spanduk instalasi demo. Tidak tampil di instalasi biasa. */
export function DemoNotice() {
  if (!env().DEMO_MODE) return null;
  return (
    <Alert role="note" className="rounded-none border-x-0 border-t-0 bg-secondary">
      <AlertDescription className="text-center text-secondary-foreground">
        Mode demo: data contoh fiktif dan direset setiap hari pukul 03.00 WIB (tanpa cadangan).
        Jangan memasukkan data pribadi atau data asli.
      </AlertDescription>
    </Alert>
  );
}
