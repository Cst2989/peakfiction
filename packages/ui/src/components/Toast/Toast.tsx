'use client';
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useStyles } from '../../engine/useStyles';
import { Box } from '../../primitives/Box';
import { Floating } from '../../primitives/Floating';
import { Icon } from '../../primitives/Icon';
import { Text } from '../../primitives/Text';
import { styles } from './Toast.styles';

type Show = (text: string) => void;
const Ctx = createContext<Show>(() => undefined);
/** How long a toast stays, in milliseconds: long enough to read a sentence, short enough not to be in the way. */
const STAYS = 3500;

/** Says "that worked" for a few seconds, over whatever screen is showing. For success only: a failure stays where it happened. */
export function useToast(): Show {
  return useContext(Ctx);
}

export function ToastProvider({ children }: { children: ReactNode }) {
  const s = useStyles(styles);
  const [shown, setShown] = useState<{ text: string; n: number } | null>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const show = useCallback<Show>((text) => {
    if (timer.current) clearTimeout(timer.current);
    setShown((was) => ({ text, n: (was?.n ?? 0) + 1 }));
    timer.current = setTimeout(() => setShown(null), STAYS);
  }, []);
  useEffect(() => () => { if (timer.current) clearTimeout(timer.current); }, []);
  const value = useMemo(() => show, [show]);
  return (
    <Ctx.Provider value={value}>
      {children}
      {shown ? (
        <Floating>
          <Box style={s.root} testID="toast">
            <Icon name="check" style={s.icon} />
            <Text style={s.text} live="polite">{shown.text}</Text>
          </Box>
        </Floating>
      ) : null}
    </Ctx.Provider>
  );
}
