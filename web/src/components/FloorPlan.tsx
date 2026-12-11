"use client";
import { useState } from "react";
import { FLOOR_GRID, ROOM_STATUS_LABEL, type RoomStatus } from "@kosttertib/shared";
import { cn } from "cn";
import { Button } from "@/components/ui/button";

const CELL: Record<RoomStatus | "empty", string> = {
  empty: "border-dashed bg-transparent text-muted-foreground hover:bg-accent",
  available: "border-success/40 bg-success/10 text-success hover:bg-success/20",
  occupied: "bg-secondary text-secondary-foreground hover:bg-secondary/80",
  maintenance: "border-warning/40 bg-warning/10 text-warning hover:bg-warning/20",
};

export type PlanRoom = {
  id: string;
  number: string;
  status: RoomStatus;
  x: number | null;
  y: number | null;
};

type Cell = { x: number; y: number };

export function FloorPlan({
  floorId,
  propertyId,
  rooms,
  save,
}: {
  floorId: string;
  propertyId: string;
  /** Kamar di lantai ini (berposisi) dan kamar properti yang belum ditaruh (x/y kosong). */
  rooms: PlanRoom[];
  save: (fd: FormData) => void | Promise<void>;
}) {
  const [cells, setCells] = useState<Record<string, Cell>>(() =>
    Object.fromEntries(
      rooms.flatMap((r) => (r.x === null || r.y === null ? [] : [[r.id, { x: r.x, y: r.y }]])),
    ),
  );
  const [selected, setSelected] = useState<string | null>(null);

  const at = (x: number, y: number) =>
    rooms.find((r) => cells[r.id]?.x === x && cells[r.id]?.y === y);
  const unplaced = rooms.filter((r) => !cells[r.id]);
  const layout = rooms.flatMap((r) => (cells[r.id] ? [{ roomId: r.id, ...cells[r.id]! }] : []));
  // Tampilkan satu baris cadangan di bawah kamar terbawah, minimal empat baris.
  const rows = Math.min(FLOOR_GRID.rows, Math.max(4, ...layout.map((c) => c.y + 2)));

  const place = (x: number, y: number) => {
    if (!selected) return;
    setCells((c) => ({ ...c, [selected]: { x, y } }));
    setSelected(null);
  };
  const remove = () => {
    if (!selected) return;
    setCells(({ [selected]: _removed, ...rest }) => rest);
    setSelected(null);
  };

  return (
    <div className="grid gap-4">
      <p className="m-0 text-sm text-muted-foreground" aria-live="polite">
        {selected
          ? `Kamar ${rooms.find((r) => r.id === selected)?.number} dipilih. Ketuk sel kosong untuk menaruhnya.`
          : "Pilih kamar, lalu ketuk sel tujuan."}
      </p>
      {(unplaced.length > 0 || (selected && cells[selected])) && (
        <div className="flex flex-wrap gap-2">
          {unplaced.map((r) => (
            <Button
              key={r.id}
              type="button"
              variant="outline"
              size="sm"
              aria-pressed={selected === r.id}
              className="aria-pressed:border-ring aria-pressed:ring-2 aria-pressed:ring-ring/50"
              onClick={() => setSelected(r.id)}
            >
              Pilih kamar {r.number}
            </Button>
          ))}
          {selected && cells[selected] && (
            <Button type="button" variant="outline" size="sm" onClick={remove}>
              Keluarkan dari denah
            </Button>
          )}
        </div>
      )}
      <div className="overflow-x-auto">
        <div
          className="grid min-w-[26rem] gap-1.5"
          style={{ gridTemplateColumns: `repeat(${FLOOR_GRID.cols}, minmax(0, 1fr))` }}
        >
          {Array.from({ length: rows * FLOOR_GRID.cols }, (_, i) => {
            const x = i % FLOOR_GRID.cols;
            const y = Math.floor(i / FLOOR_GRID.cols);
            const room = at(x, y);
            const where = `kolom ${x + 1} baris ${y + 1}`;
            return room ? (
              <Button
                key={i}
                type="button"
                variant="outline"
                aria-pressed={selected === room.id}
                aria-label={`Kamar ${room.number}, ${ROOM_STATUS_LABEL[room.status]}, ${where}`}
                className={cn(
                  "h-14 flex-col gap-0 px-1 aria-pressed:ring-2 aria-pressed:ring-ring",
                  CELL[room.status],
                )}
                onClick={() => setSelected(room.id)}
              >
                <b>{room.number}</b>
                <small className="text-[0.65rem] font-normal">
                  {ROOM_STATUS_LABEL[room.status]}
                </small>
              </Button>
            ) : (
              <Button
                key={i}
                type="button"
                variant="outline"
                aria-label={`Sel kosong ${where}`}
                className={cn("h-14", CELL.empty)}
                onClick={() => place(x, y)}
              />
            );
          })}
        </div>
      </div>
      <form action={save}>
        <input type="hidden" name="floorId" value={floorId} />
        <input type="hidden" name="propertyId" value={propertyId} />
        <input type="hidden" name="layout" value={JSON.stringify(layout)} />
        <Button type="submit">Simpan denah</Button>
      </form>
    </div>
  );
}
