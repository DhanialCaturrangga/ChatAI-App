import { Ionicons } from '@expo/vector-icons';
import React, { useEffect, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Alert,
    Animated,
    Easing,
    KeyboardAvoidingView,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { useAuth } from '../context/AuthContext';
import { useColors } from '../context/ThemeContext';

export default function AuthScreen() {
    const colors = useColors();
    const { signIn, signUp } = useAuth();
    const [isSignUp, setIsSignUp] = useState(false);
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [username, setUsername] = useState('');
    const [loading, setLoading] = useState(false);

    // ===== ANIMATIONS =====
    const logoScale = useRef(new Animated.Value(0)).current;
    const logoRotate = useRef(new Animated.Value(0)).current;
    const titleOpacity = useRef(new Animated.Value(0)).current;
    const titleTranslateY = useRef(new Animated.Value(20)).current;
    const formTranslateY = useRef(new Animated.Value(60)).current;
    const formOpacity = useRef(new Animated.Value(0)).current;
    const buttonScale = useRef(new Animated.Value(1)).current;

    // Mode toggle animation
    const formCardScale = useRef(new Animated.Value(1)).current;

    useEffect(() => {
        // Staggered entrance animation
        Animated.sequence([
            // 1. Logo bounces in
            Animated.parallel([
                Animated.spring(logoScale, {
                    toValue: 1,
                    tension: 50,
                    friction: 5,
                    useNativeDriver: true,
                }),
                Animated.timing(logoRotate, {
                    toValue: 1,
                    duration: 600,
                    easing: Easing.out(Easing.back(1.5)),
                    useNativeDriver: true,
                }),
            ]),
            // 2. Title fades up
            Animated.parallel([
                Animated.timing(titleOpacity, {
                    toValue: 1,
                    duration: 400,
                    useNativeDriver: true,
                }),
                Animated.spring(titleTranslateY, {
                    toValue: 0,
                    tension: 60,
                    friction: 9,
                    useNativeDriver: true,
                }),
            ]),
            // 3. Form slides up
            Animated.parallel([
                Animated.timing(formOpacity, {
                    toValue: 1,
                    duration: 400,
                    useNativeDriver: true,
                }),
                Animated.spring(formTranslateY, {
                    toValue: 0,
                    tension: 50,
                    friction: 9,
                    useNativeDriver: true,
                }),
            ]),
        ]).start();
    }, []);

    // Toggle mode animation
    const handleToggleMode = () => {
        Animated.sequence([
            Animated.timing(formCardScale, {
                toValue: 0.95,
                duration: 120,
                easing: Easing.inOut(Easing.ease),
                useNativeDriver: true,
            }),
            Animated.spring(formCardScale, {
                toValue: 1,
                tension: 100,
                friction: 8,
                useNativeDriver: true,
            }),
        ]).start();
        setIsSignUp(!isSignUp);
    };

    // Submit button press animation
    const handlePressIn = () => {
        Animated.spring(buttonScale, {
            toValue: 0.94,
            tension: 200,
            friction: 10,
            useNativeDriver: true,
        }).start();
    };

    const handlePressOut = () => {
        Animated.spring(buttonScale, {
            toValue: 1,
            tension: 200,
            friction: 10,
            useNativeDriver: true,
        }).start();
    };

    const logoRotation = logoRotate.interpolate({
        inputRange: [0, 1],
        outputRange: ['-15deg', '0deg'],
    });

    const handleSubmit = async () => {
        if (!email.trim() || !password.trim()) {
            Alert.alert('Error', 'Please fill in all fields');
            return;
        }
        if (password.length < 6) {
            Alert.alert('Error', 'Password must be at least 6 characters');
            return;
        }

        setLoading(true);
        try {
            if (isSignUp) {
                const { error } = await signUp(email.trim(), password, username.trim() || undefined);
                if (error) throw error;
                Alert.alert('Success', 'Account created! You are now logged in.');
            } else {
                const { error } = await signIn(email.trim(), password);
                if (error) throw error;
            }
        } catch (error: any) {
            Alert.alert('Error', error.message || 'Authentication failed');
        } finally {
            setLoading(false);
        }
    };

    return (
        <KeyboardAvoidingView
            style={[styles.container, { backgroundColor: colors.background }]}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        >
            <ScrollView
                contentContainerStyle={styles.scrollContent}
                keyboardShouldPersistTaps="handled"
                showsVerticalScrollIndicator={false}
            >
                {/* Animated Logo / Header */}
                <View style={styles.header}>
                    <Animated.View
                        style={[
                            styles.logoContainer,
                            {
                                backgroundColor: colors.tint,
                                transform: [
                                    { scale: logoScale },
                                    { rotate: logoRotation },
                                ],
                            },
                        ]}
                    >
                        <Ionicons name="chatbubbles" size={48} color="#FFFFFF" />
                    </Animated.View>
                    <Animated.Text
                        style={[
                            styles.appName,
                            {
                                color: colors.text,
                                opacity: titleOpacity,
                                transform: [{ translateY: titleTranslateY }],
                            },
                        ]}
                    >
                        RealTime Chat
                    </Animated.Text>
                    <Animated.Text
                        style={[
                            styles.tagline,
                            {
                                color: colors.textSecondary,
                                opacity: titleOpacity,
                                transform: [{ translateY: titleTranslateY }],
                            },
                        ]}
                    >
                        Real-time messaging powered by Supabase
                    </Animated.Text>
                </View>

                {/* Animated Form Card */}
                <Animated.View
                    style={[
                        styles.formCard,
                        {
                            backgroundColor: colors.cardSolid,
                            opacity: formOpacity,
                            transform: [
                                { translateY: formTranslateY },
                                { scale: formCardScale },
                            ],
                        },
                    ]}
                >
                    <Text style={[styles.formTitle, { color: colors.text }]}>
                        {isSignUp ? 'Create Account' : 'Welcome Back'}
                    </Text>

                    {isSignUp && (
                        <View style={styles.inputGroup}>
                            <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Username</Text>
                            <View style={[styles.inputWrapper, { backgroundColor: colors.inputBackground, borderColor: colors.inputBorder }]}>
                                <Ionicons name="person-outline" size={20} color={colors.textTertiary} />
                                <TextInput
                                    style={[styles.input, { color: colors.text }]}
                                    placeholder="Choose a username"
                                    placeholderTextColor={colors.inputPlaceholder}
                                    value={username}
                                    onChangeText={setUsername}
                                    autoCapitalize="none"
                                />
                            </View>
                        </View>
                    )}

                    <View style={styles.inputGroup}>
                        <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Email</Text>
                        <View style={[styles.inputWrapper, { backgroundColor: colors.inputBackground, borderColor: colors.inputBorder }]}>
                            <Ionicons name="mail-outline" size={20} color={colors.textTertiary} />
                            <TextInput
                                style={[styles.input, { color: colors.text }]}
                                placeholder="your@email.com"
                                placeholderTextColor={colors.inputPlaceholder}
                                value={email}
                                onChangeText={setEmail}
                                autoCapitalize="none"
                                keyboardType="email-address"
                                textContentType="emailAddress"
                            />
                        </View>
                    </View>

                    <View style={styles.inputGroup}>
                        <Text style={[styles.inputLabel, { color: colors.textSecondary }]}>Password</Text>
                        <View style={[styles.inputWrapper, { backgroundColor: colors.inputBackground, borderColor: colors.inputBorder }]}>
                            <Ionicons name="lock-closed-outline" size={20} color={colors.textTertiary} />
                            <TextInput
                                style={[styles.input, { color: colors.text }]}
                                placeholder="Min 6 characters"
                                placeholderTextColor={colors.inputPlaceholder}
                                value={password}
                                onChangeText={setPassword}
                                secureTextEntry
                                textContentType="password"
                            />
                        </View>
                    </View>

                    {/* Animated Submit Button */}
                    <Animated.View style={{ transform: [{ scale: buttonScale }] }}>
                        <TouchableOpacity
                            style={[styles.submitButton, { backgroundColor: colors.tint, opacity: loading ? 0.7 : 1 }]}
                            onPress={handleSubmit}
                            onPressIn={handlePressIn}
                            onPressOut={handlePressOut}
                            disabled={loading}
                            activeOpacity={1}
                        >
                            {loading ? (
                                <ActivityIndicator color="#FFFFFF" />
                            ) : (
                                <Text style={styles.submitButtonText}>
                                    {isSignUp ? 'Create Account' : 'Sign In'}
                                </Text>
                            )}
                        </TouchableOpacity>
                    </Animated.View>

                    <TouchableOpacity
                        style={styles.toggleButton}
                        onPress={handleToggleMode}
                        activeOpacity={0.6}
                    >
                        <Text style={[styles.toggleText, { color: colors.textSecondary }]}>
                            {isSignUp ? 'Already have an account? ' : "Don't have an account? "}
                            <Text style={[styles.toggleTextAccent, { color: colors.tint }]}>
                                {isSignUp ? 'Sign In' : 'Sign Up'}
                            </Text>
                        </Text>
                    </TouchableOpacity>
                </Animated.View>
            </ScrollView>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    scrollContent: {
        flexGrow: 1, justifyContent: 'center',
        paddingHorizontal: 24, paddingVertical: 40,
    },
    header: { alignItems: 'center', marginBottom: 32 },
    logoContainer: {
        width: 96, height: 96, borderRadius: 24,
        justifyContent: 'center', alignItems: 'center', marginBottom: 16,
        ...Platform.select({
            ios: {
                shadowColor: '#007AFF',
                shadowOffset: { width: 0, height: 8 },
                shadowOpacity: 0.3,
                shadowRadius: 16,
            },
            android: { elevation: 12 },
        }),
    },
    appName: {
        fontSize: 32, fontWeight: '700',
        letterSpacing: -0.5, marginBottom: 4,
    },
    tagline: { fontSize: 15, letterSpacing: -0.2 },
    formCard: {
        borderRadius: 16, padding: 24,
        ...Platform.select({
            ios: {
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.1,
                shadowRadius: 12,
            },
            android: { elevation: 4 },
        }),
    },
    formTitle: {
        fontSize: 22, fontWeight: '700', letterSpacing: -0.4,
        marginBottom: 24, textAlign: 'center',
    },
    inputGroup: { marginBottom: 16 },
    inputLabel: {
        fontSize: 13, fontWeight: '500',
        marginBottom: 6, letterSpacing: -0.2,
    },
    inputWrapper: {
        flexDirection: 'row', alignItems: 'center',
        borderRadius: 12, borderWidth: 1,
        paddingHorizontal: 14, height: 48, gap: 10,
    },
    input: { flex: 1, fontSize: 16, letterSpacing: -0.3 },
    submitButton: {
        height: 50, borderRadius: 12,
        justifyContent: 'center', alignItems: 'center', marginTop: 8,
    },
    submitButtonText: {
        color: '#FFFFFF', fontSize: 17,
        fontWeight: '600', letterSpacing: -0.3,
    },
    toggleButton: { alignItems: 'center', marginTop: 16, paddingVertical: 8 },
    toggleText: { fontSize: 14, letterSpacing: -0.2 },
    toggleTextAccent: { fontWeight: '600' },
});
