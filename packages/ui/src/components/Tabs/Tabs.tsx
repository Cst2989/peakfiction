import { useStyles } from '../../engine/useStyles';
import { Pressable } from '../../primitives/Pressable';
import { ScrollView } from '../../primitives/ScrollView';
import { Text } from '../../primitives/Text';
import { styles, tabStyles } from './Tabs.styles';

export type TabItem<K extends string> = { key: K; label: string; count?: number };
export type TabsProps<K extends string> = { items: ReadonlyArray<TabItem<K>>; selected: K; onSelect: (key: K) => void; label: string };

function Tab<K extends string>({ item, selected, onSelect }: { item: TabItem<K>; selected: boolean; onSelect: (key: K) => void }) {
  const s = useStyles(tabStyles, { selected });
  return (
    <Pressable style={s.root} pressed={selected} onPress={() => onSelect(item.key)} testID={`tab-${item.key}`}>
      <Text style={s.label}>{item.label}</Text>
      {item.count === undefined ? null : <Text style={s.count}>{String(item.count)}</Text>}
    </Pressable>
  );
}

/** A filter row of toggle buttons. Scrolls sideways when it does not fit. */
export function Tabs<K extends string>({ items, selected, onSelect }: TabsProps<K>) {
  const s = useStyles(styles);
  return (
    <ScrollView horizontal style={s.list}>
      {items.map((item) => <Tab key={item.key} item={item} selected={item.key === selected} onSelect={onSelect} />)}
    </ScrollView>
  );
}
