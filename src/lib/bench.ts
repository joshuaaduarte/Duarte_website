import fs from 'node:fs';
import projects from '../data/bench/projects.json';

export interface Post { src: string; w: number; h: number; date: string; line: string; project: string }
export interface Project { id: string; name: string; line: string; tool?: string; done?: boolean }

// Written by scripts/bench.mjs before the build.
const file = 'public/bench-media/posts.json';
export const posts: Post[] = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file, 'utf8')) : [];
const all = projects as Project[];
const started = new Set(posts.map((p) => p.project));
export const next = all.filter((p) => !p.done && !started.has(p.id));
export const now = all.filter((p) => !p.done && started.has(p.id));
export const nameOf = (id: string) => all.find((p) => p.id === id)?.name ?? '';
export const day = (d: string) =>
  new Date(`${d}T12:00:00Z`).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric', timeZone: 'UTC' });

const year = 'public/bench-media/github.json';
export const github: [string, number][] | null = fs.existsSync(year) ? JSON.parse(fs.readFileSync(year, 'utf8')) : null;
