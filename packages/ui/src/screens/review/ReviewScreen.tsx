'use client';
import { Avatar } from '../../components/Avatar/Avatar';
import { Button } from '../../components/Button/Button';
import { CoverArt } from '../../components/CoverArt/CoverArt';
import { Page } from '../../components/Page/Page';
import { Score, scoreWord } from '../../components/Score/Score';
import { ShareBar } from '../../components/ShareBar/ShareBar';
import { Skeleton } from '../../components/Skeleton/Skeleton';
import { useAppData, useLoad } from '../../data/AppData';
import { activityVerb, profileHref, reviewHref, titleHref, titleMeta } from '../../data/format';
import type { SharedEntry } from '../../data/types';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Pressable } from '../../primitives/Pressable';
import { Text } from '../../primitives/Text';
import { signedInOnly } from '../welcome/WelcomeScreen';
import { styles } from './ReviewScreen.styles';

/** The words a post about this entry starts with. */
export function shareTextOf({ person, title, entry }: SharedEntry, own: boolean): string {
  const who = own ? 'I' : person.displayName ?? person.handle ?? 'Someone';
  if (entry.score) return `${who} gave ${title.title} ${entry.score}/10${entry.score === 10 ? ', peak fiction' : ` (${scoreWord(entry.score).toLowerCase()})`} on Peak Fiction`;
  return `${own ? 'My' : `${who}'s`} take on ${title.title} on Peak Fiction`;
}

/** One person's score and review of one title, on a page of its own so it can be shared. */
function ReviewPage({ owner, id, topInset, onBack }: { owner: string; id: number; topInset?: number; /** Phone app: shows a Back button. */ onBack?: () => void }) {
  const s = useStyles(styles);
  const { client, viewer, libraryVersion } = useAppData();
  const loaded = useLoad(() => client.review(owner, id), [owner, id, libraryVersion], `review:${owner.toLowerCase()}:${id}`);
  return (
    <Page testID="screen-review" topInset={topInset}>
      {onBack ? <Box style={s.back}><Button variant="ghost" size="sm" onPress={onBack} testID="back">Back</Button></Box> : null}
      {loaded.state === 'loading' ? <Skeleton kind="title" label="Loading this review" testID="review-loading" /> : null}
      {loaded.state === 'error' ? (
        <>
          <Text as="h1" style={s.title}>Review not found</Text>
          <Text as="p" style={s.note} testID="review-error">It may have been removed, or the link is wrong.</Text>
        </>
      ) : null}
      {loaded.state === 'done' ? (() => {
        const { person, title, entry } = loaded.data;
        const who = person.displayName ?? person.handle ?? 'Someone';
        return (
          <>
            <Box style={s.head}>
              <CoverArt title={title.title} src={title.cover} size="md" />
              <Box style={s.names}>
                <Pressable style={s.kicker} href={profileHref(person)} label={`${who}, profile`}>
                  <Avatar name={who} src={person.avatarUrl} />
                  <Text style={s.kickerText} numberOfLines={2}><Text style={s.who}>{who}</Text>{` ${activityVerb({ ...entry, change: null }, title.media)}`}</Text>
                </Pressable>
                <Pressable href={titleHref(title.id)} label={title.title}>
                  <Text as="h1" style={s.title} testID="review-title">{title.title}</Text>
                </Pressable>
                <Text style={s.meta}>{titleMeta(title)}</Text>
                {entry.score ? <Score value={entry.score} /> : null}
              </Box>
            </Box>
            {entry.review ? <Text as="p" style={s.text} testID="review-text">{entry.review}</Text> : <Text as="p" style={s.note}>No written review, only a score.</Text>}
            <Box style={s.actions}>
              <ShareBar primary text={shareTextOf(loaded.data, viewer?.did === person.did)} path={reviewHref(person, title.id)} testID="review-share" />
              <Button size="sm" variant="secondary" href={titleHref(title.id)} testID="review-open-title">Open the title</Button>
            </Box>
          </>
        );
      })() : null}
    </Page>
  );
}

/** Only for someone signed in: everyone else gets the welcome page. */
export const ReviewScreen = signedInOnly(ReviewPage);
