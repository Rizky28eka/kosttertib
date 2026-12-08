import type { HandoverCondition, HandoverItem } from "@kosttertib/shared";

export const MAX_PHOTOS = 5;

/** Barang di formulir: foto lama berupa id di server, foto baru masih berupa uri perangkat. */
export type DraftItem = {
  name: string;
  condition: HandoverCondition;
  note: string;
  photoIds: string[];
  newPhotos: string[];
};

export const emptyItem = (): DraftItem => ({
  name: "",
  condition: "good",
  note: "",
  photoIds: [],
  newPhotos: [],
});

export const draftItems = (items: HandoverItem[] | undefined): DraftItem[] =>
  items?.length ? items.map((i) => ({ ...i, newPhotos: [] })) : [emptyItem()];

export const photoCount = (i: DraftItem) => i.photoIds.length + i.newPhotos.length;

/** Pemeriksaan awal agar foto tidak diunggah sia-sia; server tetap memeriksa ulang. */
export function formProblem(items: DraftItem[]): string | null {
  if (items.some((i) => !i.name.trim())) return "Isi nama setiap barang";
  const names = items.map((i) => i.name.trim().toLocaleLowerCase("id"));
  if (new Set(names).size !== names.length) return "Nama barang tidak boleh ganda";
  const bare = items.find((i) => i.condition === "damaged" && photoCount(i) === 0);
  if (bare) return `Tambahkan foto untuk ${bare.name.trim()} yang rusak`;
  return null;
}

/**
 * Mengunggah foto baru satu per satu. Setiap yang berhasil langsung dipindah ke photoIds
 * lewat onProgress, sehingga percobaan ulang tidak mengunggahnya lagi.
 */
export async function uploadPhotos(
  items: DraftItem[],
  upload: (uri: string) => Promise<string>,
  onProgress: (items: DraftItem[]) => void,
): Promise<HandoverItem[]> {
  const next = items.map((i) => ({
    ...i,
    photoIds: [...i.photoIds],
    newPhotos: [...i.newPhotos],
  }));
  for (const item of next)
    while (item.newPhotos.length) {
      const id = await upload(item.newPhotos[0]!);
      item.photoIds.push(id);
      item.newPhotos.shift();
      onProgress(next.map((i) => ({ ...i })));
    }
  return next.map(({ name, condition, note, photoIds }) => ({
    name: name.trim(),
    condition,
    note: note.trim(),
    photoIds,
  }));
}
