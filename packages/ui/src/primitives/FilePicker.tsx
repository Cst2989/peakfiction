'use client';
import { useRef } from 'react';
import type { ReactNode } from 'react';

export type FilePickerProps = {
  /** File endings to offer, such as ".xml,.gz". */
  accept: string;
  /** Called with the file's text. Files ending in .gz are unpacked first. */
  onText: (text: string, fileName: string) => void;
  onError: (message: string) => void;
  /** Renders the button. Call open() from its onPress. */
  children: (open: () => void) => ReactNode;
  /** Native only: shown instead, since picking a file is not built there yet. */
  fallback?: ReactNode;
};

async function textOf(file: File): Promise<string> {
  if (!file.name.endsWith('.gz')) return file.text();
  const unpacked = file.stream().pipeThrough(new DecompressionStream('gzip'));
  return new Response(unpacked).text();
}

/** Web: a hidden file input behind your own button. */
export function FilePicker({ accept, onText, onError, children }: FilePickerProps) {
  const input = useRef<HTMLInputElement>(null);
  return (
    <>
      <input
        ref={input}
        type="file"
        accept={accept}
        hidden
        data-testid="file-input"
        onChange={(e) => {
          const file = e.target.files?.[0];
          e.target.value = '';
          if (!file) return;
          if (file.size > 20_000_000) return onError('That file is too large.');
          textOf(file).then((text) => onText(text, file.name), () => onError('That file could not be read.'));
        }}
      />
      {children(() => input.current?.click())}
    </>
  );
}
