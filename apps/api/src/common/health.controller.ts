import { Controller, Get, Header } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service";
import { ProblemException } from "./problem.exception";

@Controller("health")
export class HealthController {
  constructor(private readonly prisma: PrismaService) {}

  @Get()
  @Header("Cache-Control", "no-store")
  async health(): Promise<{ status: "ok" }> {
    try {
      await this.prisma.$queryRaw`SELECT 1`;
      return { status: "ok" };
    } catch {
      throw new ProblemException({
        status: 503,
        code: "DATABASE_UNAVAILABLE",
        title: "Database unavailable",
        detail: "The data store is temporarily unavailable.",
      });
    }
  }
}
