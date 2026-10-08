import { createNavigation } from "next-intl/navigation";
import { routing } from "./routing";

/**
 * `Link` e `useRouter` cientes de locale. Todo link interno passa por aqui —
 * um `next/link` cru perderia o prefixo de locale e jogaria o usuário de volta
 * para o default no meio da navegação.
 */
export const { Link, redirect, usePathname, useRouter, getPathname } = createNavigation(routing);
