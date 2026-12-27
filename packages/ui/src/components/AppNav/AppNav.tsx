import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Icon } from '../../primitives/Icon';
import { Pressable } from '../../primitives/Pressable';
import { Text } from '../../primitives/Text';
import type { IconName } from '../../primitives/types';
import { itemStyles, navStyles } from './AppNav.styles';

export type NavItem = {
  key: string;
  label: string;
  icon: IconName;
  href: string;
  /** Desktop draws this item as a search field showing this text. */
  searchHint?: string;
  /** Desktop draws only the icon, at the end of the bar. Its label is still read out. */
  iconOnly?: boolean;
};

export type AppNavProps = {
  items: readonly NavItem[];
  /** Key of the current item. */
  current: string;
  /** A count to show on an item, by its key: unread notifications on the bell. Nothing is drawn for 0. */
  badges?: Readonly<Record<string, number>>;
  /** When given, called on press and the link does not navigate by itself (native tab navigators). */
  onSelect?: (key: string) => void;
  /** Safe-area insets in px: under the bar on phones, above it when it is a top bar. */
  bottomInset?: number;
  topInset?: number;
};

function Item({ item, current, badge = 0, onSelect }: { item: NavItem; current: boolean; badge?: number; onSelect?: (key: string) => void }) {
  const s = useStyles(itemStyles, { current, kind: item.searchHint ? 'search' : item.iconOnly ? 'icon' : 'link' });
  return (
    <Box as="li" style={s.cell}>
      <Pressable
        style={s.root}
        href={item.href}
        onPress={onSelect ? () => onSelect(item.key) : undefined}
        current={current}
        label={badge > 0 ? `${item.label}, ${badge} new` : item.label}
        testID={`nav-${item.key}`}
      >
        <Box style={s.marker} hidden />
        <Box style={s.iconBox}>
          <Icon name={item.icon} style={s.icon} />
          {badge > 0 ? <Box style={s.badge} testID={`nav-${item.key}-badge`}><Text style={s.badgeText}>{badge > 9 ? '9+' : String(badge)}</Text></Box> : null}
        </Box>
        <Text style={s.label}>{item.label}</Text>
        {item.searchHint ? (
          <Box style={s.hint} hidden>
            <Text style={s.hintText} numberOfLines={1}>{item.searchHint}</Text>
          </Box>
        ) : null}
      </Pressable>
    </Box>
  );
}

/** The main navigation: the same places on every screen size. */
export function AppNav({ items, current, badges, onSelect, bottomInset = 0, topInset = 0 }: AppNavProps) {
  const s = useStyles(navStyles);
  const dynamic = bottomInset || topInset ? { paddingBottom: bottomInset || undefined, paddingTop: topInset || undefined } : undefined;
  return (
    <Box as="nav" role="navigation" label="Main" style={s.root} dynamic={dynamic}>
      <Box style={s.inner}>
        <Box style={s.brand} hidden>
          <Text style={s.brandText}>Peak Fiction</Text>
        </Box>
        <Box as="ul" style={s.list}>
          {items.map((item) => (
            <Item key={item.key} item={item} current={item.key === current} badge={badges?.[item.key]} onSelect={onSelect} />
          ))}
        </Box>
      </Box>
    </Box>
  );
}
