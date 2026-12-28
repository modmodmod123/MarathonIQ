import type { Server } from "node:http";
export const cancelled: string[];
export function startStubs(port?: number): Server;
export const device: { calls: { kind: string; method: string; at: string; auth: string | null; body: string }[]; permissions: string[]; alive: boolean; refreshed: number; tokenStatus: number; exercises: unknown[]; garminId?: string };
