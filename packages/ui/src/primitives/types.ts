import type { ReactNode } from 'react';
import type { StyleProp } from '../engine/types';

export type Role =
  | 'button' | 'link' | 'navigation' | 'main' | 'tab' | 'tablist' | 'list' | 'listitem'
  | 'radio' | 'radiogroup' | 'progressbar' | 'dialog' | 'img' | 'none';

/** One accessibility API for every primitive. ARIA on web, React Native accessibility props on native. */
export type A11yProps = {
  role?: Role;
  label?: string;
  selected?: boolean;
  checked?: boolean;
  /** A toggle button that is on, such as the active filter. */
  pressed?: boolean;
  expanded?: boolean;
  /** Marks the current page in navigation. */
  current?: boolean;
  busy?: boolean;
  live?: 'polite' | 'assertive';
  /** Hide from assistive technology (decorative content). */
  hidden?: boolean;
  /** Stable handle for automated tests on every platform. */
  testID?: string;
};

/** Values only known at runtime, such as safe-area insets. Everything else belongs in a styles file. */
export type DynamicStyle = { paddingTop?: number; paddingBottom?: number; width?: `${number}%` };

export type BoxProps = A11yProps & {
  style?: StyleProp;
  dynamic?: DynamicStyle;
  children?: ReactNode;
  /** Web element. Ignored on native. */
  as?: 'div' | 'nav' | 'main' | 'section' | 'header' | 'ul' | 'li';
};

export type TextProps = A11yProps & {
  style?: StyleProp;
  children?: ReactNode;
  /** Web element. Headings are announced as headings on native too. */
  as?: 'span' | 'p' | 'h1' | 'h2' | 'h3';
  /** BCP 47 language of the content, such as "ja" or "ko". */
  lang?: string;
  numberOfLines?: number;
};

export type PressableProps = A11yProps & {
  style?: StyleProp;
  children?: ReactNode;
  onPress?: () => void;
  /** Navigates. Rendered as a real link on web. */
  href?: string;
  disabled?: boolean;
};

/** An image from another site. It fills the box it is put in. */
export type PictureProps = { src: string; /** Called when the image cannot be loaded, so a stand-in can be shown. */ onFail?: () => void };

/** An invisible marker at the end of a list. onReach may be called more than once: the caller ignores calls while it is loading. */
export type EndReachedProps = { onReach: () => void; testID?: string };

/** Something small held over the page, such as a toast. */
export type FloatingProps = { children?: ReactNode };

/** Something shown over the whole screen until it is closed. */
export type OverlayProps = { open: boolean; onClose: () => void; style?: StyleProp; children?: ReactNode; /** What a screen reader calls it. */ label: string; testID?: string };

/** A region whose content is still loading. */
export type PulseProps = { style?: StyleProp; children?: ReactNode; /** What a screen reader says. */ label?: string; testID?: string };

export type IconName = 'home' | 'library' | 'discover' | 'search' | 'more' | 'plus' | 'minus' | 'close' | 'check' | 'peak' | 'import' | 'bluesky' | 'x' | 'link' | 'share' | 'copy' | 'download';
export type ScrollViewProps = Pick<BoxProps, 'style' | 'dynamic' | 'children' | 'testID'> & { /** Scroll sideways instead of down. For rows that may not fit, such as filter tabs. */ horizontal?: boolean };

export type TextInputProps = {
  style?: StyleProp;
  value: string;
  onChangeText: (text: string) => void;
  /** Always required: a placeholder is not a label. */
  label: string;
  placeholder?: string;
  onSubmit?: () => void;
  autoFocus?: boolean;
  /** Search fields get the search keyboard and no autocorrect. Handles are not capitalised or corrected. Numbers get the number pad. */
  kind?: 'text' | 'search' | 'handle' | 'number';
  /** Several lines, for longer writing. */
  multiline?: boolean;
  maxLength?: number;
  testID?: string;
};

export type IconProps = {
  name: IconName;
  style?: StyleProp;
  /** Give a label only when the icon stands alone. Otherwise it is decorative. */
  label?: string;
};

export type LinkComponentProps = { href: string; className?: string; children?: ReactNode; onClick?: () => void } & Record<`aria-${string}` | `data-${string}`, string | boolean | undefined>;
