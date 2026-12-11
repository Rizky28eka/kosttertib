import Link from "next/link";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";

/** Tab yang berpindah halaman lewat tautan (URL jadi sumber kebenaran, bukan state klien). */
export function LinkTabs({
  value,
  label,
  items,
}: {
  value: string;
  label: string;
  items: { value: string; href: string; label: string }[];
}) {
  return (
    <Tabs value={value} aria-label={label}>
      <TabsList className="h-auto flex-wrap justify-start">
        {items.map((i) => (
          <TabsTrigger key={i.value} value={i.value} asChild>
            <Link href={i.href}>{i.label}</Link>
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
