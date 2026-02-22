import { Ionicons } from '@expo/vector-icons';
import { useLocalSearchParams, useNavigation } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
    Animated,
    AppState,
    Easing,
    FlatList,
    KeyboardAvoidingView,
    Platform,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { useColors } from '../../context/ThemeContext';
import supabase from '../../lib/supabase';

// ========================================
// ANIMATED COMPONENTS
// ========================================

/** iMessage-style bouncing typing dots */
function AnimatedTypingDots({ color }: { color: string }) {
    const dot1 = useRef(new Animated.Value(0)).current;
    const dot2 = useRef(new Animated.Value(0)).current;
    const dot3 = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        const createBounce = (anim: Animated.Value, delay: number) =>
            Animated.loop(
                Animated.sequence([
                    Animated.delay(delay),
                    Animated.timing(anim, {
                        toValue: -6,
                        duration: 280,
                        easing: Easing.out(Easing.ease),
                        useNativeDriver: true,
                    }),
                    Animated.timing(anim, {
                        toValue: 0,
                        duration: 280,
                        easing: Easing.in(Easing.ease),
                        useNativeDriver: true,
                    }),
                    Animated.delay(600 - delay),
                ])
            );

        const a1 = createBounce(dot1, 0);
        const a2 = createBounce(dot2, 140);
        const a3 = createBounce(dot3, 280);
        a1.start();
        a2.start();
        a3.start();

        return () => { a1.stop(); a2.stop(); a3.stop(); };
    }, [dot1, dot2, dot3]);

    const dotStyle = (anim: Animated.Value) => ({
        width: 8,
        height: 8,
        borderRadius: 4,
        backgroundColor: color,
        marginHorizontal: 2,
        transform: [{ translateY: anim }],
    });

    return (
        <View style={{ flexDirection: 'row', alignItems: 'center', height: 20 }}>
            <Animated.View style={dotStyle(dot1)} />
            <Animated.View style={dotStyle(dot2)} />
            <Animated.View style={dotStyle(dot3)} />
        </View>
    );
}

/** Animated message bubble — slides in with spring + fade */
function AnimatedMessageBubble({ children, isOwn }: { children: React.ReactNode; isOwn: boolean }) {
    const translateY = useRef(new Animated.Value(30)).current;
    const translateX = useRef(new Animated.Value(isOwn ? 40 : -40)).current;
    const opacity = useRef(new Animated.Value(0)).current;
    const scale = useRef(new Animated.Value(0.85)).current;

    useEffect(() => {
        Animated.parallel([
            Animated.spring(translateY, {
                toValue: 0,
                tension: 65,
                friction: 9,
                useNativeDriver: true,
            }),
            Animated.spring(translateX, {
                toValue: 0,
                tension: 65,
                friction: 9,
                useNativeDriver: true,
            }),
            Animated.spring(scale, {
                toValue: 1,
                tension: 65,
                friction: 8,
                useNativeDriver: true,
            }),
            Animated.timing(opacity, {
                toValue: 1,
                duration: 200,
                easing: Easing.out(Easing.ease),
                useNativeDriver: true,
            }),
        ]).start();
    }, []);

    return (
        <Animated.View
            style={{
                opacity,
                transform: [
                    { translateY },
                    { translateX },
                    { scale },
                ],
            }}
        >
            {children}
        </Animated.View>
    );
}

/** Pulsing green online dot */
function PulsingDot({ color, size = 8 }: { color: string; size?: number }) {
    const scale = useRef(new Animated.Value(1)).current;
    const glow = useRef(new Animated.Value(0.6)).current;

    useEffect(() => {
        Animated.loop(
            Animated.sequence([
                Animated.parallel([
                    Animated.timing(scale, {
                        toValue: 1.4,
                        duration: 800,
                        easing: Easing.inOut(Easing.ease),
                        useNativeDriver: true,
                    }),
                    Animated.timing(glow, {
                        toValue: 1,
                        duration: 800,
                        easing: Easing.inOut(Easing.ease),
                        useNativeDriver: true,
                    }),
                ]),
                Animated.parallel([
                    Animated.timing(scale, {
                        toValue: 1,
                        duration: 800,
                        easing: Easing.inOut(Easing.ease),
                        useNativeDriver: true,
                    }),
                    Animated.timing(glow, {
                        toValue: 0.6,
                        duration: 800,
                        easing: Easing.inOut(Easing.ease),
                        useNativeDriver: true,
                    }),
                ]),
            ])
        ).start();
    }, []);

    return (
        <Animated.View
            style={{
                width: size,
                height: size,
                borderRadius: size / 2,
                backgroundColor: color,
                transform: [{ scale }],
                opacity: glow,
            }}
        />
    );
}

/** Animated send button that scales in/out */
function AnimatedSendButton({ visible, onPress, color }: { visible: boolean; onPress: () => void; color: string }) {
    const scale = useRef(new Animated.Value(visible ? 1 : 0)).current;
    const pressScale = useRef(new Animated.Value(1)).current;

    useEffect(() => {
        Animated.spring(scale, {
            toValue: visible ? 1 : 0,
            tension: 100,
            friction: 8,
            useNativeDriver: true,
        }).start();
    }, [visible]);

    const handlePressIn = () => {
        Animated.spring(pressScale, {
            toValue: 0.8,
            tension: 200,
            friction: 10,
            useNativeDriver: true,
        }).start();
    };

    const handlePressOut = () => {
        Animated.spring(pressScale, {
            toValue: 1,
            tension: 200,
            friction: 10,
            useNativeDriver: true,
        }).start();
    };

    return (
        <Animated.View style={{ transform: [{ scale: Animated.multiply(scale, pressScale) }] }}>
            <TouchableOpacity
                style={styles.sendButton}
                onPress={onPress}
                onPressIn={handlePressIn}
                onPressOut={handlePressOut}
                activeOpacity={1}
            >
                <Ionicons name="arrow-up-circle" size={34} color={color} />
            </TouchableOpacity>
        </Animated.View>
    );
}

// ========================================
// MAIN CHAT SCREEN
// ========================================

interface ChatMessage {
    id: string;
    room_id: string;
    user_id: string;
    content: string;
    created_at: string;
    edited_at?: string | null;
    profiles?: { username: string; full_name: string };
}

interface TypingUser {
    userId: string;
    username: string;
}

interface OnlineUser {
    userId: string;
    username: string;
    onlineAt: string;
}

export default function ChatDetailScreen() {
    const colors = useColors();
    const { id: roomId } = useLocalSearchParams<{ id: string }>();
    const navigation = useNavigation();
    const { user, profile } = useAuth();
    const flatListRef = useRef<FlatList>(null);

    const [messages, setMessages] = useState<ChatMessage[]>([]);
    const [inputText, setInputText] = useState('');
    const [roomName, setRoomName] = useState('Chat');
    const [typingUsers, setTypingUsers] = useState<TypingUser[]>([]);
    const [onlineUsers, setOnlineUsers] = useState<OnlineUser[]>([]);
    const [loading, setLoading] = useState(true);

    // Edit message state
    const [editingMessage, setEditingMessage] = useState<ChatMessage | null>(null);
    const [editText, setEditText] = useState('');

    const channelRef = useRef<any>(null);
    const typingTimeoutRef = useRef<NodeJS.Timeout | null>(null);
    const inputRef = useRef<TextInput>(null);

    // Animated typing container
    const typingOpacity = useRef(new Animated.Value(0)).current;
    const typingTranslateY = useRef(new Animated.Value(10)).current;

    // Animate typing indicator in/out
    useEffect(() => {
        const show = typingUsers.length > 0;
        Animated.parallel([
            Animated.timing(typingOpacity, {
                toValue: show ? 1 : 0,
                duration: 200,
                useNativeDriver: true,
            }),
            Animated.spring(typingTranslateY, {
                toValue: show ? 0 : 10,
                tension: 80,
                friction: 10,
                useNativeDriver: true,
            }),
        ]).start();
    }, [typingUsers.length]);

    // Fetch room info
    useEffect(() => {
        if (!roomId) return;
        supabase
            .from('rooms')
            .select('name')
            .eq('id', roomId)
            .single()
            .then(({ data }) => {
                if (data?.name) setRoomName(data.name);
            });
    }, [roomId]);

    // Set header with online count
    useEffect(() => {
        const onlineCount = onlineUsers.length;
        navigation.setOptions({
            title: roomName,
            headerBackTitle: 'Back',
            headerStyle: { backgroundColor: colors.tabBarBackground },
            headerTintColor: colors.tint,
            headerTitleStyle: {
                color: colors.text,
                fontWeight: '600',
                fontSize: 17,
                letterSpacing: -0.4,
            },
            headerShadowVisible: false,
            headerRight: () => (
                <View style={styles.headerRight}>
                    {onlineCount > 0 && (
                        <View style={styles.onlineBadge}>
                            <PulsingDot color={colors.success} size={8} />
                            <Text style={[styles.onlineText, { color: colors.textSecondary }]}>
                                {onlineCount}
                            </Text>
                        </View>
                    )}
                </View>
            ),
        });
    }, [navigation, roomName, colors, onlineUsers]);

    // Fetch messages
    const fetchMessages = useCallback(async () => {
        if (!roomId) return;
        try {
            const { data: messagesData } = await supabase
                .from('messages')
                .select('*')
                .eq('room_id', roomId)
                .order('created_at', { ascending: true });

            if (!messagesData) { setLoading(false); return; }

            const userIds = [...new Set(messagesData.map(m => m.user_id))];
            const { data: profilesData } = await supabase
                .from('profiles')
                .select('id, username, full_name')
                .in('id', userIds);

            const profileMap = new Map(
                (profilesData || []).map(p => [p.id, { username: p.username, full_name: p.full_name }])
            );

            const messagesWithProfiles: ChatMessage[] = messagesData.map(m => ({
                ...m,
                profiles: profileMap.get(m.user_id) || undefined,
            }));

            setMessages(messagesWithProfiles);
        } catch (error) {
            console.error('Error fetching messages:', error);
        } finally {
            setLoading(false);
        }
    }, [roomId]);

    useEffect(() => { fetchMessages(); }, [fetchMessages]);

    useEffect(() => {
        const sub = AppState.addEventListener('change', (s) => { if (s === 'active') fetchMessages(); });
        return () => sub.remove();
    }, [fetchMessages]);

    // Real-time: Live Messages + Typing + Presence
    useEffect(() => {
        if (!roomId || !user) return;

        const channel = supabase.channel(`room:${roomId}`, {
            config: { presence: { key: user.id } },
        });

        // A. Live Messages — INSERT
        channel.on(
            'postgres_changes',
            { event: 'INSERT', schema: 'public', table: 'messages', filter: `room_id=eq.${roomId}` },
            async (payload: any) => {
                const { data: profileData } = await supabase
                    .from('profiles')
                    .select('username, full_name')
                    .eq('id', payload.new.user_id)
                    .single();

                const newMsg: ChatMessage = { ...payload.new, profiles: profileData || undefined };
                setMessages(prev => [...prev, newMsg]);
            }
        );

        // A2. Live Messages — UPDATE (edits)
        channel.on(
            'postgres_changes',
            { event: 'UPDATE', schema: 'public', table: 'messages', filter: `room_id=eq.${roomId}` },
            (payload: any) => {
                setMessages(prev => prev.map(m =>
                    m.id === payload.new.id
                        ? { ...m, content: payload.new.content, edited_at: payload.new.edited_at }
                        : m
                ));
            }
        );

        // B. Typing Indicator (Broadcast)
        channel.on('broadcast', { event: 'typing' }, (payload: any) => {
            const { userId, username, isTyping } = payload.payload;
            if (userId === user.id) return;
            setTypingUsers(prev => {
                if (isTyping) {
                    if (prev.find(u => u.userId === userId)) return prev;
                    return [...prev, { userId, username }];
                } else {
                    return prev.filter(u => u.userId !== userId);
                }
            });
        });

        // C. Online Status (Presence)
        channel.on('presence', { event: 'sync' }, () => {
            const state = channel.presenceState();
            const users: OnlineUser[] = [];
            Object.values(state).forEach((presences: any) => {
                presences.forEach((p: any) => {
                    users.push({ userId: p.userId, username: p.username, onlineAt: p.onlineAt });
                });
            });
            setOnlineUsers(users);
        });

        channel.subscribe(async (status: string) => {
            if (status === 'SUBSCRIBED') {
                await channel.track({
                    userId: user.id,
                    username: profile?.username || user.email?.split('@')[0] || 'User',
                    onlineAt: new Date().toISOString(),
                });
            }
        });

        channelRef.current = channel;
        return () => { supabase.removeChannel(channel); channelRef.current = null; };
    }, [roomId, user, profile]);

    // Scroll to bottom
    const scrollToBottom = useCallback(() => {
        setTimeout(() => { flatListRef.current?.scrollToEnd({ animated: true }); }, 100);
    }, []);

    useEffect(() => { if (messages.length > 0) scrollToBottom(); }, [messages.length, scrollToBottom]);

    // Typing indicator
    const sendTypingIndicator = (isTyping: boolean) => {
        channelRef.current?.send({
            type: 'broadcast',
            event: 'typing',
            payload: {
                userId: user?.id,
                username: profile?.username || user?.email?.split('@')[0] || 'User',
                isTyping,
            },
        });
    };

    const handleTextChange = (text: string) => {
        setInputText(text);
        sendTypingIndicator(true);
        if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
        typingTimeoutRef.current = setTimeout(() => { sendTypingIndicator(false); }, 2000);
    };

    // Send message
    const sendMessage = async () => {
        if (!inputText.trim() || !user || !roomId) return;
        const messageText = inputText.trim();
        setInputText('');
        sendTypingIndicator(false);
        try {
            const { error } = await supabase.from('messages').insert({
                room_id: roomId, user_id: user.id, content: messageText,
            });
            if (error) throw error;
        } catch (error) {
            console.error('Error sending message:', error);
            setInputText(messageText);
        }
    };

    // Edit message
    const startEditing = (msg: ChatMessage) => {
        setEditingMessage(msg);
        setEditText(msg.content);
    };

    const cancelEditing = () => {
        setEditingMessage(null);
        setEditText('');
    };

    const saveEdit = async () => {
        if (!editingMessage || !editText.trim()) return;
        const newContent = editText.trim();
        if (newContent === editingMessage.content) { cancelEditing(); return; }

        try {
            const { error } = await supabase
                .from('messages')
                .update({ content: newContent, edited_at: new Date().toISOString() })
                .eq('id', editingMessage.id);

            if (error) throw error;

            // Optimistic update
            setMessages(prev => prev.map(m =>
                m.id === editingMessage.id
                    ? { ...m, content: newContent, edited_at: new Date().toISOString() }
                    : m
            ));
            cancelEditing();
        } catch (error) {
            console.error('Error editing message:', error);
        }
    };

    const formatTime = (dateStr: string) => {
        const date = new Date(dateStr);
        return date.toLocaleTimeString('en-US', { hour: '2-digit', minute: '2-digit', hour12: true });
    };

    const renderMessage = ({ item }: { item: ChatMessage }) => {
        const isOwnMessage = item.user_id === user?.id;
        const senderName = item.profiles?.username || item.profiles?.full_name || 'User';
        const isEditing = editingMessage?.id === item.id;

        return (
            <AnimatedMessageBubble isOwn={isOwnMessage}>
                <TouchableOpacity
                    style={[
                        styles.messageBubbleContainer,
                        isOwnMessage ? styles.ownMessage : styles.otherMessage,
                    ]}
                    onLongPress={() => isOwnMessage && startEditing(item)}
                    onPress={() => isOwnMessage && !editingMessage && startEditing(item)}
                    activeOpacity={isOwnMessage ? 0.7 : 1}
                    delayLongPress={300}
                >
                    {!isOwnMessage && (
                        <Text style={[styles.senderName, { color: colors.tint }]}>{senderName}</Text>
                    )}
                    <View style={[
                        styles.bubble,
                        { backgroundColor: isOwnMessage ? colors.userBubble : colors.aiBubble },
                        isEditing && { borderWidth: 2, borderColor: colors.tint },
                    ]}>
                        <Text style={[
                            styles.messageText,
                            { color: isOwnMessage ? colors.userBubbleText : colors.aiBubbleText },
                        ]}>
                            {item.content}
                        </Text>
                    </View>
                    <View style={styles.timestampRow}>
                        {item.edited_at && (
                            <Text style={[styles.editedLabel, { color: colors.textTertiary }]}>edited</Text>
                        )}
                        <Text style={[styles.timestamp, { color: colors.textTertiary }]}>
                            {formatTime(item.created_at)}
                        </Text>
                    </View>
                </TouchableOpacity>
            </AnimatedMessageBubble>
        );
    };

    const renderTypingIndicator = () => (
        <Animated.View style={{
            opacity: typingOpacity,
            transform: [{ translateY: typingTranslateY }],
        }}>
            {typingUsers.length > 0 && (
                <View style={styles.typingContainer}>
                    <View style={[styles.typingBubble, { backgroundColor: colors.aiBubble }]}>
                        <AnimatedTypingDots color={colors.textTertiary} />
                    </View>
                    <Text style={[styles.typingText, { color: colors.textTertiary }]}>
                        {typingUsers.map(u => u.username).join(', ')}{' '}
                        {typingUsers.length === 1 ? 'is' : 'are'} typing...
                    </Text>
                </View>
            )}
        </Animated.View>
    );

    const renderEmpty = () => (
        <View style={styles.emptyContainer}>
            <View style={[styles.emptyIcon, { backgroundColor: colors.inputBackground }]}>
                <Text style={styles.emptyEmoji}>💬</Text>
            </View>
            <Text style={[styles.emptyTitle, { color: colors.text }]}>{roomName}</Text>
            <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
                Send a message to start the conversation!
            </Text>
        </View>
    );

    const canSend = inputText.trim().length > 0;

    return (
        <KeyboardAvoidingView
            style={[styles.container, { backgroundColor: colors.background }]}
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            keyboardVerticalOffset={Platform.OS === 'ios' ? 90 : 0}
        >
            <FlatList
                ref={flatListRef}
                data={messages}
                renderItem={renderMessage}
                keyExtractor={(item) => item.id}
                contentContainerStyle={[
                    styles.messageList,
                    messages.length === 0 && styles.emptyList,
                ]}
                ListEmptyComponent={!loading ? renderEmpty : null}
                ListFooterComponent={renderTypingIndicator}
                onContentSizeChange={scrollToBottom}
                showsVerticalScrollIndicator={false}
            />

            {/* Online users strip */}
            {onlineUsers.length > 0 && (
                <View style={[styles.onlineStrip, { backgroundColor: colors.cardSolid, borderTopColor: colors.separator }]}>
                    <PulsingDot color={colors.success} size={8} />
                    <Text style={[styles.onlineStripText, { color: colors.textSecondary }]}>
                        {onlineUsers.length} online: {onlineUsers.map(u => u.username).join(', ')}
                    </Text>
                </View>
            )}

            {/* Edit bar */}
            {editingMessage && (
                <View style={[styles.editBar, { backgroundColor: colors.tint + '15', borderTopColor: colors.tint }]}>
                    <Ionicons name="pencil" size={16} color={colors.tint} />
                    <Text style={[styles.editBarText, { color: colors.tint }]} numberOfLines={1}>
                        Editing message
                    </Text>
                    <TouchableOpacity onPress={cancelEditing} activeOpacity={0.6}>
                        <Ionicons name="close-circle" size={22} color={colors.tint} />
                    </TouchableOpacity>
                </View>
            )}

            {/* Input bar */}
            <View style={[
                styles.inputContainer,
                { backgroundColor: colors.tabBarBackground, borderTopColor: colors.separator }
            ]}>
                <View style={[
                    styles.inputWrapper,
                    { backgroundColor: colors.cardSolid, borderColor: editingMessage ? colors.tint : colors.inputBorder }
                ]}>
                    <TextInput
                        ref={inputRef}
                        style={[styles.input, { color: colors.text }]}
                        placeholder={editingMessage ? 'Edit message...' : 'Message'}
                        placeholderTextColor={colors.inputPlaceholder}
                        value={editingMessage ? editText : inputText}
                        onChangeText={editingMessage ? setEditText : handleTextChange}
                        multiline
                        maxLength={2000}
                    />
                </View>

                {editingMessage ? (
                    <TouchableOpacity
                        style={styles.sendButton}
                        onPress={saveEdit}
                        activeOpacity={0.7}
                    >
                        <Ionicons name="checkmark-circle" size={34} color={colors.success} />
                    </TouchableOpacity>
                ) : (
                    <>
                        <AnimatedSendButton
                            visible={canSend}
                            onPress={sendMessage}
                            color={colors.tint}
                        />
                        {!canSend && (
                            <TouchableOpacity style={styles.iconButton} activeOpacity={0.6}>
                                <Ionicons name="mic" size={28} color={colors.tint} />
                            </TouchableOpacity>
                        )}
                    </>
                )}
            </View>
        </KeyboardAvoidingView>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    headerRight: {
        flexDirection: 'row', alignItems: 'center', marginRight: 8, gap: 8,
    },
    onlineBadge: {
        flexDirection: 'row', alignItems: 'center', gap: 4,
        paddingHorizontal: 8, paddingVertical: 4, borderRadius: 12,
    },
    onlineText: { fontSize: 13, fontWeight: '500' },
    messageList: { paddingVertical: 16, paddingHorizontal: 12 },
    emptyList: { flex: 1, justifyContent: 'center' },
    editBar: {
        flexDirection: 'row', alignItems: 'center', gap: 8,
        paddingHorizontal: 16, paddingVertical: 8,
        borderTopWidth: 2,
    },
    editBarText: { flex: 1, fontSize: 13, fontWeight: '600', letterSpacing: -0.2 },
    timestampRow: { flexDirection: 'row', alignItems: 'center', gap: 4, marginHorizontal: 8 },
    editedLabel: { fontSize: 10, fontStyle: 'italic', marginTop: 4 },
    emptyContainer: {
        flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 40,
    },
    emptyIcon: {
        width: 80, height: 80, borderRadius: 40,
        justifyContent: 'center', alignItems: 'center', marginBottom: 16,
    },
    emptyEmoji: { fontSize: 40 },
    emptyTitle: { fontSize: 20, fontWeight: '600', marginBottom: 8, letterSpacing: -0.4 },
    emptySubtitle: { fontSize: 15, textAlign: 'center', lineHeight: 20, letterSpacing: -0.2 },
    messageBubbleContainer: { marginBottom: 8, maxWidth: '80%' },
    ownMessage: { alignSelf: 'flex-end', alignItems: 'flex-end' },
    otherMessage: { alignSelf: 'flex-start', alignItems: 'flex-start' },
    senderName: {
        fontSize: 12, fontWeight: '600', marginBottom: 2, marginLeft: 12, letterSpacing: -0.2,
    },
    bubble: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 18 },
    messageText: { fontSize: 16, lineHeight: 22, letterSpacing: -0.3 },
    timestamp: { fontSize: 11, marginTop: 4, marginHorizontal: 8 },
    typingContainer: {
        flexDirection: 'row', alignItems: 'center',
        paddingHorizontal: 12, paddingVertical: 4, gap: 8,
    },
    typingBubble: { paddingHorizontal: 14, paddingVertical: 10, borderRadius: 18 },
    typingText: { fontSize: 12, fontStyle: 'italic' },
    onlineStrip: {
        flexDirection: 'row', alignItems: 'center',
        paddingHorizontal: 16, paddingVertical: 6, gap: 6,
        borderTopWidth: StyleSheet.hairlineWidth,
    },
    onlineStripText: { fontSize: 12 },
    inputContainer: {
        flexDirection: 'row', alignItems: 'flex-end',
        paddingHorizontal: 8, paddingVertical: 8,
        paddingBottom: Platform.OS === 'ios' ? 34 : 12,
        borderTopWidth: StyleSheet.hairlineWidth, gap: 6,
    },
    iconButton: {
        width: 36, height: 36, justifyContent: 'center', alignItems: 'center',
    },
    inputWrapper: {
        flex: 1, borderRadius: 20, borderWidth: 1,
        paddingHorizontal: 14, paddingVertical: 8,
        minHeight: 36, maxHeight: 100,
    },
    input: { fontSize: 17, lineHeight: 22, letterSpacing: -0.4, maxHeight: 84 },
    sendButton: { width: 36, height: 36, justifyContent: 'center', alignItems: 'center' },
});
