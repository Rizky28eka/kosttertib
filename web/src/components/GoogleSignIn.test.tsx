// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, waitFor } from "@testing-library/react";
import { toast } from "sonner";
import { GoogleSignIn } from "./GoogleSignIn";

vi.mock("sonner", () => ({ toast: { error: vi.fn() } }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
  delete window.google;
  document.head.querySelectorAll("script").forEach((s) => s.remove());
});

function fakeGoogle() {
  const calls: {
    cfg: Parameters<NonNullable<typeof window.google>["accounts"]["id"]["initialize"]>[0];
  }[] = [];
  const render = vi.fn();
  window.google = {
    accounts: { id: { initialize: (cfg) => calls.push({ cfg }), renderButton: render } },
  };
  return { calls, render };
}

describe("GoogleSignIn (T2d.13)", () => {
  it("menyiapkan tombol dengan ID klien dan nonce acak yang cukup panjang", async () => {
    const g = fakeGoogle();
    render(<GoogleSignIn clientId="klien.apps.googleusercontent.com" signIn={vi.fn()} />);
    await waitFor(() => expect(g.calls).toHaveLength(1));
    expect(g.calls[0]!.cfg.client_id).toBe("klien.apps.googleusercontent.com");
    expect(g.calls[0]!.cfg.nonce).toMatch(/^[0-9a-f]{32}$/);
    expect(g.render).toHaveBeenCalledOnce();
  });

  it("mengirim token, nonce yang sama, dan kode kos ke server; galat server ditampilkan", async () => {
    const g = fakeGoogle();
    const signIn = vi.fn().mockResolvedValue({ error: "Masuk gagal. Coba lagi." });
    render(<GoogleSignIn clientId="k" signIn={signIn} />);
    await waitFor(() => expect(g.calls).toHaveLength(1));
    (screen.getByLabelText(/Kode kos/) as HTMLInputElement).value = " kos-melati ";
    await g.calls[0]!.cfg.callback({ credential: "token-sangat-panjang-dari-google" });
    expect(signIn).toHaveBeenCalledWith({
      idToken: "token-sangat-panjang-dari-google",
      nonce: g.calls[0]!.cfg.nonce,
      orgSlug: "kos-melati",
    });
    expect(toast.error).toHaveBeenCalledWith("Masuk gagal. Coba lagi.");
  });

  it("tanpa token dari Google tidak memanggil server", async () => {
    const g = fakeGoogle();
    const signIn = vi.fn();
    render(<GoogleSignIn clientId="k" signIn={signIn} />);
    await waitFor(() => expect(g.calls).toHaveLength(1));
    await g.calls[0]!.cfg.callback({});
    expect(signIn).not.toHaveBeenCalled();
    expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/tidak mengirim token/));
  });

  it("bila skrip Google gagal dimuat, pengguna diarahkan ke email dan kata sandi", async () => {
    render(<GoogleSignIn clientId="k" signIn={vi.fn()} />);
    document.head.querySelector("script")!.dispatchEvent(new Event("error"));
    await waitFor(() =>
      expect(toast.error).toHaveBeenCalledWith(expect.stringMatching(/email dan kata sandi/)),
    );
  });
});
