import '../../global.css';

import { InstrumentSerif_400Regular } from '@expo-google-fonts/instrument-serif';
import {
  Manrope_500Medium,
  Manrope_700Bold,
  Manrope_800ExtraBold,
  useFonts,
} from '@expo-google-fonts/manrope';
import { Stack } from 'expo-router';
import * as SplashScreen from 'expo-splash-screen';
import { HeroUINativeProvider } from 'heroui-native';
import { useEffect, useState } from 'react';
import { GestureHandlerRootView } from 'react-native-gesture-handler';
import { SessionProvider, useSession } from '@/lib/session';
import { fonts, loadThemeChoice } from '@/lib/theme';

SplashScreen.preventAutoHideAsync();

function Screens() {
  const { me } = useSession();
  const [fontsLoaded, fontError] = useFonts({
    [fonts.body]: Manrope_500Medium,
    [fonts.bold]: Manrope_700Bold,
    [fonts.extraBold]: Manrope_800ExtraBold,
    [fonts.serif]: InstrumentSerif_400Regular,
  });
  const [themeLoaded, setThemeLoaded] = useState(false);
  // A font that fails to load falls back to the system font rather than holding the splash screen.
  const ready = me !== undefined && (fontsLoaded || fontError !== null) && themeLoaded;

  useEffect(() => {
    loadThemeChoice().finally(() => setThemeLoaded(true));
  }, []);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={me !== null}>
        <Stack.Screen name="(tabs)" />
        {/* The live Practice Session takes the whole screen, without the tabs. */}
        <Stack.Screen name="live/[id]" options={{ gestureEnabled: false }} />
      </Stack.Protected>
      <Stack.Protected guard={me === null}>
        <Stack.Screen name="sign-in" />
      </Stack.Protected>
    </Stack>
  );
}

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={{ flex: 1 }}>
      {/* Outside HeroUI's provider, so sheets and dialogs it portals to its PortalHost still see the session. */}
      <SessionProvider>
        {/* Only the live screen's Toasts sit at the bottom: lift them clear of its scoring buttons. */}
        <HeroUINativeProvider config={{ toast: { insets: { bottom: 132 } } }}>
          <Screens />
        </HeroUINativeProvider>
      </SessionProvider>
    </GestureHandlerRootView>
  );
}
