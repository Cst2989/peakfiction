// Web: opening other sites and handing a link to the system's share sheet.
export type ShareOutcome = 'shared' | 'copied' | 'failed';

/** Opens another site in a new tab. */
export function openExternal(url: string): void {
  window.open(url, '_blank', 'noopener,noreferrer');
}

/** The address this site is being used at, such as https://peakfiction.netlify.app. */
export const currentOrigin = (): string => (typeof window === 'undefined' ? '' : window.location.origin);

/** Shows the system share sheet where there is one, else copies the link. */
export async function shareLink({ text, url }: { text: string; url: string }): Promise<ShareOutcome> {
  try {
    if (typeof navigator.share === 'function') {
      await navigator.share({ text, url });
      return 'shared';
    }
    await navigator.clipboard.writeText(url);
    return 'copied';
  } catch (error) {
    // Closing the share sheet is not a failure.
    return error instanceof DOMException && error.name === 'AbortError' ? 'shared' : 'failed';
  }
}

/** Puts a link on the clipboard. */
export async function copyLink(url: string): Promise<ShareOutcome> {
  try {
    await navigator.clipboard.writeText(url);
    return 'copied';
  } catch {
    return 'failed';
  }
}
