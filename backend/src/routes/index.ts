import { fail } from "../lib/http.ts";
import { healthRoutes } from "./health.ts";
import { authRoutes } from "./auth.ts";
import { storeRoutes } from "./stores.ts";
import { productRoutes } from "./products.ts";
import { orderRoutes } from "./orders.ts";
import { carrierRoutes } from "./carriers.ts";
import { trackingRoutes } from "./tracking.ts";
import { paymentRoutes } from "./payments.ts";
import { legacyRoutes, legacyDataHandler } from "./legacy.ts";
import { nanobananaRoute } from "./nanobanana.ts";

export const apiRoutes = {
  ...healthRoutes,
  ...authRoutes,
  ...storeRoutes,
  ...productRoutes,
  ...orderRoutes,
  ...carrierRoutes,
  ...trackingRoutes,
  ...paymentRoutes,
  ...legacyRoutes,
  ...nanobananaRoute,
  "/api/data/*": legacyDataHandler,
  "/api/*": () => fail(404, "NOT_FOUND", "Endpoint not found"),
};
