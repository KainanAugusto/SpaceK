import { describe, expect, it } from "vitest";
import {
  computeBackoffMs,
  decideRateLimit,
  INITIAL_BREAKER_STATE,
  isBreakerOpen,
  nextBreakerState,
  parseRetryAfterMs,
} from "./rate-limit.rules";

const HOUR = 60 * 60 * 1_000;
const now = Date.parse("2026-08-18T12:00:00Z");

describe("decideRateLimit — o orçamento nunca é furado", () => {
  it("janela vazia -> pode seguir", () => {
    const d = decideRateLimit([], now, 15);
    expect(d.canProceed).toBe(true);
    expect(d.waitMs).toBe(0);
  });

  it("14 de 15 usados -> ainda pode seguir", () => {
    const timestamps = Array.from({ length: 14 }, (_, i) => now - i * 1_000);
    expect(decideRateLimit(timestamps, now, 15).canProceed).toBe(true);
  });

  it("15 de 15 usados -> espera, não estoura", () => {
    const timestamps = Array.from({ length: 15 }, (_, i) => now - i * 60_000);
    const d = decideRateLimit(timestamps, now, 15);
    expect(d.canProceed).toBe(false);
    expect(d.waitMs).toBeGreaterThan(0);
  });

  it("espera exatamente até o mais antigo sair da janela — nunca antes, nunca depois demais", () => {
    const oldest = now - HOUR + 5_000; // sai da janela em 5s
    const timestamps = [oldest, ...Array.from({ length: 14 }, (_, i) => now - i * 1_000)];
    const d = decideRateLimit(timestamps, now, 15);
    expect(d.canProceed).toBe(false);
    expect(d.waitMs).toBe(5_000);
  });

  it("request fora da janela (>1h) não conta para o uso", () => {
    const timestamps = [now - HOUR - 1_000, now - HOUR - 60_000]; // ambos expirados
    const d = decideRateLimit(timestamps, now, 15);
    expect(d.usedInWindow).toBe(0);
    expect(d.canProceed).toBe(true);
  });

  it("simulação de 100 chamadas em 1h com limite 15 — nunca mais que 15 na janela", () => {
    // O teste de aceite da Fase 1: nenhum caminho de código passa de 15/h.
    const timestamps: number[] = [];
    let clock = now;
    let proceeded = 0;

    for (let call = 0; call < 100; call++) {
      let d = decideRateLimit(timestamps, clock, 15);
      while (!d.canProceed) {
        clock += d.waitMs; // simula dormir exatamente o tempo indicado
        d = decideRateLimit(timestamps, clock, 15);
      }
      timestamps.push(clock);
      proceeded++;
      clock += 1_000; // 1s de trabalho simulado por chamada
    }

    expect(proceeded).toBe(100);
    // Em qualquer instante da simulação, a contagem numa janela de 1h é <= 15.
    for (const t of timestamps) {
      const inWindow = timestamps.filter((x) => x <= t && x > t - HOUR).length;
      expect(inWindow).toBeLessThanOrEqual(15);
    }
  });
});

describe("circuit breaker", () => {
  it("estado inicial está fechado", () => {
    expect(isBreakerOpen(INITIAL_BREAKER_STATE, now)).toBe(false);
  });

  it("2 falhas seguidas não abrem (limiar é 3)", () => {
    let state = INITIAL_BREAKER_STATE;
    state = nextBreakerState(state, "failure", now, 3, 1_800_000);
    state = nextBreakerState(state, "failure", now, 3, 1_800_000);
    expect(isBreakerOpen(state, now)).toBe(false);
  });

  it("3 falhas seguidas abrem por 30 min", () => {
    let state = INITIAL_BREAKER_STATE;
    for (let i = 0; i < 3; i++) state = nextBreakerState(state, "failure", now, 3, 1_800_000);
    expect(isBreakerOpen(state, now)).toBe(true);
    expect(isBreakerOpen(state, now + 1_800_000 - 1)).toBe(true);
    expect(isBreakerOpen(state, now + 1_800_000)).toBe(false);
  });

  it("um sucesso zera o contador de falhas", () => {
    let state = INITIAL_BREAKER_STATE;
    state = nextBreakerState(state, "failure", now, 3, 1_800_000);
    state = nextBreakerState(state, "failure", now, 3, 1_800_000);
    state = nextBreakerState(state, "success", now, 3, 1_800_000);
    expect(state.consecutiveFailures).toBe(0);
    // e agora precisa de 3 falhas NOVAS para abrir, não só mais 1
    state = nextBreakerState(state, "failure", now, 3, 1_800_000);
    expect(isBreakerOpen(state, now)).toBe(false);
  });
});

describe("computeBackoffMs — jitter completo, determinístico com random injetado", () => {
  it("random=0 -> sempre 0", () => {
    expect(computeBackoffMs(0, 1_000, 30_000, () => 0)).toBe(0);
    expect(computeBackoffMs(5, 1_000, 30_000, () => 0)).toBe(0);
  });

  it("random=0.999... -> perto do teto, nunca o excede", () => {
    expect(computeBackoffMs(0, 1_000, 30_000, () => 0.999)).toBeLessThan(1_000);
    expect(computeBackoffMs(10, 1_000, 30_000, () => 0.999)).toBeLessThanOrEqual(30_000);
  });

  it("cresce exponencialmente até o teto, e o teto nunca é excedido", () => {
    const attempts = [0, 1, 2, 3, 4, 5, 10, 20];
    for (const a of attempts) {
      expect(computeBackoffMs(a, 1_000, 30_000, () => 0.999)).toBeLessThanOrEqual(30_000);
    }
  });
});

describe("parseRetryAfterMs", () => {
  it("segundos -> ms", () => {
    expect(parseRetryAfterMs("120", now)).toBe(120_000);
  });

  it("zero é válido", () => {
    expect(parseRetryAfterMs("0", now)).toBe(0);
  });

  it("data HTTP -> diferença até agora", () => {
    const future = new Date(now + 60_000).toUTCString();
    expect(parseRetryAfterMs(future, now)).toBe(60_000);
  });

  it("ausente -> null", () => {
    expect(parseRetryAfterMs(null, now)).toBeNull();
  });

  it("formato inválido -> null, nunca NaN", () => {
    const result = parseRetryAfterMs("not-a-date-or-number", now);
    expect(result).toBeNull();
  });
});
