/**
 * Service registry. Every domain service is a pure factory over an `ApiTransport`, so the
 * exact same typed functions run on the server (`@/lib/api/server`) and in the browser
 * (`@/lib/api/browser`). Add a new domain by writing `xxx.service.ts` and registering it here.
 */
import type { ApiTransport } from "@/lib/api/http";
import { createAuthService } from "./auth.service";
import { createCategoryService } from "./category.service";
import { createNewsService } from "./news.service";
import { createProductService } from "./product.service";
import { createSystemService } from "./system.service";

export function createApi(transport: ApiTransport) {
  return {
    auth: createAuthService(transport),
    categories: createCategoryService(transport),
    products: createProductService(transport),
    news: createNewsService(transport),
    system: createSystemService(transport),
  };
}

export type Api = ReturnType<typeof createApi>;
