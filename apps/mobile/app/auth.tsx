import { Redirect } from 'expo-router';

/** The deep link sign-in returns to. The sign-in sheet reads it; if the app is opened by it directly, go home. */
export default function Auth() {
  return <Redirect href="/more" />;
}
