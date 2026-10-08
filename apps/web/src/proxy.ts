import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

export default createMiddleware(routing);

export const config = {
  // `api` fica de fora de propósito: `next.config.mjs` reescreve /api/* para a
  // API, e prefixar isso com locale quebraria o rewrite.
  matcher: ["/((?!api|_next|_vercel|.*\\..*).*)"],
};
