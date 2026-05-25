import {
    DarkTheme,
    DefaultTheme,
    ThemeProvider as NavigationThemeProvider,
} from '@react-navigation/native';
import { useFonts } from 'expo-font';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';

import { ApiErrorProvider } from '@/context/ApiErrorContext';
import { AuthProvider } from '@/context/AuthContext';
import { I18nProvider } from '@/context/I18nContext';
import { PermissionProvider } from '@/context/PermissionContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { useColorScheme } from '@/hooks/use-color-scheme';

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const initialMode = colorScheme === 'dark' ? 'dark' : 'light';
  const [fontsLoaded] = useFonts({
    'SpaceGrotesk-Regular': require('../assets/fonts/SpaceGrotesk-Regular.ttf'),
    'SpaceGrotesk-Medium': require('../assets/fonts/SpaceGrotesk-Medium.ttf'),
    'SpaceGrotesk-SemiBold': require('../assets/fonts/SpaceGrotesk-SemiBold.ttf'),
    'SpaceGrotesk-Bold': require('../assets/fonts/SpaceGrotesk-Bold.ttf'),
    'SpaceGrotesk-Light': require('../assets/fonts/SpaceGrotesk-Light.ttf'),
    'Poppins-Regular': require('../assets/fonts/Poppins-Regular.ttf'),
    'Poppins-SemiBold': require('../assets/fonts/Poppins-SemiBold.ttf'),
    'Poppins-Bold': require('../assets/fonts/Poppins-Bold.ttf'),
  });

  if (!fontsLoaded) return null;

  return (
    <ThemeProvider initialMode={initialMode}>
      <ApiErrorProvider>
        <I18nProvider>
          <AuthProvider>
            <PermissionProvider>
              <NavigationThemeProvider
                value={colorScheme === 'dark' ? DarkTheme : DefaultTheme}>
                <Stack screenOptions={{ headerShown: false }}>
                  <Stack.Screen name="index" />
                  <Stack.Screen name="language" />
                  <Stack.Screen name="login" />
                  <Stack.Screen name="add-journey" />
                  <Stack.Screen name="add-return-journey" />
                  <Stack.Screen name="add-driver" />
                  <Stack.Screen name="drivers" />
                  <Stack.Screen name="driver-detail" />
                  <Stack.Screen name="journeys" />
                  <Stack.Screen name="journey-details" />
                  <Stack.Screen name="journeys-screen" />
                  <Stack.Screen name="journey-details-screen" />
                  <Stack.Screen name="liabilities" />
                  <Stack.Screen name="add-liability" />
                  <Stack.Screen name="liability-detail" />
                  <Stack.Screen name="vehicle-parts" />
                  <Stack.Screen name="vehicle-part-detail" />
                  <Stack.Screen name="add-vehicle-part" />
                  <Stack.Screen name="vehicles" />
                  <Stack.Screen name="add-vehicle" />
                  <Stack.Screen name="vehicle-detail" />
                  <Stack.Screen name="(tabs)" />
                </Stack>
                <StatusBar style="auto" />
              </NavigationThemeProvider>
            </PermissionProvider>
          </AuthProvider>
        </I18nProvider>
      </ApiErrorProvider>
    </ThemeProvider>
  );
}
