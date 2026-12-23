import type { ReactNode } from 'react';
import { useStyles } from '../../engine/useStyles';
import { ScrollView } from '../../primitives/ScrollView';
import { styles } from './Page.styles';

export type PageProps = { children: ReactNode; testID?: string; /** Safe-area inset above the content, in px. */ topInset?: number };

/** The scrolling frame of a screen. */
export function Page({ children, testID, topInset = 0 }: PageProps) {
  const s = useStyles(styles);
  return (
    <ScrollView style={s.root} dynamic={topInset ? { paddingTop: topInset + 16 } : undefined} testID={testID}>
      {children}
    </ScrollView>
  );
}
