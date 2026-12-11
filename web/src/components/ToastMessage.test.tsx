// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, render } from "@testing-library/react";
import { toast } from "sonner";
import { ToastMessage } from "./ToastMessage";

vi.mock("sonner", () => ({ toast: { error: vi.fn(), success: vi.fn() } }));

afterEach(() => {
  cleanup();
  vi.clearAllMocks();
});

describe("ToastMessage", () => {
  it("menampilkan galat sebagai toast, dan muncul lagi bila dipasang ulang dengan kunci baru", () => {
    const { rerender } = render(<ToastMessage key="1" type="error" message="Salah" />);
    rerender(<ToastMessage key="1" type="error" message="Salah" />);
    expect(toast.error).toHaveBeenCalledTimes(1);
    rerender(<ToastMessage key="2" type="error" message="Salah" />);
    expect(toast.error).toHaveBeenCalledTimes(2);
  });

  it("pesan sukses memakai toast sukses", () => {
    render(<ToastMessage type="success" message="Tersimpan" />);
    expect(toast.success).toHaveBeenCalledWith("Tersimpan", { id: "Tersimpan" });
    expect(toast.error).not.toHaveBeenCalled();
  });
});
