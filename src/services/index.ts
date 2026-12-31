/**
 * Service registry. Every domain service is a pure factory over an `ApiTransport`, so the
 * exact same typed functions run on the server (`@/lib/api/server`) and in the browser
 * (`@/lib/api/browser`). Add a new domain by writing `xxx.service.ts` and registering it here.
 */
import type { ApiTransport } from "@/lib/api/http";
import { createAuthService } from "./auth.service";
import { createCategoryService } from "./category.service";
import { createContactService } from "./contact.service";
import { createCommonService } from "./common.service";
import { createImageCommonService } from "./image-common.service";
import { createNewsService } from "./news.service";
import { createProductService } from "./product.service";
import { createProductFlagService } from "./product-flag.service";
import { createSystemService } from "./system.service";

/**
 * The typed API client: every service bound to ONE transport.
 * Server code uses `serverApi` (lib/api/server.ts), client components `browserApi` (lib/api/browser.ts);
 * the services themselves never know which side they run on.
 */
export function createApi(transport: ApiTransport) {
  return {
    auth: createAuthService(transport),
    categories: createCategoryService(transport),
    products: createProductService(transport),
    productFlags: createProductFlagService(transport),
    news: createNewsService(transport),
    contact: createContactService(transport),
    common: createCommonService(transport),
    imageCommon: createImageCommonService(transport),
    system: createSystemService(transport),
  };
}

export type Api = ReturnType<typeof createApi>;
