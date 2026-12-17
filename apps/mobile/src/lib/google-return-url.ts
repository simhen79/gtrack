import Constants from 'expo-constants';
import * as Linking from 'expo-linking';

/**
 * Where Google sign-in hands back to. A build opens its own gtrack:// links, but Expo Go
 * opens only exp:// links to the development server it loaded the app from. Expo Go 58
 * reports itself as a bare app, so expo-linking builds a gtrack:// link there too: a
 * development server address is what gives Expo Go away.
 */
export function googleReturnUrl(): string {
  const devServer = Constants.expoConfig?.hostUri;
  return devServer ? `exp://${devServer}/--/google-sign-in` : Linking.createURL('google-sign-in');
}
