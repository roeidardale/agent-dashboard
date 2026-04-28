import { readFileSync } from "fs";

export function isPidAlive(pid: number): boolean {
  try {
    readFileSync(`/proc/${pid}/status`);
    return true;
  } catch {
    return false;
  }
}

export function getProcessName(pid: number): string | null {
  try {
    const status = readFileSync(`/proc/${pid}/status`, "utf8");
    const match = status.match(/^Name:\s+(.+)$/m);
    return match ? match[1].trim() : null;
  } catch {
    return null;
  }
}
