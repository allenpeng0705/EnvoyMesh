import { randomBytes } from "node:crypto";

import type { EnvoyAiSchedule } from "@envoymesh/api";

import { JsonFile } from "./store.js";

const MAX_SCHEDULES = 100;
const TICK_MS = 15_000;
/** Runs missed by more than this while the computer was off are skipped for repeating schedules. */
const MISSED_GRACE_MS = 60 * 60_000;

const RANGES: Array<[number, number]> = [[0, 59], [0, 23], [1, 31], [1, 12], [0, 7]];

function parseField(field: string, [min, max]: [number, number]): Set<number> {
  const values = new Set<number>();
  for (const part of field.split(",")) {
    const match = /^(\*|\d+(?:-\d+)?)(?:\/(\d+))?$/.exec(part);
    if (!match) throw new Error("That repeat schedule isn't valid.");
    const step = match[2] ? Number(match[2]) : 1;
    const [from, to] = match[1] === "*"
      ? [min, max]
      : match[1]!.includes("-")
        ? match[1]!.split("-").map(Number)
        : [Number(match[1]), match[2] ? max : Number(match[1])];
    if (step < 1 || from! < min || to! > max || from! > to!) throw new Error("That repeat schedule isn't valid.");
    for (let v = from!; v <= to!; v += step) values.add(v);
  }
  return values;
}

export function validTimeZone(zone: unknown): string | undefined {
  if (typeof zone !== "string" || !zone.trim()) return undefined;
  try {
    return new Intl.DateTimeFormat("en-US", { timeZone: zone.trim() }).resolvedOptions().timeZone;
  } catch {
    return undefined;
  }
}

/** A time zone for a client that only knows its UTC offset. */
export function zoneForOffset(minutes: unknown, at: Date): string | undefined {
  if (typeof minutes !== "number" || !Number.isInteger(minutes) || Math.abs(minutes) > 14 * 60) return undefined;
  if (-at.getTimezoneOffset() === minutes) return Intl.DateTimeFormat().resolvedOptions().timeZone;
  const abs = Math.abs(minutes);
  const pad = (n: number) => String(n).padStart(2, "0");
  return validTimeZone(`${minutes < 0 ? "-" : "+"}${pad(Math.floor(abs / 60))}:${pad(abs % 60)}`);
}

/** Wall-clock time in `zone`, stored in a Date's UTC fields. */
function clockFor(zone: string | undefined) {
  const format = new Intl.DateTimeFormat("en-US", {
    timeZone: zone,
    hourCycle: "h23",
    year: "numeric", month: "numeric", day: "numeric", hour: "numeric", minute: "numeric",
  });
  const wall = (at: number) => {
    const p: Record<string, number> = {};
    for (const part of format.formatToParts(at)) p[part.type] = Number(part.value);
    return Date.UTC(p.year!, p.month! - 1, p.day!, p.hour!, p.minute!);
  };
  const instant = (w: number) => {
    const guess = w - (wall(w) - w);
    return w - (wall(guess) - guess);
  };
  return { wall, instant };
}

/** Next time after `after` matching a five-field cron expression in `timeZone` (default: this computer's). */
export function nextCronTime(cron: string, after: Date, timeZone?: string): Date {
  const fields = cron.trim().split(/\s+/);
  if (fields.length !== 5) throw new Error("That repeat schedule isn't valid.");
  const [minutes, hours, days, months, weekdays] = fields.map((f, i) => parseField(f, RANGES[i]!)) as [
    Set<number>, Set<number>, Set<number>, Set<number>, Set<number>,
  ];
  if (weekdays.has(7)) weekdays.add(0);
  const anyDay = fields[2] === "*";
  const anyWeekday = fields[4] === "*";
  const clock = clockFor(validTimeZone(timeZone));
  const sortedHours = [...hours].sort((a, b) => a - b);
  const sortedMinutes = [...minutes].sort((a, b) => a - b);
  const now = new Date(clock.wall(after.getTime()));
  const day = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate()));
  for (let i = 0; i < 366 * 5; i++, day.setUTCDate(day.getUTCDate() + 1)) {
    if (!months.has(day.getUTCMonth() + 1)) continue;
    const dom = days.has(day.getUTCDate());
    const dow = weekdays.has(day.getUTCDay());
    if (!(anyDay ? dow : anyWeekday ? dom : dom || dow)) continue;
    for (const hour of sortedHours) {
      for (const minute of sortedMinutes) {
        const wall = day.getTime() + (hour * 60 + minute) * 60_000;
        if (wall <= now.getTime()) continue;
        const at = clock.instant(wall);
        if (at > after.getTime()) return new Date(at);
      }
    }
  }
  throw new Error("That repeat schedule never runs.");
}

/** Parses "5m", "1h30m", "90s" or a bare number of minutes. */
export function parseDelay(text: string): number | undefined {
  const value = text.trim().toLowerCase();
  if (/^\d+$/.test(value)) return Number(value) * 60_000;
  if (!/^(\d+(\.\d+)?\s*[dhms]\s*)+$/.test(value)) return undefined;
  const units: Record<string, number> = { d: 86_400_000, h: 3_600_000, m: 60_000, s: 1_000 };
  let total = 0;
  for (const [, n, unit] of value.matchAll(/(\d+(?:\.\d+)?)\s*([dhms])/g)) total += Number(n) * units[unit!]!;
  return Math.round(total);
}

type ScheduleInput = { kind: unknown; text: unknown; at?: unknown; cron?: unknown; timeZone?: unknown; utcOffsetMinutes?: unknown; conversationId?: string };

export class Scheduler {
  private readonly file: JsonFile<EnvoyAiSchedule[]>;
  private timer: ReturnType<typeof setInterval> | undefined;
  private busy = false;
  private readonly running = new Set<string>();
  private tasks: Promise<void> = Promise.resolve();

  constructor(
    dir: string,
    private readonly run: (schedule: EnvoyAiSchedule) => Promise<void>,
    private readonly ready: () => boolean = () => true,
  ) {
    this.file = new JsonFile(dir, "schedules.json", () => []);
  }

  start(): void {
    if (this.timer) return;
    this.timer = setInterval(() => void this.tick().catch((error) => console.warn("[envoy-ai] schedules failed:", error)), TICK_MS);
    this.timer.unref?.();
  }

  stop(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = undefined;
  }

  list(): EnvoyAiSchedule[] {
    return [...this.file.get()].sort((a, b) => a.nextAt.localeCompare(b.nextAt));
  }

  add(input: ScheduleInput, now = new Date()): EnvoyAiSchedule {
    const schedule = this.build(input, now);
    if (this.file.get().length >= MAX_SCHEDULES) throw new Error("You have too many schedules. Remove an old one first.");
    this.file.set([...this.file.get(), schedule]);
    return schedule;
  }

  update(id: string, input: ScheduleInput, now = new Date()): EnvoyAiSchedule {
    const current = this.file.get().find((s) => s.id === id);
    if (!current) throw new Error("That schedule no longer exists.");
    const next: EnvoyAiSchedule = {
      ...this.build(input, now),
      id,
      createdAt: current.createdAt,
      ...(current.lastRunAt ? { lastRunAt: current.lastRunAt } : {}),
    };
    this.file.set(this.file.get().map((s) => (s.id === id ? next : s)));
    return next;
  }

  private build(input: ScheduleInput, now: Date): EnvoyAiSchedule {
    const text = typeof input.text === "string" ? input.text.trim().slice(0, 4000) : "";
    if (!text) throw new Error("Write what this schedule is for.");
    const cron = typeof input.cron === "string" && input.cron.trim() ? input.cron.trim() : undefined;
    const start = typeof input.at === "string" ? Date.parse(input.at) : NaN;
    const timeZone = cron
      ? validTimeZone(input.timeZone) ?? zoneForOffset(input.utcOffsetMinutes, Number.isNaN(start) ? now : new Date(start))
      : undefined;
    let next: Date;
    if (cron) {
      next = nextCronTime(cron, start > now.getTime() ? new Date(start - 60_000) : now, timeZone);
      if (nextCronTime(cron, next, timeZone).getTime() - next.getTime() < 5 * 60_000) {
        throw new Error("Repeating schedules need at least 5 minutes between runs.");
      }
    } else {
      next = new Date(typeof input.at === "string" ? input.at : NaN);
      if (Number.isNaN(next.getTime())) throw new Error("Choose when this should happen.");
      if (next.getTime() <= now.getTime()) throw new Error("Choose a time in the future.");
    }
    return {
      id: randomBytes(6).toString("hex"),
      kind: input.kind === "task" ? "task" : "reminder",
      text,
      conversationId: input.conversationId ?? "",
      nextAt: next.toISOString(),
      ...(cron ? { cron } : {}),
      ...(timeZone ? { timeZone } : {}),
      createdAt: now.toISOString(),
    };
  }

  remove(id: string): boolean {
    const list = this.file.get();
    const next = list.filter((s) => s.id !== id);
    if (next.length === list.length) return false;
    this.file.set(next);
    return true;
  }

  removeConversation(conversationId: string): void {
    const list = this.file.get();
    if (list.some((s) => s.conversationId === conversationId)) {
      this.file.set(list.filter((s) => s.conversationId !== conversationId));
    }
  }

  async tick(now = new Date()): Promise<void> {
    if (this.busy || !this.ready()) return;
    this.busy = true;
    try {
      for (const schedule of this.list()) {
        const due = Date.parse(schedule.nextAt);
        if (due > now.getTime() || this.running.has(schedule.id)) continue;
        const list = this.file.get();
        if (!list.some((s) => s.id === schedule.id)) continue;
        const missed = now.getTime() - due > MISSED_GRACE_MS;
        // Advance before running so a crash can't repeat the same run.
        this.file.set(schedule.cron
          ? list.map((s) => s.id === schedule.id
            ? { ...s, nextAt: nextCronTime(schedule.cron!, now, schedule.timeZone).toISOString(), ...(missed ? {} : { lastRunAt: now.toISOString() }) }
            : s)
          : list.filter((s) => s.id !== schedule.id));
        if (schedule.cron && missed) continue;
        if (schedule.kind === "task") {
          // Tasks run on their own queue so reminders stay on time.
          this.running.add(schedule.id);
          this.tasks = this.tasks.then(() => this.execute(schedule)).finally(() => this.running.delete(schedule.id));
        } else {
          await this.execute(schedule);
        }
      }
    } finally {
      this.busy = false;
    }
  }

  /** Resolves once queued tasks have finished. */
  idle(): Promise<void> {
    return this.tasks;
  }

  private async execute(schedule: EnvoyAiSchedule): Promise<void> {
    try {
      await this.run(schedule);
    } catch (error) {
      console.warn("[envoy-ai] schedule failed:", error instanceof Error ? error.message : error);
    }
  }
}
