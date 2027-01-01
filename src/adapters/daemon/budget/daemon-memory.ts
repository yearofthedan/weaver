import type { ProcessInfo } from './process-list.js';

export function daemonMemoryBytes(processes: ProcessInfo[], pid: number): number {
  let total = processes.find((row) => row.pid === pid)?.rssBytes ?? 0;
  for (const row of processes) {
    if (row.ppid === pid) total += row.rssBytes;
  }
  return total;
}
