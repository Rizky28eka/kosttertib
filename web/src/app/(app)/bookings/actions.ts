"use server";
import { api } from "@/lib/session";
import { int, run, str } from "@/lib/actions-util";

const BACK = "/bookings";
const trpc = async () => (await api()).trpc;

export async function createBooking(fd: FormData) {
  await run(BACK, async () => (await trpc()).bookings.create({ roomId: str(fd, "roomId") }));
}
export async function cancelBooking(fd: FormData) {
  await run(BACK, async () => (await trpc()).bookings.cancel({ id: str(fd, "id") }));
}
export async function confirmDp(fd: FormData) {
  await run(BACK, async () => (await trpc()).bookings.confirmDp({ id: str(fd, "id") }));
}
export async function convertBooking(fd: FormData) {
  await run(BACK, async () =>
    (await trpc()).bookings.convert({
      id: str(fd, "id"),
      startDate: str(fd, "startDate"),
      endDate: str(fd, "endDate"),
      dueDay: int(fd, "dueDay") ?? 5,
      deposit: int(fd, "deposit") ?? 0,
    }),
  );
}
export async function joinWaitlist(fd: FormData) {
  await run(BACK, async () =>
    (await trpc()).bookings.joinWaitlist({ propertyId: str(fd, "propertyId") }),
  );
}
export async function leaveWaitlist(fd: FormData) {
  await run(BACK, async () => (await trpc()).bookings.leaveWaitlist({ id: str(fd, "id") }));
}
export async function saveBookingSettings(fd: FormData) {
  await run(BACK, async () =>
    (await trpc()).settings.update({
      bookingDp: int(fd, "bookingDp"),
      bookingHoldHours: int(fd, "bookingHoldHours"),
    }),
  );
}
export async function setPriority(fd: FormData) {
  await run(BACK, async () =>
    (await trpc()).bookings.setPriority({ id: str(fd, "id"), priority: int(fd, "priority") ?? 0 }),
  );
}
export async function offerRoom(fd: FormData) {
  await run(BACK, async () =>
    (await trpc()).bookings.offer({ entryId: str(fd, "entryId"), roomId: str(fd, "roomId") }),
  );
}
