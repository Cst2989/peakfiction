'use client';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Text } from '../../primitives/Text';
import { COMPANY, CONTACT, LEGAL_LINKS } from '../../screens/legal/documents';
import type { LegalKind } from '../../screens/legal/documents';
import { Button } from '../Button/Button';
import { styles } from './SiteFooter.styles';

/** The foot of a page: the legal pages, how to reach us, and who runs Peak Fiction. */
export function SiteFooter({ except }: { except?: LegalKind | 'about' }) {
  const s = useStyles(styles);
  const links = [{ kind: 'about', href: '/about', label: 'About' }, ...LEGAL_LINKS].filter((l) => l.kind !== except);
  return (
    <Box style={s.root} testID="site-footer">
      <Box style={s.links}>
        {links.map((l) => <Button key={l.kind} size="sm" variant="ghost" href={l.href} testID={`footer-${l.kind}`}>{l.label}</Button>)}
        <Button size="sm" variant="ghost" href={`mailto:${CONTACT}`} testID="footer-contact">Contact</Button>
      </Box>
      <Text as="p" style={s.text}>Peak Fiction is run by {COMPANY.name}, {COMPANY.city}. {CONTACT}</Text>
    </Box>
  );
}
