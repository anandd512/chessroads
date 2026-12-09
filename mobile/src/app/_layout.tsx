import React, { useEffect, useRef, useState } from 'react'
import { Animated, View } from 'react-native'
import { Stack, router } from 'expo-router'
import { StatusBar } from 'expo-status-bar'
import * as SplashScreen from 'expo-splash-screen'
import { useFonts } from 'expo-font'
import { SafeAreaProvider, useSafeAreaInsets } from 'react-native-safe-area-context'
import { BricolageGrotesque_400Regular } from '@expo-google-fonts/bricolage-grotesque/400Regular'
import { BricolageGrotesque_500Medium } from '@expo-google-fonts/bricolage-grotesque/500Medium'
import { BricolageGrotesque_600SemiBold } from '@expo-google-fonts/bricolage-grotesque/600SemiBold'
import { BricolageGrotesque_700Bold } from '@expo-google-fonts/bricolage-grotesque/700Bold'
import { BricolageGrotesque_800ExtraBold } from '@expo-google-fonts/bricolage-grotesque/800ExtraBold'
import { Literata_400Regular } from '@expo-google-fonts/literata/400Regular'
import { Literata_400Regular_Italic } from '@expo-google-fonts/literata/400Regular_Italic'
import { Literata_600SemiBold } from '@expo-google-fonts/literata/600SemiBold'
import { NotoSansSymbols2_400Regular } from '@expo-google-fonts/noto-sans-symbols-2/400Regular'
import { loadProgress, PR } from '@/lib/store'
import { initAccount } from '@/lib/account'
import { loadDevicePrefs } from '@/lib/device'
import { EngineHost } from '@/lib/engine'
import { setToaster } from '@/lib/dialogs'
import { font, useTheme, isDark } from '@/ui/theme'
import { T } from '@/ui/kit'

SplashScreen.preventAutoHideAsync().catch(() => {})

export default function RootLayout() {
  const [fonts, fontErr] = useFonts({
    BricolageGrotesque_400Regular, BricolageGrotesque_500Medium, BricolageGrotesque_600SemiBold, BricolageGrotesque_700Bold, BricolageGrotesque_800ExtraBold,
    Literata_400Regular, Literata_400Regular_Italic, Literata_600SemiBold, NotoSansSymbols2_400Regular,
  })
  const [loaded, setLoaded] = useState(false)
  useEffect(() => {
    Promise.all([loadProgress(), loadDevicePrefs()]).finally(() => setLoaded(true))
  }, [])
  const ready = (fonts || !!fontErr) && loaded
  useEffect(() => {
    if (!ready) return
    SplashScreen.hideAsync().catch(() => {})
    initAccount() // restores the session and syncs in the background; the app is usable offline meanwhile
    if (!PR().welcomed) setTimeout(() => router.push('/welcome'), 50)
  }, [ready])
  if (!ready) return null
  return (
    <SafeAreaProvider>
      <Shell />
    </SafeAreaProvider>
  )
}

function Shell() {
  const c = useTheme()
  const back = { headerBackButtonDisplayMode: 'minimal' as const }
  return (
    <View style={{ flex: 1, backgroundColor: c.bg }}>
      <StatusBar style={isDark(c) ? 'light' : 'dark'} />
      <Stack screenOptions={{
        // SDK 58 makes iOS 26+ headers transparent by default; trainer screens lay out below a solid header.
        headerTransparent: false,
        headerStyle: { backgroundColor: c.bg }, headerShadowVisible: false, headerTintColor: c.ink,
        headerTitleStyle: { fontFamily: font.sansBold, fontSize: 17, color: c.ink }, contentStyle: { backgroundColor: c.bg }, ...back,
      }}>
        <Stack.Screen name="(tabs)" options={{ headerShown: false, title: 'Back' }} />
        <Stack.Screen name="welcome" options={{ presentation: 'fullScreenModal', headerShown: false, gestureEnabled: false }} />
        {/* A full-height card modal, not a form sheet: a 62% sheet plus the keyboard opening during its animation left the content blank. */}
        <Stack.Screen name="signin" options={{ presentation: 'modal', headerShown: true, title: '' }} />
        <Stack.Screen name="summary" options={{ presentation: 'fullScreenModal', headerShown: false, gestureEnabled: false }} />
        <Stack.Screen name="road" options={{ title: 'The 24-week road' }} />
        <Stack.Screen name="about" options={{ title: 'About' }} />
        <Stack.Screen name="board" options={{ title: 'Board' }} />
        <Stack.Screen name="games" options={{ title: 'Your games' }} />
      </Stack>
      <EngineHost />
      <Toaster />
    </View>
  )
}

function Toaster() {
  const c = useTheme(); const ins = useSafeAreaInsets()
  const [msg, setMsg] = useState<string | null>(null)
  const op = useRef(new Animated.Value(0)).current
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null)
  useEffect(() => {
    setToaster((m) => {
      setMsg(m); if (timer.current) clearTimeout(timer.current)
      Animated.timing(op, { toValue: 1, duration: 180, useNativeDriver: true }).start()
      timer.current = setTimeout(() => Animated.timing(op, { toValue: 0, duration: 300, useNativeDriver: true }).start(() => setMsg(null)), 2800)
    })
  }, [op])
  if (!msg) return null
  return (
    <Animated.View pointerEvents="none" accessibilityLiveRegion="polite" style={{ position: 'absolute', left: 16, right: 16, top: ins.top + 8, alignItems: 'center', opacity: op }}>
      <View style={{ backgroundColor: c.ink, paddingHorizontal: 16, paddingVertical: 11, borderRadius: 14, maxWidth: 520, shadowColor: '#000', shadowOpacity: 0.2, shadowRadius: 12, shadowOffset: { width: 0, height: 4 } }}>
        <T v="subhead" color={c.onInk} style={{ fontFamily: font.sansSemi, textAlign: 'center' }}>{msg}</T>
      </View>
    </Animated.View>
  )
}
