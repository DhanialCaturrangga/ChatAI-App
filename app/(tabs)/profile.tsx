import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import {
    Animated,
    Easing,
    Modal,
    Platform,
    StyleSheet,
    Switch,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { useColors, useTheme } from '../../context/ThemeContext';

export default function ProfileScreen() {
    const colors = useColors();
    const { colorScheme, toggleTheme } = useTheme();
    const { user, profile, signOut } = useAuth();

    const displayName = profile?.full_name || profile?.username || user?.email?.split('@')[0] || 'User';
    const displayEmail = user?.email || '';
    const initials = displayName.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2);

    // Settings modal
    const [showSettings, setShowSettings] = useState(false);
    const modalScale = useRef(new Animated.Value(0.9)).current;
    const modalOpacity = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        if (showSettings) {
            modalScale.setValue(0.9);
            modalOpacity.setValue(0);
            Animated.parallel([
                Animated.spring(modalScale, { toValue: 1, tension: 80, friction: 9, useNativeDriver: true }),
                Animated.timing(modalOpacity, { toValue: 1, duration: 200, useNativeDriver: true }),
            ]).start();
        }
    }, [showSettings]);

    const handleLogout = async () => {
        setShowSettings(false);
        if (Platform.OS === 'web') {
            const confirmed = window.confirm('Sign out?');
            if (confirmed) await signOut();
        } else {
            await signOut();
        }
    };

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            {/* Clean centered profile */}
            <View style={styles.centerContent}>
                <View style={[styles.avatar, { backgroundColor: colors.tint }]}>
                    <Text style={styles.avatarText}>{initials}</Text>
                </View>
                <Text style={[styles.name, { color: colors.text }]}>{displayName}</Text>
                <Text style={[styles.email, { color: colors.textSecondary }]}>{displayEmail}</Text>

                <TouchableOpacity
                    style={[styles.settingsButton, { backgroundColor: colors.cardSolid }]}
                    onPress={() => setShowSettings(true)}
                    activeOpacity={0.7}
                >
                    <Ionicons name="settings-outline" size={20} color={colors.tint} />
                    <Text style={[styles.settingsButtonText, { color: colors.tint }]}>Settings</Text>
                </TouchableOpacity>
            </View>

            {/* Settings Popup */}
            <Modal
                visible={showSettings}
                transparent
                animationType="none"
                onRequestClose={() => setShowSettings(false)}
            >
                <TouchableOpacity
                    style={[styles.overlay, { backgroundColor: 'rgba(0,0,0,0.4)' }]}
                    activeOpacity={1}
                    onPress={() => setShowSettings(false)}
                >
                    <Animated.View
                        style={[
                            styles.popup,
                            {
                                backgroundColor: colors.cardSolid,
                                opacity: modalOpacity,
                                transform: [{ scale: modalScale }],
                            },
                        ]}
                    >
                        <TouchableOpacity activeOpacity={1}>
                            {/* Popup Header */}
                            <View style={styles.popupHeader}>
                                <Text style={[styles.popupTitle, { color: colors.text }]}>Settings</Text>
                                <TouchableOpacity onPress={() => setShowSettings(false)} activeOpacity={0.6}>
                                    <View style={[styles.closeBtn, { backgroundColor: colors.inputBackground }]}>
                                        <Ionicons name="close" size={16} color={colors.textSecondary} />
                                    </View>
                                </TouchableOpacity>
                            </View>

                            {/* Profile Mini */}
                            <View style={[styles.profileMini, { borderBottomColor: colors.separator }]}>
                                <View style={[styles.avatarSmall, { backgroundColor: colors.tint }]}>
                                    <Text style={styles.avatarSmallText}>{initials}</Text>
                                </View>
                                <View style={styles.profileMiniInfo}>
                                    <Text style={[styles.profileMiniName, { color: colors.text }]}>{displayName}</Text>
                                    <Text style={[styles.profileMiniEmail, { color: colors.textTertiary }]}>{displayEmail}</Text>
                                </View>
                            </View>

                            {/* Options */}
                            <View style={styles.optionsList}>
                                {/* Dark Mode */}
                                <View style={[styles.optionItem, { borderBottomColor: colors.separator }]}>
                                    <View style={[styles.optionIcon, { backgroundColor: '#1C1C1E' }]}>
                                        <Ionicons name="moon" size={16} color="#FFFFFF" />
                                    </View>
                                    <Text style={[styles.optionLabel, { color: colors.text }]}>Dark Mode</Text>
                                    <Switch
                                        value={colorScheme === 'dark'}
                                        onValueChange={toggleTheme}
                                        trackColor={{ false: colors.inputBackground, true: colors.success }}
                                        thumbColor="#FFFFFF"
                                        style={styles.switch}
                                    />
                                </View>

                                {/* Sign Out */}
                                <TouchableOpacity
                                    style={styles.optionItem}
                                    onPress={handleLogout}
                                    activeOpacity={0.6}
                                >
                                    <View style={[styles.optionIcon, { backgroundColor: '#FF3B30' }]}>
                                        <Ionicons name="log-out-outline" size={16} color="#FFFFFF" />
                                    </View>
                                    <Text style={[styles.optionLabel, { color: '#FF3B30' }]}>Sign Out</Text>
                                    <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
                                </TouchableOpacity>
                            </View>
                        </TouchableOpacity>
                    </Animated.View>
                </TouchableOpacity>
            </Modal>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    centerContent: {
        flex: 1, justifyContent: 'center', alignItems: 'center',
        paddingBottom: 100,
    },
    avatar: {
        width: 88, height: 88, borderRadius: 44,
        justifyContent: 'center', alignItems: 'center', marginBottom: 16,
    },
    avatarText: { fontSize: 32, fontWeight: '700', color: '#FFFFFF' },
    name: { fontSize: 24, fontWeight: '700', letterSpacing: -0.5, marginBottom: 4 },
    email: { fontSize: 15, letterSpacing: -0.2, marginBottom: 24 },
    settingsButton: {
        flexDirection: 'row', alignItems: 'center', gap: 8,
        paddingHorizontal: 24, paddingVertical: 12, borderRadius: 24,
        ...Platform.select({
            ios: {
                shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
                shadowOpacity: 0.08, shadowRadius: 8,
            },
            android: { elevation: 3 },
        }),
    },
    settingsButtonText: { fontSize: 16, fontWeight: '600', letterSpacing: -0.3 },
    // Popup
    overlay: {
        flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 32,
    },
    popup: {
        width: '100%', maxWidth: 360, borderRadius: 20, overflow: 'hidden',
        ...Platform.select({
            ios: {
                shadowColor: '#000', shadowOffset: { width: 0, height: 12 },
                shadowOpacity: 0.15, shadowRadius: 32,
            },
            android: { elevation: 24 },
        }),
    },
    popupHeader: {
        flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
        paddingHorizontal: 20, paddingTop: 20, paddingBottom: 12,
    },
    popupTitle: { fontSize: 18, fontWeight: '700', letterSpacing: -0.4 },
    closeBtn: {
        width: 28, height: 28, borderRadius: 14,
        justifyContent: 'center', alignItems: 'center',
    },
    profileMini: {
        flexDirection: 'row', alignItems: 'center',
        paddingHorizontal: 20, paddingBottom: 16,
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    avatarSmall: {
        width: 40, height: 40, borderRadius: 20,
        justifyContent: 'center', alignItems: 'center',
    },
    avatarSmallText: { fontSize: 16, fontWeight: '600', color: '#FFFFFF' },
    profileMiniInfo: { marginLeft: 12 },
    profileMiniName: { fontSize: 15, fontWeight: '600', letterSpacing: -0.3 },
    profileMiniEmail: { fontSize: 12, letterSpacing: -0.2, marginTop: 1 },
    optionsList: { paddingVertical: 8 },
    optionItem: {
        flexDirection: 'row', alignItems: 'center',
        paddingHorizontal: 20, paddingVertical: 14, gap: 12,
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    optionIcon: {
        width: 28, height: 28, borderRadius: 7,
        justifyContent: 'center', alignItems: 'center',
    },
    optionLabel: { flex: 1, fontSize: 15, fontWeight: '500', letterSpacing: -0.3 },
    switch: {
        transform: Platform.OS === 'ios' ? [] : [{ scaleX: 0.85 }, { scaleY: 0.85 }],
    },
});
