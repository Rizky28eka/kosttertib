import { router } from "./trpc";
import { authRouter } from "./auth";
import { propertiesRouter, roomsRouter } from "./rooms";
import { contractsRouter, staffRouter, tenantsRouter } from "./people";
import { invoicesRouter, paymentsRouter } from "./billing";
import { announcementsRouter, auditRouter, ticketsRouter } from "./tickets";

export const appRouter = router({
  auth: authRouter,
  properties: propertiesRouter,
  rooms: roomsRouter,
  tenants: tenantsRouter,
  contracts: contractsRouter,
  invoices: invoicesRouter,
  payments: paymentsRouter,
  tickets: ticketsRouter,
  announcements: announcementsRouter,
  staff: staffRouter,
  audit: auditRouter,
});

export type AppRouter = typeof appRouter;
