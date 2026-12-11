import { CircleAlert } from "lucide-react";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Badge } from "@/components/ui/badge";

/** Pesan galat dari Server Action (?e=...). */
export function ErrorNotice({ message }: { message?: string }) {
  if (!message) return null;
  return (
    <Alert variant="destructive" role="alert">
      <CircleAlert />
      <AlertDescription>{message}</AlertDescription>
    </Alert>
  );
}

/** Keadaan kosong: satu kalimat yang menjelaskan mengapa kosong. */
export function EmptyState({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-lg border border-dashed px-4 py-8 text-center text-sm text-muted-foreground">
      {children}
    </p>
  );
}

export type Tone = "ok" | "bad" | "warn" | "";
const TONE = { ok: "success", bad: "danger", warn: "warning", "": "outline" } as const;

/** Lencana status dengan warna dari token desain. */
export function StatusBadge({ tone = "", children }: { tone?: Tone; children: React.ReactNode }) {
  return <Badge variant={TONE[tone]}>{children}</Badge>;
}
