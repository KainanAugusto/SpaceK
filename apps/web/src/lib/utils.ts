import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";

/** Helper padrão do shadcn/ui — resolve conflito de classe Tailwind na composição. */
export function cn(...inputs: ClassValue[]): string {
  return twMerge(clsx(inputs));
}
