import {
    DarkTheme,
    DefaultTheme,
    ThemeProvider as NavigationThemeProvider,
} from '@react-navigation/native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import 'react-native-reanimated';

import { AuthProvider } from '@/context/AuthContext';
import { I18nProvider } from '@/context/I18nContext';
import { PermissionProvider } from '@/context/PermissionContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { useColorScheme } from '@/hooks/use-color-scheme';

export default function RootLayout() {
  const colorScheme = useColorScheme();
  const initialMode = colorScheme === 'dark' ? 'dark' : 'light';

  return (
    <ThemeProvider initialMode={initialMode}>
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
                <Stack.Screen name="add-driver" />
                <Stack.Screen name="drivers" />
                <Stack.Screen name="driver-detail" />
                <Stack.Screen name="vehicle-parts" />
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
    </ThemeProvider>
  );
}
