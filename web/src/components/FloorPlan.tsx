"use client";
import { useState } from "react";
import { FLOOR_GRID, ROOM_STATUS_LABEL, type RoomStatus } from "@kosttertib/shared";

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
    <div>
      <p className="muted" aria-live="polite">
        {selected
          ? `Kamar ${rooms.find((r) => r.id === selected)?.number} dipilih. Ketuk sel kosong untuk menaruhnya.`
          : "Pilih kamar, lalu ketuk sel tujuan."}
      </p>
      <div className="plan-tray">
        {unplaced.map((r) => (
          <button
            key={r.id}
            type="button"
            className="secondary"
            aria-pressed={selected === r.id}
            onClick={() => setSelected(r.id)}
          >
            Pilih kamar {r.number}
          </button>
        ))}
        {selected && cells[selected] && (
          <button type="button" className="secondary" onClick={remove}>
            Keluarkan dari denah
          </button>
        )}
      </div>
      <div className="table-wrap">
        <div className="plan" style={{ gridTemplateColumns: `repeat(${FLOOR_GRID.cols}, 1fr)` }}>
          {Array.from({ length: rows * FLOOR_GRID.cols }, (_, i) => {
            const x = i % FLOOR_GRID.cols;
            const y = Math.floor(i / FLOOR_GRID.cols);
            const room = at(x, y);
            const where = `kolom ${x + 1} baris ${y + 1}`;
            return room ? (
              <button
                key={i}
                type="button"
                className={`plan-cell ${room.status}`}
                aria-pressed={selected === room.id}
                aria-label={`Kamar ${room.number}, ${ROOM_STATUS_LABEL[room.status]}, ${where}`}
                onClick={() => setSelected(room.id)}
              >
                <b>{room.number}</b>
                <small>{ROOM_STATUS_LABEL[room.status]}</small>
              </button>
            ) : (
              <button
                key={i}
                type="button"
                className="plan-cell empty"
                aria-label={`Sel kosong ${where}`}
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
        <button type="submit">Simpan denah</button>
      </form>
    </div>
  );
}
