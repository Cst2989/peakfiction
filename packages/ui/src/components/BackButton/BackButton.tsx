'use client';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { useBack } from '../../primitives/LinkProvider';
import { Button } from '../Button/Button';
import { styles } from './BackButton.styles';

export type BackButtonProps = {
  /** Where Back goes when there is no earlier page, such as after opening a shared link. */
  to: string;
  testID?: string;
};

/** The way out of a page that is not one of the five in the menu. Always the first thing on the page. */
export function BackButton({ to, testID = 'back' }: BackButtonProps) {
  const s = useStyles(styles);
  const back = useBack();
  return (
    <Box style={s.root}>
      <Button variant="ghost" size="sm" onPress={() => back(to)} testID={testID}>Back</Button>
    </Box>
  );
}
