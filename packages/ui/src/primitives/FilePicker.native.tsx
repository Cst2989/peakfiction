import type { FilePickerProps } from './FilePicker';

/** Native: picking a file needs a system module we have not added yet, so the fallback is shown. */
export function FilePicker({ fallback }: FilePickerProps) {
  return <>{fallback ?? null}</>;
}
