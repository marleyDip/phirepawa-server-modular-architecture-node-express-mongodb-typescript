import { Router } from "express";

import { CategoryRoutes } from "../modules/category/category.routes.js";
import { HealthRoutes } from "../modules/health/health.route.js";
import { listingRoutes } from "../modules/listing/listing.routes.js";
import { SellerApplicationRoutes } from "../modules/sellerApplication/sellerApplication.routes.js";
import { userRoutes } from "../modules/user/user.routes.js";

interface ModuleRoute {
  path: string;
  route: Router;
}

const router = Router();

const moduleRoutes: ModuleRoute[] = [
  {
    path: "/health",
    route: HealthRoutes,
  },
  {
    path: "/users",
    route: userRoutes,
  },
  {
    path: "/categories",
    route: CategoryRoutes,
  },
  {
    path: "/listings",
    route: listingRoutes,
  },
  {
    path: "/seller-applications",
    route: SellerApplicationRoutes,
  },
];

moduleRoutes.forEach(({ path, route }) => {
  router.use(path, route);
});

export default router;
