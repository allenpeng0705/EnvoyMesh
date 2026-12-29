import { randomUUID } from "node:crypto";
import { mkdirSync, readFileSync, renameSync, writeFileSync } from "node:fs";
import { join } from "node:path";

/** A small JSON state file under `<dir>/envoy-ai/`. */
export class JsonFile<T> {
  private value: T | undefined;

  constructor(
    private readonly dir: string,
    private readonly name: string,
    private readonly empty: () => T,
  ) {}

  get(): T {
    if (this.value === undefined) {
      try {
        this.value = JSON.parse(readFileSync(this.path(), "utf-8")) as T;
      } catch {
        this.value = this.empty();
      }
    }
    return this.value;
  }

  set(value: T): void {
    this.value = value;
    const path = this.path();
    mkdirSync(join(this.dir, "envoy-ai"), { recursive: true, mode: 0o700 });
    const tmp = `${path}.${randomUUID()}.tmp`;
    writeFileSync(tmp, JSON.stringify(value, null, 2), { encoding: "utf-8", mode: 0o600 });
    renameSync(tmp, path);
  }

  private path(): string {
    return join(this.dir, "envoy-ai", this.name);
  }
}
