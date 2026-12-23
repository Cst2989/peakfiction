/** The five library statuses. Same values as the lexicon. */
export const STATUSES = ['inProgress', 'planned', 'completed', 'onHold', 'dropped'] as const;
export type Status = (typeof STATUSES)[number];
export type Media = 'anime' | 'manga';

const WORDS: Record<Status, Record<Media | 'any', string>> = {
  inProgress: { anime: 'Watching', manga: 'Reading', any: 'In progress' },
  planned: { anime: 'Plan to watch', manga: 'Plan to read', any: 'Planned' },
  completed: { anime: 'Completed', manga: 'Completed', any: 'Completed' },
  onHold: { anime: 'On hold', manga: 'On hold', any: 'On hold' },
  dropped: { anime: 'Dropped', manga: 'Dropped', any: 'Dropped' },
};
export const statusWord = (status: Status, media: Media | 'any' = 'any'): string => WORDS[status][media];
