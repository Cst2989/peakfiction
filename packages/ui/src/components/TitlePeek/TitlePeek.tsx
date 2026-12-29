'use client';
import { useEffect, useState } from 'react';
import type { ReactNode } from 'react';
import { useAppData } from '../../data/AppData';
import type { TitlePeek as Peek } from '../../data/types';
import { releaseWord, titleMeta } from '../../data/format';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { PeekLayer } from '../../primitives/PeekLayer';
import { Text } from '../../primitives/Text';
import { styles } from './TitlePeek.styles';

// What was already asked for, kept for the visit: resting on a row twice asks once.
const seen = new Map<number, Promise<Peek | null>>();

function Card({ id }: { id: number }) {
  const s = useStyles(styles);
  const { client } = useAppData();
  const [peek, setPeek] = useState<Peek | null | undefined>(undefined);
  useEffect(() => {
    let live = true;
    let asked = seen.get(id);
    if (!asked) {
      asked = client.peek(id).catch(() => null);
      seen.set(id, asked);
    }
    void asked.then((found) => { if (live) setPeek(found); });
    return () => { live = false; };
  }, [client, id]);
  // Nothing useful to say: no card, rather than an empty box.
  if (peek === null) return null;
  return (
    <Box style={s.card} testID={`peek-${id}`}>
      {peek === undefined ? <Text style={s.also}>Loading</Text> : (
        <>
          <Text style={s.name} numberOfLines={2}>{peek.english ?? peek.title}</Text>
          {peek.english ? <Text style={s.also} numberOfLines={1}>{peek.title}</Text> : null}
          <Text style={s.also} numberOfLines={1}>{[titleMeta(peek), releaseWord(peek.status)].filter(Boolean).join(' · ')}</Text>
          {peek.score !== null || peek.genres.length > 0 ? <Text style={s.also} numberOfLines={1}>{[peek.score === null ? null : `${peek.score.toFixed(1)} on other sites`, peek.genres.slice(0, 3).join(', ') || null].filter(Boolean).join(' · ')}</Text> : null}
          <Text style={s.about} numberOfLines={6}>{peek.description ?? 'No description for this one yet.'}</Text>
        </>
      )}
    </Box>
  );
}

/** Everywhere a title is linked: rest the pointer on its row and a card shows its English name and what it is about. */
export function TitlePeeks(): ReactNode {
  return (
    <PeekLayer prefix="/title/">
      {(rest) => {
        const id = Number(/^\d{1,15}/.exec(rest)?.[0]);
        return Number.isSafeInteger(id) && id > 0 ? <Card id={id} /> : null;
      }}
    </PeekLayer>
  );
}
