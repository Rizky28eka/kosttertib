import { describe, expect, it } from "vitest";
import superjson from "superjson";
import { GET as trpcGet, POST as trpcPost } from "./trpc/[trpc]/route";
import { POST as upload } from "./upload/route";
import { GET as readFile } from "./files/[id]/route";
import { callerFor, makeWorld } from "../../test/helpers";

const PNG = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 9, 9, 9, 9]);
const base = "http://localhost/api/trpc";

async function login(email: string) {
  const res = await trpcPost(
    new Request(`${base}/auth.login`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(superjson.serialize({ email, password: "rahasia123" })),
    }),
  );
  expect(res.status).toBe(200);
  const body = (await res.json()) as { result: { data: unknown } };
  return superjson.deserialize(body.result.data as never) as { tokens: { accessToken: string } };
}

async function query(path: string, token?: string) {
  const res = await trpcGet(
    new Request(`${base}/${path}`, { headers: token ? { authorization: `Bearer ${token}` } : {} }),
  );
  return { status: res.status, body: (await res.json()) as { result?: { data: unknown } } };
}

describe("lapisan HTTP (API yang dipakai web dan mobile)", () => {
  it("tanpa token 401; dengan token Bearer data hanya milik sendiri", async () => {
    const w = await makeWorld();
    await callerFor(w.manager).invoices.generate({ period: "2026-03" });
    expect((await query("invoices.list")).status).toBe(401);
    const { tokens } = await login(w.tenantUser.email);
    const r = await query("invoices.list", tokens.accessToken);
    expect(r.status).toBe(200);
    const rows = superjson.deserialize(r.body.result!.data as never) as {
      invoice: { contractId: string };
    }[];
    expect(rows).toHaveLength(1);
    expect(rows[0]!.invoice.contractId).toBe(w.contract.id);
  });

  it("peran tak berwenang menerima 403 dari HTTP, bukan hanya menu tersembunyi", async () => {
    const w = await makeWorld();
    const { tokens } = await login(w.tenantUser.email);
    expect((await query("staff.list", tokens.accessToken)).status).toBe(403);
    expect((await query("audit.list", tokens.accessToken)).status).toBe(403);
  });

  it("unggah foto lalu baca kembali; orang lain tidak bisa membaca", async () => {
    const w = await makeWorld();
    const { tokens } = await login(w.tenantUser.email);
    const bad = await upload(
      new Request("http://localhost/api/upload", {
        method: "POST",
        body: new TextEncoder().encode("bukan gambar"),
      }),
    );
    expect(bad.status).toBe(401);
    const html = await upload(
      new Request("http://localhost/api/upload", {
        method: "POST",
        headers: { authorization: `Bearer ${tokens.accessToken}` },
        body: new TextEncoder().encode("<html>"),
      }),
    );
    expect(html.status).toBe(400);
    const ok = await upload(
      new Request("http://localhost/api/upload", {
        method: "POST",
        headers: { authorization: `Bearer ${tokens.accessToken}` },
        body: PNG,
      }),
    );
    expect(ok.status).toBe(200);
    const { id } = (await ok.json()) as { id: string };
    const get = (token: string) =>
      readFile(
        new Request("http://localhost/x", { headers: { authorization: `Bearer ${token}` } }),
        { params: Promise.resolve({ id }) },
      );
    const mine = await get(tokens.accessToken);
    expect(mine.status).toBe(200);
    expect(mine.headers.get("content-type")).toBe("image/png");
    const other = await login(w.tenant2User.email);
    expect((await get(other.tokens.accessToken)).status).toBe(404);
  });
});
