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
import { useCSSVariable } from 'uniwind';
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
  const [background, foreground] = useCSSVariable([
    '--color-background',
    '--color-foreground',
  ]) as string[];
  // A font that fails to load falls back to the system font rather than holding the splash screen.
  const ready = me !== undefined && (fontsLoaded || fontError !== null) && themeLoaded;

  useEffect(() => {
    loadThemeChoice().finally(() => setThemeLoaded(true));
  }, []);

  useEffect(() => {
    if (ready) SplashScreen.hideAsync();
  }, [ready]);

  if (!ready) return null;

  // Each page shows its own title, so the header carries only the way back.
  const opened = {
    headerShown: true,
    title: '',
    headerBackButtonDisplayMode: 'minimal',
    // Hidden, but VoiceOver reads it; without it the button is named after the '(tabs)' group.
    headerBackTitle: 'Back',
    headerShadowVisible: false,
    headerStyle: { backgroundColor: background },
    headerTintColor: foreground,
  } as const;

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={me !== null}>
        <Stack.Screen name="(tabs)" />
        {/* The live Practice Session takes the whole screen, without the tabs. */}
        <Stack.Screen name="live/[id]" options={{ gestureEnabled: false }} />
        {/* Opened from a tab, not tabs themselves: Expo Router sends a hidden tab back to Home. */}
        {/* The Weekly Plan opens it, for practice outside the plan. */}
        <Stack.Screen name="practise-now" options={opened} />
        {/* The avatar sheet opens it, as the web's avatar menu does at phone width. */}
        <Stack.Screen name="practice-grounds" options={opened} />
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
