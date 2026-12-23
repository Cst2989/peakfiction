'use client';
import { Challenge } from '../../components/Challenge/Challenge';
import { Page } from '../../components/Page/Page';
import { RankRow } from '../../components/RankRow/RankRow';
import { Section } from '../../components/Section/Section';
import { Skeleton } from '../../components/Skeleton/Skeleton';
import { useAppData, useLoad } from '../../data/AppData';
import { titleHref, titleMeta } from '../../data/format';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Text } from '../../primitives/Text';
import { styles } from './DiscoverScreen.styles';

export function DiscoverScreen({ topInset }: { topInset?: number }) {
  const s = useStyles(styles);
  const { client, libraryVersion } = useAppData();
  const loaded = useLoad(() => client.discover(libraryVersion || undefined), [libraryVersion], 'discover');
  return (
    <Page testID="screen-discover" topInset={topInset}>
      <Text as="h1" style={s.title}>Discover</Text>
      <Challenge />
      {loaded.state === 'loading' ? (
        <Box style={s.columns} testID="discover-loading">
          <Box style={s.column}><Skeleton kind="rows" count={8} label="Loading what people are adding" /></Box>
          <Box style={s.column}><Skeleton kind="rows" count={8} label="Loading this season" /></Box>
        </Box>
      ) : null}
      {loaded.state === 'error' ? <Text as="p" style={s.note} testID="discover-error">{loaded.message}</Text> : null}
      {loaded.state === 'done' ? (
        <Box style={s.columns}>
          <Box style={s.column}>
            <Section title="Most added on Peak Fiction">
              {loaded.data.popular.length === 0 ? (
                <Text as="p" style={s.note}>Nobody has added anything yet. The first titles people add show up here.</Text>
              ) : (
                <Box as="ul" style={s.list} testID="discover-popular">
                  {loaded.data.popular.map((p, i) => (
                    <RankRow
                      key={p.title.id}
                      rank={i + 1}
                      title={p.title.title}
                      cover={p.title.cover}
                      href={titleHref(p.title.id)}
                      meta={[titleMeta(p.title), `${p.readers} ${p.readers === 1 ? 'person' : 'people'}`, p.average !== null ? `average ${p.average}` : null].filter(Boolean).join(' · ')}
                    />
                  ))}
                </Box>
              )}
            </Section>
            {loaded.data.peak.length > 0 ? (
              <Section title="Most rated Peak fiction">
                <Box as="ul" style={s.list} testID="discover-peak">
                  {loaded.data.peak.map((p, i) => (
                    <RankRow key={p.title.id} rank={i + 1} title={p.title.title} cover={p.title.cover} href={titleHref(p.title.id)} meta={`${titleMeta(p.title)} · ${p.readers} ${p.readers === 1 ? 'person' : 'people'} rated it 10`} />
                  ))}
                </Box>
              </Section>
            ) : null}
          </Box>
          <Box style={s.column}>
            <Section title={`Airing in ${loaded.data.season.label}`}>
              {loaded.data.season.titles.length === 0 ? (
                <Text as="p" style={s.note}>No anime listed for this season yet.</Text>
              ) : (
                <Box as="ul" style={s.list} testID="discover-season">
                  {loaded.data.season.titles.map((t, i) => <RankRow key={t.id} rank={i + 1} title={t.title} cover={t.cover} meta={titleMeta(t)} href={titleHref(t.id)} />)}
                </Box>
              )}
            </Section>
          </Box>
        </Box>
      ) : null}
    </Page>
  );
}
