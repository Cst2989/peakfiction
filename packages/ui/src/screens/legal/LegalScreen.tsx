'use client';
import { BackButton } from '../../components/BackButton/BackButton';
import { Button } from '../../components/Button/Button';
import { Page } from '../../components/Page/Page';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Text } from '../../primitives/Text';
import { styles } from '../about/AboutScreen.styles';
import { LEGAL, LEGAL_LINKS } from './documents';
import type { LegalKind } from './documents';

/** One of the legal pages: terms, privacy or cookies. Laid out like the About page, with links to the other two. */
export function LegalScreen({ kind, topInset }: { kind: LegalKind; topInset?: number }) {
  const s = useStyles(styles);
  const doc = LEGAL[kind];
  return (
    <Page testID={`screen-${kind}`} topInset={topInset}>
      <BackButton to="/about" />
      <Box style={s.head}>
        <Text as="h1" style={s.title}>{doc.title}</Text>
        <Text as="p" style={s.lead}>{doc.lead}</Text>
        <Text as="p" style={s.text}>Last updated {doc.updated}.</Text>
      </Box>
      <Box style={s.sections}>
        {doc.sections.map((section) => (
          <Box as="section" key={section.title} style={s.section}>
            <Text as="h2" style={s.sectionTitle}>{section.title}</Text>
            <Box style={s.group}>
              {section.paragraphs.map((p) => <Text as="p" key={p} style={s.text}>{p}</Text>)}
            </Box>
          </Box>
        ))}
        <Box as="section" style={s.section}>
          <Text as="h2" style={s.sectionTitle}>Related</Text>
          <Box style={s.group}>
            <LegalLinks except={kind} />
          </Box>
        </Box>
      </Box>
    </Page>
  );
}

/** The links to the legal pages, for the foot of a page. */
export function LegalLinks({ except }: { except?: LegalKind }) {
  const s = useStyles(styles);
  return (
    <Box style={s.actions} testID="legal-links">
      {LEGAL_LINKS.filter((l) => l.kind !== except).map((l) => (
        <Button key={l.kind} size="sm" variant="secondary" href={l.href} testID={`legal-${l.kind}`}>{l.label}</Button>
      ))}
    </Box>
  );
}
