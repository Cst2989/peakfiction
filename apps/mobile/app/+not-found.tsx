import { Button, ErrorPanel, Page } from '@peakfiction/ui';

/** A link that leads nowhere. The same words as the web page for it. */
export default function NotFound() {
  return (
    <Page testID="screen-not-found">
      <ErrorPanel
        kind="missing"
        title="There is no page here"
        message="The link may be old or mistyped. Search finds any anime or manga by name."
        actions={<><Button size="sm" href="/search">Search titles</Button><Button size="sm" variant="secondary" href="/">Go home</Button></>}
        testID="not-found"
      />
    </Page>
  );
}
