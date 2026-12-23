import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import { useEffect, useState } from 'react';
import { ActivityIndicator, BackHandler, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { apiRequest } from '../../services/api';
import {
  getInMemoryUserSync,
  getStoredAccessToken,
  getStoredRefreshToken,
  getStoredUser,
  storeAuthSession,
} from '../../services/auth';
import { colors } from '../../theme';

export default function TabsLayout() {
  const insets = useSafeAreaInsets();
  const [isRoleChecked, setIsRoleChecked] = useState<boolean>(false);
  const [isAdmin, setIsAdmin] = useState<boolean>(() => {
    const mem = getInMemoryUserSync();
    return Boolean(mem?.role === 'ADMIN');
  });
  const [isVerifiedProfessional, setIsVerifiedProfessional] = useState<boolean>(false);
  const [isHealthcareProvider, setIsHealthcareProvider] = useState<boolean>(false);

  useEffect(() => {
    let isMounted = true;

    async function checkRole() {
      const u = await getStoredUser();
      let currentAdmin = Boolean(u?.role === 'ADMIN');
      if (isMounted) setIsAdmin(currentAdmin);

      try {
        const profile = await apiRequest<any>('/profile/me');
        const role = profile?.role || u?.role || 'CUSTOMER';
        currentAdmin = role === 'ADMIN';
        const verifiedProf = Boolean(profile?.isVerifiedProfessional);
        const provider = Boolean(profile?.isHealthcareProvider);

        if (isMounted) {
          setIsAdmin(currentAdmin);
          setIsVerifiedProfessional(verifiedProf);
          setIsHealthcareProvider(provider);
        }

        const updated = {
          id: profile?.id || u?.id || '',
          email: profile?.email || u?.email || '',
          displayName: profile?.displayName || u?.displayName || null,
          role: role as 'ADMIN' | 'CUSTOMER',
        };

        const access = await getStoredAccessToken();
        const refresh = await getStoredRefreshToken();
        if (access && refresh) {
          await storeAuthSession({ accessToken: access, refreshToken: refresh, user: updated });
        }
      } catch {} finally {
        if (isMounted) setIsRoleChecked(true);
      }
    }

    void checkRole();
    return () => {
      isMounted = false;
    };
  }, []);

  // Lock hardware back navigation on Android bottom tabs to prevent exiting to login
  useEffect(() => {
    const onHardwareBackPress = () => {
      // Prevent returning to login or auth screens from tab pages
      return true;
    };

    const sub = BackHandler.addEventListener('hardwareBackPress', onHardwareBackPress);
    return () => sub.remove();
  }, []);

  if (!isRoleChecked) {
    return (
      <View style={{ flex: 1, backgroundColor: '#F8FAFC', alignItems: 'center', justifyContent: 'center' }}>
        <ActivityIndicator size="large" color="#F10505" />
      </View>
    );
  }

  const hasCommunityAccess = isAdmin || isVerifiedProfessional || isHealthcareProvider;

  return (
    <Tabs
      id="tabs"
      screenOptions={{
        headerShown: false,
        headerLeft: () => null,
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textSecondary,
        tabBarHideOnKeyboard: true,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          height: 62 + insets.bottom,
          paddingTop: 7,
          paddingBottom: Math.max(insets.bottom, 8),
          elevation: 0,
        },
        tabBarLabelStyle: {
          fontFamily: 'Inter_600SemiBold',
          fontSize: 10,
          marginTop: 3,
        },
        tabBarItemStyle: {
          paddingVertical: 1,
        },
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: 'Home',
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons
              name={focused ? 'compass' : 'compass-outline'}
              size={size}
              color={color as string}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="services"
        options={{
          title: 'Services',
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons
              name={focused ? 'medical' : 'medical-outline'}
              size={size}
              color={color as string}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="marketplace"
        options={{
          title: 'Marketplace',
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons
              name={focused ? 'cart' : 'cart-outline'}
              size={size}
              color={color as string}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="community"
        options={{
          title: 'Community',
          href: hasCommunityAccess ? undefined : null,
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons
              name={focused ? 'chatbubbles' : 'chatbubbles-outline'}
              size={size}
              color={color as string}
            />
          ),
        }}
      />

      <Tabs.Screen
        name="profile"
        options={{
          title: 'Profile',
          tabBarIcon: ({ color, size, focused }) => (
            <Ionicons
              name={focused ? 'person' : 'person-outline'}
              size={size}
              color={color as string}
            />
          ),
        }}
      />
    </Tabs>
  );
}
