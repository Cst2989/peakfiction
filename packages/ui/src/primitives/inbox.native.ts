/** Native: there is no browser extension to hear from. */
export function listenForExtension(_kind: string, _onData: (data: unknown) => void): () => void {
  return () => undefined;
}
