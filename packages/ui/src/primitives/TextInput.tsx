'use client';
import { classNameOf } from '../engine/useStyles';
import type { TextInputProps } from './types';

/** Web: a real <input> or <textarea>, so the keyboard, autofill and screen readers all work. */
export function TextInput({ style, value, onChangeText, label, placeholder, onSubmit, autoFocus, kind = 'text', multiline, maxLength, testID }: TextInputProps) {
  const plain = kind !== 'text';
  const shared = {
    className: classNameOf('pf-box pf-input', style),
    value,
    'aria-label': label,
    placeholder,
    autoFocus,
    maxLength,
    autoComplete: kind === 'handle' ? 'username' : 'off',
    autoCorrect: plain ? 'off' : undefined,
    autoCapitalize: plain ? 'none' : undefined,
    spellCheck: plain ? false : undefined,
    'data-testid': testID,
  } as const;
  if (multiline) return <textarea {...shared} rows={5} onChange={(e) => onChangeText(e.target.value)} />;
  return (
    <input
      {...shared}
      type={kind === 'search' ? 'search' : 'text'}
      onChange={(e) => onChangeText(e.target.value)}
      onKeyDown={(e) => { if (e.key === 'Enter') onSubmit?.(); }}
      inputMode={kind === 'number' ? 'numeric' : undefined}
      enterKeyHint={kind === 'search' ? 'search' : kind === 'handle' ? 'go' : undefined}
    />
  );
}
