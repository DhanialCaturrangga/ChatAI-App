import { Ionicons } from '@expo/vector-icons';
import { Tabs } from 'expo-router';
import React from 'react';
import { Platform, StyleSheet } from 'react-native';
import { useColors, useTheme } from '../../context/ThemeContext';

function TabBarIcon(props: {
    name: React.ComponentProps<typeof Ionicons>['name'];
    color: string;
    focused: boolean;
}) {
    return (
        <Ionicons
            size={28}
            style={{ marginBottom: -4 }}
            {...props}
        />
    );
}

export default function TabLayout() {
    const colors = useColors();
    const { colorScheme } = useTheme();

    return (
        <Tabs
            screenOptions={{
                tabBarActiveTintColor: colors.tint,
                tabBarInactiveTintColor: colors.tabIconDefault,
                tabBarStyle: {
                    position: 'absolute',
                    backgroundColor: colors.tabBarBackground,
                    borderTopColor: colors.separator,
                    borderTopWidth: StyleSheet.hairlineWidth,
                    paddingTop: 8,
                    paddingBottom: Platform.OS === 'ios' ? 28 : 12,
                    height: Platform.OS === 'ios' ? 88 : 68,
                    ...(Platform.OS === 'web' && {
                        backdropFilter: 'blur(20px)',
                        WebkitBackdropFilter: 'blur(20px)',
                    }),
                },
                tabBarLabelStyle: {
                    fontSize: 10,
                    fontWeight: '500',
                    letterSpacing: -0.2,
                },
                tabBarIconStyle: {
                    marginTop: 2,
                },
                headerStyle: {
                    backgroundColor: colors.tabBarBackground,
                    borderBottomColor: colors.separator,
                    borderBottomWidth: StyleSheet.hairlineWidth,
                    ...(Platform.OS === 'web' && {
                        backdropFilter: 'blur(20px)',
                        WebkitBackdropFilter: 'blur(20px)',
                    }),
                },
                headerTitleStyle: {
                    fontWeight: '600',
                    fontSize: 17,
                    color: colors.text,
                    letterSpacing: -0.4,
                },
                headerTintColor: colors.tint,
                headerShadowVisible: false,
            }}
        >
            <Tabs.Screen
                name="index"
                options={{
                    title: 'Messages',
                    headerShown: false,
                    tabBarIcon: ({ color, focused }) => (
                        <TabBarIcon
                            name={focused ? "chatbubble-ellipses" : "chatbubble-ellipses-outline"}
                            color={color}
                            focused={focused}
                        />
                    ),
                }}
            />
            {/* Hide profile tab — settings is now a floating panel on main screen */}
            <Tabs.Screen
                name="profile"
                options={{
                    href: null,
                }}
            />
        </Tabs>
    );
}
