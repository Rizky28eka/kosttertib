export const ROLES = ["owner", "manager", "technician", "tenant", "prospect"] as const;
export type Role = (typeof ROLES)[number];

export const ROLE_LABEL: Record<Role, string> = {
  owner: "Pemilik",
  manager: "Pengelola",
  technician: "Teknisi",
  tenant: "Penghuni",
  prospect: "Calon penghuni",
};

/** Cakupan data yang boleh diakses pada sebuah aksi. */
export type Scope = "all" | "own" | "assigned" | "vacant" | "deny";

export const ACTIONS = [
  "room.list",
  "room.manage",
  "property.manage",
  "tenant.list",
  "tenant.manage",
  "contract.list",
  "contract.manage",
  "invoice.list",
  "invoice.generate",
  "payment.list",
  "payment.submit",
  "payment.review",
  "ticket.list",
  "ticket.create",
  "ticket.assign",
  "ticket.updateStatus",
  "announcement.list",
  "announcement.manage",
  "staff.manage",
  "audit.read",
  "settings.manage",
  "adjustment.request",
  "adjustment.review",
  "meter.manage",
  "expense.manage",
  "report.read",
  "handover.list",
  "handover.manage",
  "handover.confirm",
  "booking.list",
  "booking.request",
  "booking.manage",
  "handover.override",
] as const;
export type Action = (typeof ACTIONS)[number];

/** Matriks izin (docs/peran.md). Baris = aksi, kolom = peran. */
export const PERMISSIONS: Record<Action, Record<Role, Scope>> = {
  "room.list": {
    owner: "all",
    manager: "all",
    technician: "all",
    tenant: "all",
    prospect: "vacant",
  },
  "room.manage": {
    owner: "all",
    manager: "all",
    technician: "deny",
    tenant: "deny",
    prospect: "deny",
  },
  "property.manage": {
    owner: "all",
    manager: "deny",
    technician: "deny",
    tenant: "deny",
    prospect: "deny",
  },
  "tenant.list": {
    owner: "all",
    manager: "all",
    technician: "deny",
    tenant: "own",
    prospect: "deny",
  },
  "tenant.manage": {
    owner: "all",
    manager: "all",
    technician: "deny",
    tenant: "deny",
    prospect: "deny",
  },
  "contract.list": {
    owner: "all",
    manager: "all",
    technician: "deny",
    tenant: "own",
    prospect: "deny",
  },
  "contract.manage": {
    owner: "all",
    manager: "all",
    technician: "deny",
    tenant: "deny",
    prospect: "deny",
  },
  "invoice.list": {
    owner: "all",
    manager: "all",
    technician: "deny",
    tenant: "own",
    prospect: "deny",
  },
  "invoice.generate": {
    owner: "all",
    manager: "all",
    technician: "deny",
    tenant: "deny",
    prospect: "deny",
  },
  "payment.list": {
    owner: "all",
    manager: "all",
    technician: "deny",
    tenant: "own",
    prospect: "deny",
  },
  "payment.submit": {
    owner: "deny",
    manager: "all",
    technician: "deny",
    tenant: "own",
    prospect: "deny",
  },
  "payment.review": {
    owner: "all",
    manager: "all",
    technician: "deny",
    tenant: "deny",
    prospect: "deny",
  },
  "ticket.list": {
    owner: "all",
    manager: "all",
    technician: "assigned",
    tenant: "own",
    prospect: "deny",
  },
  "ticket.create": {
    owner: "deny",
    manager: "all",
    technician: "deny",
    tenant: "own",
    prospect: "deny",
  },
  "ticket.assign": {
    owner: "all",
    manager: "all",
    technician: "deny",
    tenant: "deny",
    prospect: "deny",
  },
  "ticket.updateStatus": {
    owner: "all",
    manager: "all",
    technician: "assigned",
    tenant: "deny",
    prospect: "deny",
  },
  "announcement.list": {
    owner: "all",
    manager: "all",
    technician: "all",
    tenant: "all",
    prospect: "deny",
  },
  "announcement.manage": {
    owner: "all",
    manager: "all",
    technician: "deny",
    tenant: "deny",
    prospect: "deny",
  },
  "staff.manage": {
    owner: "all",
    manager: "deny",
    technician: "deny",
    tenant: "deny",
    prospect: "deny",
  },
  "audit.read": {
    owner: "all",
    manager: "deny",
    technician: "deny",
    tenant: "deny",
    prospect: "deny",
  },
  // Pengaju keringanan (pengelola) berbeda dari penyetuju (pemilik): tidak ada persetujuan diri sendiri.
  "settings.manage": {
    owner: "all",
    manager: "deny",
    technician: "deny",
    tenant: "deny",
    prospect: "deny",
  },
  "adjustment.request": {
    owner: "deny",
    manager: "all",
    technician: "deny",
    tenant: "deny",
    prospect: "deny",
  },
  "adjustment.review": {
    owner: "all",
    manager: "deny",
    technician: "deny",
    tenant: "deny",
    prospect: "deny",
  },
  "meter.manage": {
    owner: "all",
    manager: "all",
    technician: "deny",
    tenant: "deny",
    prospect: "deny",
  },
  "expense.manage": {
    owner: "all",
    manager: "all",
    technician: "deny",
    tenant: "deny",
    prospect: "deny",
  },
  "report.read": {
    owner: "all",
    manager: "deny",
    technician: "deny",
    tenant: "deny",
    prospect: "deny",
  },
  "handover.list": {
    owner: "all",
    manager: "all",
    technician: "deny",
    tenant: "own",
    prospect: "deny",
  },
  "handover.manage": {
    owner: "all",
    manager: "all",
    technician: "deny",
    tenant: "deny",
    prospect: "deny",
  },
  // Persetujuan hanya oleh penghuni: pengelola tidak boleh menyetujui atas namanya.
  "handover.confirm": {
    owner: "deny",
    manager: "deny",
    technician: "deny",
    tenant: "own",
    prospect: "deny",
  },
  "booking.list": {
    owner: "all",
    manager: "all",
    technician: "deny",
    tenant: "deny",
    prospect: "own",
  },
  "booking.request": {
    owner: "deny",
    manager: "deny",
    technician: "deny",
    tenant: "deny",
    prospect: "own",
  },
  "booking.manage": {
    owner: "all",
    manager: "all",
    technician: "deny",
    tenant: "deny",
    prospect: "deny",
  },
  "handover.override": {
    owner: "all",
    manager: "deny",
    technician: "deny",
    tenant: "deny",
    prospect: "deny",
  },
};

export function scopeFor(role: Role, action: Action): Scope {
  return PERMISSIONS[action][role];
}

export function can(role: Role, action: Action): boolean {
  return scopeFor(role, action) !== "deny";
}
