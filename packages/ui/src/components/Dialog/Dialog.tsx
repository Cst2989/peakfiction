import type { ReactNode } from 'react';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Overlay } from '../../primitives/Overlay';
import { Text } from '../../primitives/Text';
import { Button } from '../Button/Button';
import { styles } from './Dialog.styles';

export type DialogProps = { open: boolean; onClose: () => void; title: string; children: ReactNode; testID?: string };

/** A small window over the page, for one short job that should not take the reader away from where they are. */
export function Dialog({ open, onClose, title, children, testID }: DialogProps) {
  const s = useStyles(styles);
  return (
    <Overlay open={open} onClose={onClose} style={s.scrim} label={title} testID={testID}>
      <Box style={s.panel}>
        <Box style={s.head}>
          <Text as="h2" style={s.title}>{title}</Text>
          <Button variant="ghost" size="sm" icon="close" label="Close" onPress={onClose} testID={testID ? `${testID}-close` : undefined} />
        </Box>
        {children}
      </Box>
    </Overlay>
  );
}
