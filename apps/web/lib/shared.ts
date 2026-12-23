import { findPerson, getList, getSharedEntry } from '@peakfiction/server';
import { cached, db } from './server';

// Lookups shared by a page's link preview text and its preview picture.
const personOf = (ref: string) => cached(`who:${ref.toLowerCase()}`, 60, () => findPerson(db(), ref));
export const nameOf = (person: { displayName: string | null; handle: string | null }): string => person.displayName ?? person.handle ?? 'Someone';
const WORDS = ['', 'Appalling', 'Horrible', 'Very bad', 'Bad', 'Average', 'Fine', 'Good', 'Very good', 'Masterpiece', 'Peak fiction'];
export const scoreWord = (score: number): string => WORDS[score] ?? '';

export async function sharedList(owner: string, rkey: string) {
  const person = await personOf(decodeURIComponent(owner));
  if (!person) return null;
  return cached(`list:${person.did}:${rkey}`, 20, () => getList(db(), person.did, rkey, { publicView: true }));
}

export async function sharedReview(owner: string, id: string) {
  if (!/^\d{1,15}$/.test(id)) return null;
  const person = await personOf(decodeURIComponent(owner));
  if (!person) return null;
  return cached(`review:${person.did}:${id}`, 20, () => getSharedEntry(db(), person.did, Number(id)));
}
