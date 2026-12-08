import { router } from "./trpc";
import { authRouter } from "./auth";
import { propertiesRouter, roomsRouter } from "./rooms";
import { floorsRouter } from "./floors";
import { handoversRouter } from "./handovers";
import { bookingsRouter } from "./bookings";
import { agreementsRouter } from "./agreements";
import { listingRouter } from "./listing";
import { privacyRouter } from "./privacy";
import { notificationsRouter } from "./notifications";
import { contractsRouter, staffRouter, tenantsRouter } from "./people";
import { invoicesRouter, paymentsRouter } from "./billing";
import {
  adjustmentsRouter,
  expensesRouter,
  lateFeeRouter,
  metersRouter,
  reportsRouter,
  settingsRouter,
} from "./finance";
import { announcementsRouter, auditRouter, ticketsRouter } from "./tickets";

export const appRouter = router({
  auth: authRouter,
  properties: propertiesRouter,
  rooms: roomsRouter,
  floors: floorsRouter,
  handovers: handoversRouter,
  bookings: bookingsRouter,
  agreements: agreementsRouter,
  listing: listingRouter,
  privacy: privacyRouter,
  notifications: notificationsRouter,
  tenants: tenantsRouter,
  contracts: contractsRouter,
  invoices: invoicesRouter,
  payments: paymentsRouter,
  tickets: ticketsRouter,
  announcements: announcementsRouter,
  staff: staffRouter,
  audit: auditRouter,
  settings: settingsRouter,
  adjustments: adjustmentsRouter,
  meters: metersRouter,
  expenses: expensesRouter,
  reports: reportsRouter,
  lateFees: lateFeeRouter,
});

export type AppRouter = typeof appRouter;
