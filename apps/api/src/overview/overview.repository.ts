import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";

export interface Trailing12MonthsRow {
  total: number;
  successCount: number;
  failureCount: number;
  partialFailureCount: number;
}

const ATTEMPTED_STATUSES = ["success", "failure", "in_flight", "partial_failure"] as const;

@Injectable()
export class OverviewRepository {
  constructor(private readonly prisma: PrismaService) {}

  /**
   * BR-05/BR-12 — janela rolante de 365 dias, nunca "ano corrente": em
   * janeiro o ano corrente teria ~15 lançamentos e provavelmente zero
   * falhas, anunciando 100% de sucesso na primeira tela do produto.
   */
  async trailing12Months(now: Date): Promise<Trailing12MonthsRow> {
    const windowStart = new Date(now.getTime() - 365 * 86_400_000);
    const where = { net: { gte: windowStart, lt: now }, status: { in: [...ATTEMPTED_STATUSES] } };

    const [total, successCount, failureCount, partialFailureCount] = await Promise.all([
      this.prisma.launch.count({ where }),
      this.prisma.launch.count({ where: { ...where, status: "success" } }),
      this.prisma.launch.count({ where: { ...where, status: "failure" } }),
      this.prisma.launch.count({ where: { ...where, status: "partial_failure" } }),
    ]);

    return { total, successCount, failureCount, partialFailureCount };
  }

  /** Só pads com pelo menos um lançamento contam para o resumo do mapa. */
  async mapSummary(): Promise<{ padCount: number; countryCount: number }> {
    const rows = await this.prisma.$queryRaw<{ pad_count: bigint; country_count: bigint }[]>`
      SELECT count(DISTINCT p.id) AS pad_count, count(DISTINCT loc.country_code) AS country_count
      FROM launches l
      JOIN pads p ON p.id = l.pad_id
      LEFT JOIN locations loc ON loc.id = p.location_id
      WHERE l.pad_id IS NOT NULL
    `;
    return {
      padCount: Number(rows[0]?.pad_count ?? 0),
      countryCount: Number(rows[0]?.country_count ?? 0),
    };
  }
}
