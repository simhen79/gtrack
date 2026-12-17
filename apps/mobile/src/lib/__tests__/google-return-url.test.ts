import Constants from 'expo-constants';
import { googleReturnUrl } from '../google-return-url';

jest.mock('expo-constants', () => ({ __esModule: true, default: { expoConfig: {} } }));
jest.mock('expo-linking', () => ({ createURL: (path: string) => `gtrack://${path}` }));

const servedFrom = (hostUri: string | undefined) => {
  (Constants as { expoConfig: { hostUri?: string } }).expoConfig = { hostUri };
};

it('hands back to the app through its own scheme', () => {
  servedFrom(undefined);

  expect(googleReturnUrl()).toBe('gtrack://google-sign-in');
});

it('hands back to Expo Go through the development server it loaded the app from', () => {
  servedFrom('127.0.0.1:8082');

  expect(googleReturnUrl()).toBe('exp://127.0.0.1:8082/--/google-sign-in');
});
