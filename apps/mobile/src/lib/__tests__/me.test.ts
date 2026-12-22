import { getToken, setToken } from '../api';
import { forgetMe, whoIsSignedIn } from '../me';

jest.mock('expo-secure-store', () => {
  const store = new Map<string, string>();
  return {
    getItemAsync: async (key: string) => store.get(key) ?? null,
    setItemAsync: async (key: string, value: string) => void store.set(key, value),
    deleteItemAsync: async (key: string) => void store.delete(key),
  };
});

const henry = {
  id: 'u1',
  email: 'golfer@example.com',
  name: null,
  permissions: ['catalogue.read'],
};

const respond = (status: number, body?: unknown) =>
  jest
    .spyOn(globalThis, 'fetch')
    .mockResolvedValue(new Response(body === undefined ? null : JSON.stringify(body), { status }));
const offline = () =>
  jest.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Network request failed'));

beforeEach(async () => {
  await forgetMe();
  await setToken('abc');
});
afterEach(() => jest.restoreAllMocks());

it('opens as the golfer last signed in when the app starts with no connection', async () => {
  respond(200, henry);
  await expect(whoIsSignedIn()).resolves.toEqual(henry);

  offline();
  await expect(whoIsSignedIn()).resolves.toEqual(henry);
  expect(await getToken()).toBe('abc');
});

it('opens at sign-in with no connection when no golfer has been seen on this phone yet', async () => {
  offline();

  await expect(whoIsSignedIn()).resolves.toBeNull();
  expect(await getToken()).toBe('abc');
});

it('forgets the golfer when the server says they are signed out', async () => {
  respond(200, henry);
  await whoIsSignedIn();

  respond(401, { message: 'Unauthenticated.' });
  await expect(whoIsSignedIn()).resolves.toBeNull();

  offline();
  await expect(whoIsSignedIn()).resolves.toBeNull();
});
