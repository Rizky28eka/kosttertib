"use server";
import { api } from "@/lib/session";
import { run, str } from "@/lib/actions-util";
import { saveUpload } from "@/server/services/files";
import { getDb } from "@/server/db/client";

export async function saveListing(fd: FormData) {
  await run("/listing", async () =>
    (await api()).trpc.listing.save({
      propertyId: str(fd, "propertyId"),
      slug: str(fd, "slug").toLowerCase(),
      published: fd.get("published") === "on",
      contactPhone: str(fd, "contactPhone"),
    }),
  );
}

export async function uploadRoomPhoto(fd: FormData) {
  await run("/listing", async () => {
    const { user, trpc } = await api(["owner", "manager"]);
    const file = fd.get("photo");
    if (!(file instanceof File) || file.size === 0) return;
    const saved = await saveUpload(getDb(), user, new Uint8Array(await file.arrayBuffer()));
    await trpc.listing.setRoomPhoto({ roomId: str(fd, "roomId"), fileId: saved.id });
  });
}
