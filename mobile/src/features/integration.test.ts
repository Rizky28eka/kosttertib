/**
 * Menjalankan tindakan layar mobile terhadap server sungguhan berisi data seed.
 * Dilewati bila tidak diatur: KT_API=http://localhost:3157 pnpm test
 */
import { createTRPCClient, httpBatchLink } from "@trpc/client";
import superjson from "superjson";
import { describe, expect, it } from "vitest";
import type { AppRouter } from "../../../web/src/server/trpc/app";
import { routeFor } from "./notifications";
import { emptyItem, uploadPhotos } from "./handover-form";
import {
  agreementCards,
  bookingCards,
  handoverCards,
  joinCards,
  paymentCards,
  waitlistCards,
  vacantCards,
  type Api,
} from "./cards";

const BASE = process.env.KT_API;
const PASSWORD = process.env.SEED_PASSWORD ?? "demo12345";
const link = (token?: string) =>
  httpBatchLink({
    url: `${BASE}/api/trpc`,
    transformer: superjson,
    headers: token ? { authorization: `Bearer ${token}` } : {},
  });

async function as(email: string) {
  const anon = createTRPCClient<AppRouter>({ links: [link()] });
  const r = await anon.auth.login.mutate({
    email: `${email}@demo.kosttertib.test`,
    password: PASSWORD,
  });
  return createTRPCClient<AppRouter>({ links: [link(r.tokens.accessToken)] }) as unknown as Api;
}
async function token(email: string) {
  const anon = createTRPCClient<AppRouter>({ links: [link()] });
  const r = await anon.auth.login.mutate({
    email: `${email}@demo.kosttertib.test`,
    password: PASSWORD,
  });
  return { authorization: `Bearer ${r.tokens.accessToken}` };
}
// PNG 1x1 piksel.
const PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==",
  "base64",
);
const act = (
  card: { actions: { label: string; run: (v: Record<string, string>) => unknown }[] },
  label: string,
  v: Record<string, string> = {},
) => card.actions.find((a) => a.label === label)!.run(v);

describe.skipIf(!BASE)("integrasi mobile dengan server", () => {
  it("serah terima: pengelola membuat, penghuni menyetujui lewat kartu", async () => {
    const [mgr, tenant] = [await as("pengelola"), await as("penghuni1")];
    const [mine] = await tenant.contracts.list.query();
    const h = await mgr.handovers.save.mutate({
      contractId: mine!.contract.id,
      type: "checkin",
      items: [{ name: "Kasur", condition: "good" }],
    });
    const card = handoverCards(await tenant.handovers.list.query(), "tenant", tenant).find(
      (c) => c.id === h.id,
    )!;
    await act(card, "Setujui daftar ini");
    const after = (await mgr.handovers.list.query()).find((x) => x.id === h.id)!;
    expect(after.confirmedAt).toBeTruthy();
    await expect(
      tenant.handovers.override.mutate({ id: h.id, reason: "tidak boleh sama sekali" }),
    ).rejects.toThrow(/berwenang/);
  });

  it("serah terima berfoto: unggah, simpan, dan hanya yang berhak melihat fotonya", async () => {
    const mgr = await as("pengelola");
    const auth = await token("pengelola");
    const mine = (await (await as("penghuni2")).contracts.list.query())[0]!;
    const items = await uploadPhotos(
      [{ ...emptyItem(), name: "Jendela", condition: "damaged", newPhotos: ["a", "b"] }],
      async () => {
        const res = await fetch(`${BASE}/api/upload`, {
          method: "POST",
          headers: { ...auth, "content-type": "image/png" },
          body: PNG,
        });
        return ((await res.json()) as { id: string }).id;
      },
      () => {},
    );
    await mgr.handovers.save.mutate({ contractId: mine.contract.id, type: "checkin", items });
    const url = `${BASE}/api/files/${items[0]!.photoIds[0]}`;
    const seen = await fetch(url, { headers: await token("penghuni2") });
    expect(seen.status).toBe(200);
    expect(Buffer.from(await seen.arrayBuffer()).equals(PNG)).toBe(true);
    expect((await fetch(url, { headers: await token("penghuni1") })).status).not.toBe(200);
    expect((await fetch(url)).status).not.toBe(200);
  });

  it("pemesanan: calon memesan, pengelola menandai uang muka; kontrak ditandatangani", async () => {
    const [mgr, prospect] = [await as("pengelola"), await as("calon")];
    const rooms = await prospect.rooms.list.query();
    await act(vacantCards(rooms, "prospect", prospect)[0]!, "Pesan kamar");
    const booking = (await mgr.bookings.list.query()).find((b) => b.status === "pending_dp")!;
    await act(bookingCards([booking], "manager", mgr)[0]!, "Tandai uang muka diterima");
    const mine = (await prospect.bookings.list.query()).find((b) => b.id === booking.id)!;
    expect(mine.status).toBe("confirmed");
    await act(bookingCards([mine], "prospect", prospect)[0]!, "Batalkan");
    expect((await mgr.bookings.list.query()).find((b) => b.id === booking.id)!.dpOutcome).toBe(
      "forfeited",
    );
    await expect(prospect.payments.list.query()).rejects.toThrow(/berwenang/);
  });

  it("kontrak digital: penghuni baru menandatangani lewat kartu", async () => {
    const mgr = await as("pengelola");
    const email = `mobile-${Date.now()}`;
    const t = await mgr.tenants.create.mutate({
      name: "Rina Mobile",
      account: { email: `${email}@demo.kosttertib.test`, password: PASSWORD },
    });
    const room = (await mgr.rooms.list.query({ status: "available" }))[0]!;
    const draft = await mgr.agreements.create.mutate({
      roomId: room.id,
      tenantId: t!.id,
      startDate: "2027-01-01",
      endDate: "2027-06-30",
    });
    const tenant = await as(email);
    const card = agreementCards(await tenant.agreements.list.query(), "tenant", tenant)[0]!;
    await act(card, "Tandatangani", { fullName: "Rina Mobile", password: PASSWORD });
    const signed = (await tenant.agreements.list.query()).find((a) => a.id === draft!.id)!;
    expect(signed.status).toBe("signed");
  });

  it("bukti bayar: penghuni mengirim, pengelola menolak dengan alasan lalu menerima yang baru", async () => {
    const [mgr, tenant] = [await as("pengelola"), await as("penghuni1")];
    const auth = await token("penghuni1");
    const unpaid = (await tenant.invoices.list.query()).find((i) => i.invoice.status === "unpaid")!;
    const send = async () => {
      const res = await fetch(`${BASE}/api/upload`, {
        method: "POST",
        headers: { ...auth, "content-type": "image/png" },
        body: PNG,
      });
      return tenant.payments.submit.mutate({
        invoiceId: unpaid.invoice.id,
        amount: 1000,
        proofFileId: ((await res.json()) as { id: string }).id,
      });
    };
    const card = async (id: string) =>
      paymentCards(await mgr.payments.list.query(), "manager", mgr).find((c) => c.id === id)!;
    const first = await send();
    expect((await card(first.id)).photos).toHaveLength(1);
    await act(await card(first.id), "Tolak", { note: "Foto tidak terbaca" });
    expect((await card(first.id)).badge?.text).toBe("Ditolak");
    const second = await send();
    await act(await card(second.id), "Konfirmasi");
    expect((await card(second.id)).badge?.text).toBe("Diterima");
  });

  it("daftar tunggu: calon mengantre, pengelola memberi prioritas dan menawarkan kamar", async () => {
    const [mgr, prospect] = [await as("pengelola"), await as("calon")];
    const property = (await prospect.properties.list.query())[0]!;
    // Kamar sendiri: tes lain bisa sudah memakai semua kamar seed.
    await mgr.rooms.create.mutate({
      propertyId: property.id,
      number: `T${Date.now() % 100000}`,
      priceMonthly: 900_000,
    });
    await act(joinCards([property], prospect)[0]!, "Masuk daftar tunggu");
    const entry = async () =>
      waitlistCards(
        await mgr.bookings.waitlist.query(),
        await mgr.rooms.list.query({ status: "available" }),
        "manager",
        mgr,
      )[0]!;
    await act(await entry(), "Ubah prioritas", { priority: "3" });
    const ready = await entry();
    expect(ready.lines).toContain("Prioritas 3");
    const offer = ready.actions.find((a) => a.label.startsWith("Tawarkan"))!;
    await act(ready, offer.label);
    expect(await prospect.bookings.waitlist.query()).toHaveLength(0);
    expect((await prospect.bookings.list.query()).some((b) => b.status === "pending_dp")).toBe(
      true,
    );
  });

  it("notifikasi: keputusan pembayaran sampai ke penghuni dan bisa ditandai terbaca", async () => {
    const tenant = await as("penghuni1");
    const { items, unread } = await tenant.notifications.list.query();
    expect(unread).toBeGreaterThan(0);
    const decision = items.find((n) => n.title === "Pembayaran ditolak")!;
    expect(routeFor(decision.link, "tenant")).toBe("/(tabs)/tagihan");
    await tenant.notifications.markAllRead.mutate();
    expect((await tenant.notifications.list.query()).unread).toBe(0);
  });
});
