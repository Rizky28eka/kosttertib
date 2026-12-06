import React from "react";
import TestRenderer, { act, type ReactTestInstance } from "react-test-renderer";
import { describe, expect, it, vi } from "vitest";
import { ThemeProvider } from "../theme/ThemeProvider";
import { t } from "../ui/strings";
import { AuthScreen } from "./Auth";
import { ForgotScreen } from "./Forgot";
import { OtpScreen, RoomCodeScreen } from "./NotConnected";
import { Onboarding } from "./Onboarding";

(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

function mount(ui: React.ReactElement) {
  let r!: TestRenderer.ReactTestRenderer;
  act(() => {
    r = TestRenderer.create(<ThemeProvider>{ui}</ThemeProvider>);
  });
  const root = r.root;
  const byLabel = (label: string, role?: string): ReactTestInstance => {
    const hits = root.findAll(
      (n) =>
        typeof n.type === "string" &&
        n.props.accessibilityLabel === label &&
        (!role || n.props.accessibilityRole === role),
    );
    if (!hits.length) throw new Error(`tidak ada elemen berlabel "${label}"`);
    return hits[0]!;
  };
  const texts = () =>
    root
      .findAll((n) => (n.type as unknown) === "Text")
      .map((n) => [n.props.children].flat().join(""));
  const press = async (label: string, role?: string) => {
    await act(async () => {
      await byLabel(label, role).props.onPress();
    });
  };
  const type = async (label: string, v: string) => {
    await act(async () => {
      byLabel(label).props.onChangeText(v);
    });
  };
  return { root, byLabel, texts, press, type };
}

const noop = async () => null;
const disabled = (el: ReactTestInstance) => !!el.props.accessibilityState?.disabled;

describe("Perkenalan", () => {
  it("3 slide dengan teks dari berkas terjemahan; Lanjut lalu Mulai memanggil selesai sekali", async () => {
    const done = vi.fn();
    const s = mount(<Onboarding onDone={done} />);
    expect(s.texts()).toContain(t.onboarding.slides[0]!.title);
    await s.press(t.onboarding.next);
    expect(s.texts()).toContain(t.onboarding.slides[1]!.title);
    await s.press(t.onboarding.next);
    expect(s.texts()).toContain(t.onboarding.slides[2]!.title);
    expect(s.byLabel(t.onboarding.page(3, 3))).toBeTruthy();
    expect(done).not.toHaveBeenCalled();
    await s.press(t.onboarding.start);
    expect(done).toHaveBeenCalledTimes(1);
  });
  it("Lewati langsung selesai; target sentuh minimal 44 pt", async () => {
    const done = vi.fn();
    const s = mount(<Onboarding onDone={done} />);
    expect(s.byLabel(t.onboarding.skip).props.style.minHeight).toBeGreaterThanOrEqual(44);
    expect(s.byLabel(t.onboarding.next).props.style.minHeight).toBeGreaterThanOrEqual(44);
    await s.press(t.onboarding.skip);
    expect(done).toHaveBeenCalledTimes(1);
  });
});

describe("Masuk dan daftar", () => {
  const props = { onForgot: vi.fn(), onRoomCode: vi.fn(), onSocial: vi.fn(noop) };

  it("keadaan kosong: tombol nonaktif sampai isian sah", async () => {
    const onLogin = vi.fn(noop);
    const s = mount(<AuthScreen {...props} onLogin={onLogin} onRegister={noop} />);
    expect(disabled(s.byLabel(t.login.submit, "button"))).toBe(true);
    await s.type("Email", "a@b.id");
    expect(disabled(s.byLabel(t.login.submit, "button"))).toBe(true);
    await s.type(t.login.password, "x");
    expect(disabled(s.byLabel(t.login.submit, "button"))).toBe(false);
  });

  it("galat tampil sebagai alert dan sama untuk semua kegagalan kredensial", async () => {
    const onLogin = vi.fn(async () => t.auth.errCredentials);
    const s = mount(<AuthScreen {...props} onLogin={onLogin} onRegister={noop} />);
    await s.type("Email", "a@b.id");
    await s.type(t.login.password, "salah");
    await s.press(t.login.submit, "button");
    expect(onLogin).toHaveBeenCalledWith("a@b.id", "salah");
    expect(s.texts()).toContain(t.auth.errCredentials);
  });

  it("memuat: tombol nonaktif dan berlabel Memuat selama permintaan berjalan", async () => {
    let release!: (v: string | null) => void;
    const onLogin = vi.fn(() => new Promise<string | null>((r) => (release = r)));
    const s = mount(<AuthScreen {...props} onLogin={onLogin} onRegister={noop} />);
    await s.type("Email", "a@b.id");
    await s.type(t.login.password, "x");
    await act(async () => {
      void s.byLabel(t.login.submit, "button").props.onPress();
    });
    expect(disabled(s.byLabel(t.common.loading, "button"))).toBe(true);
    await act(async () => release(null));
    expect(disabled(s.byLabel(t.login.submit, "button"))).toBe(false);
  });

  it("kata sandi bisa ditampilkan dan disembunyikan", async () => {
    const s = mount(<AuthScreen {...props} onLogin={noop} onRegister={noop} />);
    const field = () => s.byLabel(t.login.password);
    expect(field().props.secureTextEntry).toBe(true);
    await s.press(t.auth.showPassword);
    expect(field().props.secureTextEntry).toBe(false);
    await s.press(t.auth.hidePassword);
    expect(field().props.secureTextEntry).toBe(true);
  });

  it("daftar: wajib setuju syarat, ada indikator kekuatan, dan berhasil kembali ke tab masuk", async () => {
    const onRegister = vi.fn(noop);
    const s = mount(<AuthScreen {...props} onLogin={noop} onRegister={onRegister} />);
    await s.press(t.auth.tabRegister, "tab");
    await s.type(t.auth.name, "Siti Aminah");
    await s.type(t.auth.orgCode, "Kos-Melati");
    await s.type("Email", "siti@contoh.id");
    await s.type(t.login.password, "abcdefg1");
    expect(s.byLabel(t.auth.strengthLabel("Cukup"))).toBeTruthy();
    // Kotak syarat belum tercentang secara bawaan.
    expect(s.byLabel(t.auth.termsPrefix).props.accessibilityState.checked).toBe(false);
    expect(disabled(s.byLabel(t.auth.submitRegister))).toBe(true);
    await s.press(t.auth.termsPrefix);
    expect(disabled(s.byLabel(t.auth.submitRegister))).toBe(false);
    await s.press(t.auth.submitRegister);
    expect(onRegister).toHaveBeenCalledWith({
      name: "Siti Aminah",
      orgSlug: "kos-melati",
      email: "siti@contoh.id",
      password: "abcdefg1",
    });
    expect(s.texts()).toContain(t.auth.registered);
    expect(s.byLabel(t.auth.tabLogin).props.accessibilityState.selected).toBe(true);
  });

  it("tautan lupa kata sandi dan kode kamar tersedia dengan sentuh ≥ 44 pt", async () => {
    const onForgot = vi.fn();
    const onRoomCode = vi.fn();
    const s = mount(
      <AuthScreen
        onLogin={noop}
        onRegister={noop}
        onForgot={onForgot}
        onRoomCode={onRoomCode}
        onSocial={noop}
      />,
    );
    expect(s.byLabel(t.auth.forgot).props.style.minHeight).toBeGreaterThanOrEqual(44);
    await s.press(t.auth.forgot);
    expect(onForgot).toHaveBeenCalled();
    await s.press(`${t.auth.roomCode} (${t.notConnected.badge.toLowerCase()})`);
    expect(onRoomCode).toHaveBeenCalled();
  });
});

describe("Masuk sosial", () => {
  it("Apple lalu Google, ukuran sama dan minimal 44 pt; kode kos dikirim dari tab Daftar", async () => {
    const onSocial = vi.fn(async () => null);
    const s = mount(
      <AuthScreen
        onLogin={noop}
        onRegister={noop}
        onForgot={vi.fn()}
        onRoomCode={vi.fn()}
        onSocial={onSocial}
      />,
    );
    const labels = s.root
      .findAll((n) => typeof n.type === "string" && n.props.accessibilityRole === "button")
      .map((n) => n.props.accessibilityLabel as string);
    expect(labels.indexOf(t.auth.apple)).toBeLessThan(labels.indexOf(t.auth.google));
    const a = s.byLabel(t.auth.apple).props.style;
    const g = s.byLabel(t.auth.google).props.style;
    expect(a.minHeight).toBe(g.minHeight);
    expect(a.minHeight).toBeGreaterThanOrEqual(44);
    await s.press(t.auth.google);
    expect(onSocial).toHaveBeenLastCalledWith("google", undefined);
    await s.press(t.auth.tabRegister, "tab");
    await s.type(t.auth.orgCode, "Kos-Melati");
    await s.press(t.auth.apple);
    expect(onSocial).toHaveBeenLastCalledWith("apple", "kos-melati");
  });
  it("galat penyedia tampil jelas", async () => {
    const s = mount(
      <AuthScreen
        onLogin={noop}
        onRegister={noop}
        onForgot={vi.fn()}
        onRoomCode={vi.fn()}
        onSocial={async () => t.auth.socialNotConfigured}
      />,
    );
    await s.press(t.auth.apple);
    expect(s.texts()).toContain(t.auth.socialNotConfigured);
  });
});

describe("Lupa kata sandi", () => {
  it("minta petunjuk lalu atur ulang; galat server tampil", async () => {
    const onRequest = vi.fn(noop);
    const onReset = vi.fn(async () => "Token tidak sah");
    const s = mount(
      <ForgotScreen onRequest={onRequest} onReset={onReset} onBack={() => undefined} />,
    );
    expect(disabled(s.byLabel(t.forgot.send))).toBe(true);
    await s.type("Email", "a@b.id");
    await s.press(t.forgot.send);
    expect(onRequest).toHaveBeenCalledWith("a@b.id");
    expect(s.texts()).toContain(t.forgot.sent);
    await s.type(t.forgot.token, "token-panjang-sekali");
    await s.type(t.forgot.newPassword, "abcdefg1");
    await s.press(t.forgot.reset);
    expect(onReset).toHaveBeenCalledWith("token-panjang-sekali", "abcdefg1");
    expect(s.texts()).toContain("Token tidak sah");
  });
});

describe("Layar belum tersambung", () => {
  it("kode kamar dan OTP diberi tanda jelas dan tidak bisa dikirim", async () => {
    const a = mount(<RoomCodeScreen onBack={() => undefined} />);
    expect(a.texts()).toContain(t.notConnected.badge);
    expect(disabled(a.byLabel(t.login.submit, "button"))).toBe(true);
    const b = mount(<OtpScreen onBack={() => undefined} seconds={30} />);
    expect(b.texts()).toContain(t.notConnected.badge);
    expect(b.texts()).toContain(t.notConnected.resendIn(30));
    expect(disabled(b.byLabel(t.notConnected.verify))).toBe(true);
  });
});
