import type { ReactNode } from 'react';
import { useStyles } from '../../engine/useStyles';
import { Icon } from '../../primitives/Icon';
import { Pressable } from '../../primitives/Pressable';
import { Text } from '../../primitives/Text';
import type { IconName } from '../../primitives/types';
import { styles } from './Button.styles';

type Common = {
  variant?: 'primary' | 'secondary' | 'ghost' | 'danger';
  size?: 'md' | 'sm';
  /** Full width. The default for sheet actions on phones. */
  block?: boolean;
  icon?: IconName;
  disabled?: boolean;
  onPress?: () => void;
  /** Use only when the button navigates. */
  href?: string;
  /** BCP 47 language of the label. */
  lang?: string;
  testID?: string;
};
/** A button has visible text, or is icon-only with a label for screen readers. */
export type ButtonProps = Common & ({ children: ReactNode; label?: string } | { children?: undefined; icon: IconName; label: string });

export function Button({ variant = 'primary', size = 'md', block, icon, disabled, onPress, href, lang, testID, children, label }: ButtonProps) {
  const iconOnly = children === undefined;
  const s = useStyles(styles, { variant, size, block: Boolean(block), iconOnly });
  return (
    <Pressable style={s.root} onPress={onPress} href={href} disabled={disabled} label={label} testID={testID}>
      {icon ? <Icon name={icon} style={s.icon} /> : null}
      {iconOnly ? null : <Text style={s.label} lang={lang} numberOfLines={1}>{children}</Text>}
    </Pressable>
  );
}
