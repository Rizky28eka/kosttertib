"use server";
import { api } from "@/lib/session";
import { int, run, str } from "@/lib/actions-util";

const back = (fd: FormData) => `/floors?p=${encodeURIComponent(str(fd, "propertyId"))}`;

export async function createFloor(fd: FormData) {
  await run(back(fd), async () =>
    (await api()).trpc.floors.create({
      propertyId: str(fd, "propertyId"),
      number: int(fd, "number") ?? 1,
      name: str(fd, "name"),
    }),
  );
}

export async function deleteFloor(fd: FormData) {
  await run(back(fd), async () => (await api()).trpc.floors.delete({ id: str(fd, "id") }));
}

export async function saveLayout(fd: FormData) {
  await run(back(fd), async () =>
    (await api()).trpc.floors.saveLayout({
      floorId: str(fd, "floorId"),
      // Bentuk isinya divalidasi skema di server.
      rooms: JSON.parse(str(fd, "layout") || "[]"),
    }),
  );
}

export async function deleteProperty(fd: FormData) {
  await run("/floors", async () => (await api()).trpc.properties.delete({ id: str(fd, "id") }));
}
