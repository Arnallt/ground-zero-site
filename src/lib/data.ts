import { getCollection, getEntry, type CollectionEntry } from 'astro:content';
import { DEPARTMENTS } from '../content.config';

export type Episode = CollectionEntry<'episodes'>;
export type Guest = CollectionEntry<'guests'>;
export { DEPARTMENTS };
export type { DeptCode } from '../content.config';

export const pad = (n: number) => String(n).padStart(2, '0');
export const seasonCode = (seasonId: string) => seasonId.toUpperCase(); // 's01' → 'S01'

export function sheetNo(ep: Episode) {
  const base = `${seasonCode(ep.data.season.id)}-${pad(ep.data.number)}`;
  return ep.data.type === 'followup' ? `${base}Δ` : base;
}
export const epHref = (ep: Episode) => `/episodes/${ep.id}/`;

export function timecode(sec = 0) {
  const h = Math.floor(sec / 3600), m = Math.floor((sec % 3600) / 60), s = Math.floor(sec % 60);
  return h ? `${h}:${pad(m)}:${pad(s)}` : `${pad(m)}:${pad(s)}`;
}
export const minutes = (sec?: number) => (sec ? `${Math.round(sec / 60)} MIN` : 'TBC');

export async function allEpisodes() {
  const eps = await getCollection('episodes');
  return eps.sort((a, b) => a.data.number - b.data.number || (a.data.type === 'followup' ? 1 : -1));
}

/** Floors of the building: main episodes + finale, in order. */
export async function floors(seasonId = 's01') {
  return (await allEpisodes()).filter((e) => e.data.season.id === seasonId && e.data.type !== 'followup');
}

export const followupsOf = async (ep: Episode) =>
  (await allEpisodes()).filter((e) => e.data.parent?.id === ep.id);

export async function guestOf(ep: Episode) {
  return ep.data.guest ? await getEntry(ep.data.guest) : undefined;
}

export interface RevisionRow {
  rev: string;
  date: Date;
  description: string;
  by: string;
  episode?: Episode;
  evidence: boolean;
  department?: keyof typeof DEPARTMENTS;
}

/** Revision Schedule: every result that changed advice + the revisions log, lettered A, B, C… by date. */
export async function revisionSchedule(): Promise<RevisionRow[]> {
  const eps = await allEpisodes();
  const rows: Omit<RevisionRow, 'rev'>[] = [];
  for (const ep of eps) {
    for (const r of ep.data.results ?? []) {
      if (r.outcome === 'held') continue;
      const advice = ep.data.advice.find((a) => a.id === r.adviceId);
      rows.push({
        date: ep.data.releaseDate ?? new Date(0),
        description: `${r.outcome.toUpperCase()}: ${advice?.text ?? r.adviceId} — ${r.evidence}`,
        by: 'Evidence',
        episode: ep,
        evidence: true,
        department: ep.data.department,
      });
    }
  }
  for (const r of await getCollection('revisions')) {
    const episode = r.data.episode ? eps.find((e) => e.id === r.data.episode!.id) : undefined;
    rows.push({ date: r.data.date, description: r.data.description, by: r.data.by, episode, evidence: false, department: episode?.data.department });
  }
  rows.sort((a, b) => a.date.getTime() - b.date.getTime());
  return rows.map((r, i) => ({ ...r, rev: revLetter(i) }));
}

export function revLetter(i: number): string {
  // A…Z, then AA, AB…
  let s = '';
  i += 1;
  while (i > 0) { const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); }
  return s;
}

export const isoDate = (d?: Date) => (d ? d.toISOString().slice(0, 10) : 'TBC');
