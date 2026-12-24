import { router, Stack } from 'expo-router';
import { act, getMockContext, renderRouter, screen } from 'expo-router/testing-library';
import { Text } from 'react-native';

// The real route tree from the files under src/app, with the real tab layout, and each page
// swapped for its name: what is under test is where screens sit among the navigators.
jest.mock('@/components/top-row', () => ({ TopRow: () => null }));
jest.mock('@/lib/live-db', () => ({ liveStore: () => new Promise(() => {}) }));
jest.mock('@/lib/session', () => ({ useSession: () => ({ me: {}, refresh: () => {} }) }));
jest.mock('uniwind', () => ({ useCSSVariable: (names: string[]) => names.map(() => '#000') }));

function routes() {
  const app = getMockContext('src/app');

  return Object.fromEntries(
    app
      .keys()
      // A hook for incoming links, not a route; the test router refuses its name.
      .filter((key) => !key.includes('+native-intent'))
      .map((key) => {
        const file = key.replace(/^\.\//, '').replace(/\.tsx$/, '');
        if (file === '_layout') {
          // The real root layout waits on fonts, the theme and the splash screen.
          return [file, Stack];
        }
        return [file, file.endsWith('_layout') ? app(key) : () => <Text>{file}</Text>];
      }),
  );
}

test.each([
  ['the Weekly Plan', '/practice', '/practise-now'],
  ['the avatar sheet', '/', '/practice-grounds'],
])('a screen %s opens stays open, rather than bouncing to Home', async (_, from, to) => {
  await renderRouter(routes(), { initialUrl: from });

  await act(async () => router.push(to));

  expect(screen).toHavePathname(to);
});
