// Native: opening other sites and the system share sheet.
import { Linking, Share } from 'react-native';

export type ShareOutcome = 'shared' | 'copied' | 'failed';

export function openExternal(url: string): void {
  void Linking.openURL(url).catch(() => {});
}

/** The phone app has no address of its own: the site's address is passed to AppDataProvider instead. */
export const currentOrigin = (): string => '';

export async function shareLink({ text, url }: { text: string; url: string }): Promise<ShareOutcome> {
  try {
    await Share.share({ message: `${text} ${url}`, url });
    return 'shared';
  } catch {
    return 'failed';
  }
}

/** The phone app has no clipboard of its own without an extra package, so this opens the share sheet, which offers Copy. */
export async function copyLink(url: string): Promise<ShareOutcome> {
  return shareLink({ text: '', url });
}
