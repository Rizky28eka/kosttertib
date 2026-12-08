"use client";
import { useState } from "react";
import {
  formatRupiah,
  HANDOVER_CONDITION_LABEL,
  HANDOVER_CONDITIONS,
  type HandoverCondition,
  type HandoverItem,
} from "@kosttertib/shared";

const blank = (name = ""): HandoverItem => ({ name, condition: "good", note: "", photoIds: [] });

type Row = HandoverItem & { key: number };

export function HandoverForm({
  contractId,
  type,
  deposit,
  initial,
  initialDeduction,
  save,
}: {
  contractId: string;
  type: "checkin" | "checkout";
  deposit: number;
  initial: HandoverItem[];
  initialDeduction: number;
  save: (fd: FormData) => void | Promise<void>;
}) {
  const [rows, setRows] = useState<Row[]>(() =>
    (initial.length ? initial : [blank("Kasur"), blank("Lemari"), blank("Kunci kamar")]).map(
      (item, key) => ({ ...item, key }),
    ),
  );
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(0);

  const patch = (key: number, change: (row: Row) => Partial<Row>) =>
    setRows((all) => all.map((r) => (r.key === key ? { ...r, ...change(r) } : r)));

  // Foto diunggah satu per satu agar formulir tidak melampaui batas ukuran kiriman.
  async function attach(key: number, file: File | undefined) {
    if (!file) return;
    setError(null);
    setBusy((n) => n + 1);
    try {
      const res = await fetch("/api/upload", { method: "POST", body: file });
      const body = (await res.json()) as { id?: string; error?: string };
      if (!res.ok || !body.id) throw new Error(body.error ?? "Unggah gagal");
      patch(key, (r) => ({ photoIds: [...r.photoIds, body.id!] }));
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unggah gagal");
    } finally {
      setBusy((n) => n - 1);
    }
  }

  return (
    <form action={save}>
      <input type="hidden" name="contractId" value={contractId} />
      <input type="hidden" name="type" value={type} />
      <input
        type="hidden"
        name="items"
        value={JSON.stringify(rows.map(({ key: _key, ...item }) => item))}
      />
      {error && (
        <p className="err" role="alert">
          {error}
        </p>
      )}
      {rows.map((r, i) => (
        <fieldset key={r.key} className="card grid-fields">
          <legend>Barang {i + 1}</legend>
          <label>
            Nama barang {i + 1}
            <input
              value={r.name}
              required
              maxLength={80}
              onChange={(e) => patch(r.key, () => ({ name: e.target.value }))}
            />
          </label>
          <label>
            Kondisi barang {i + 1}
            <select
              value={r.condition}
              onChange={(e) =>
                patch(r.key, () => ({ condition: e.target.value as HandoverCondition }))
              }
            >
              {HANDOVER_CONDITIONS.map((c) => (
                <option key={c} value={c}>
                  {HANDOVER_CONDITION_LABEL[c]}
                </option>
              ))}
            </select>
          </label>
          <label>
            Catatan barang {i + 1}
            <input
              value={r.note}
              maxLength={300}
              onChange={(e) => patch(r.key, () => ({ note: e.target.value }))}
            />
          </label>
          <label>
            Foto barang {i + 1}
            <input
              type="file"
              accept="image/jpeg,image/png,image/webp"
              disabled={r.photoIds.length >= 5}
              onChange={(e) => {
                void attach(r.key, e.target.files?.[0]);
                e.target.value = "";
              }}
            />
          </label>
          <div className="row-actions">
            {r.photoIds.map((id, n) => (
              <span key={id}>
                <a href={`/api/files/${id}`} target="_blank" rel="noreferrer">
                  Foto {n + 1}
                </a>{" "}
                <button
                  type="button"
                  className="secondary"
                  aria-label={`Lepas foto ${n + 1} barang ${i + 1}`}
                  onClick={() =>
                    patch(r.key, (row) => ({ photoIds: row.photoIds.filter((x) => x !== id) }))
                  }
                >
                  Lepas
                </button>
              </span>
            ))}
            <button
              type="button"
              className="secondary"
              aria-label={`Hapus barang ${i + 1}`}
              onClick={() => setRows((all) => all.filter((x) => x.key !== r.key))}
            >
              Hapus
            </button>
          </div>
        </fieldset>
      ))}
      <div className="row-actions">
        <button
          type="button"
          className="secondary"
          onClick={() =>
            setRows((all) => [
              ...all,
              { ...blank(), key: Math.max(-1, ...all.map((r) => r.key)) + 1 },
            ])
          }
        >
          Tambah barang
        </button>
      </div>
      {type === "checkout" && (
        <label>
          Potongan deposit (maksimal {formatRupiah(deposit)})
          <input
            name="deductionAmount"
            type="number"
            min={0}
            max={deposit}
            defaultValue={initialDeduction}
          />
        </label>
      )}
      <p>
        <button type="submit" disabled={busy > 0 || rows.length === 0}>
          {busy > 0 ? "Mengunggah foto..." : "Simpan draf"}
        </button>
      </p>
    </form>
  );
}
