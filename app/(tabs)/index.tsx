import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
    Alert,
    Animated,
    Easing,
    FlatList,
    Modal,
    Platform,
    RefreshControl,
    StyleSheet,
    Switch,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { useAuth } from '../../context/AuthContext';
import { useColors, useTheme } from '../../context/ThemeContext';
import supabase from '../../lib/supabase';

// ========================================
// ANIMATED COMPONENTS
// ========================================

/** Animated room list item — slides in with stagger */
function AnimatedRoomItem({ children, index }: { children: React.ReactNode; index: number }) {
    const translateX = useRef(new Animated.Value(-60)).current;
    const opacity = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        const delay = Math.min(index * 80, 400);
        Animated.parallel([
            Animated.timing(opacity, {
                toValue: 1,
                duration: 350,
                delay,
                easing: Easing.out(Easing.ease),
                useNativeDriver: true,
            }),
            Animated.spring(translateX, {
                toValue: 0,
                tension: 60,
                friction: 9,
                delay,
                useNativeDriver: true,
            }),
        ]).start();
    }, []);

    return (
        <Animated.View style={{ opacity, transform: [{ translateX }] }}>
            {children}
        </Animated.View>
    );
}

/** Floating FAB with gentle up-down animation */
function FloatingFAB({ onPress, color }: { onPress: () => void; color: string }) {
    const floatY = useRef(new Animated.Value(0)).current;
    const pressScale = useRef(new Animated.Value(1)).current;

    useEffect(() => {
        Animated.loop(
            Animated.sequence([
                Animated.timing(floatY, {
                    toValue: -6,
                    duration: 1500,
                    easing: Easing.inOut(Easing.ease),
                    useNativeDriver: true,
                }),
                Animated.timing(floatY, {
                    toValue: 0,
                    duration: 1500,
                    easing: Easing.inOut(Easing.ease),
                    useNativeDriver: true,
                }),
            ])
        ).start();
    }, []);

    const handlePressIn = () => {
        Animated.spring(pressScale, {
            toValue: 0.85,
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
        <Animated.View
            style={[
                styles.fabButton,
                { backgroundColor: color, transform: [{ translateY: floatY }, { scale: pressScale }] },
            ]}
        >
            <TouchableOpacity
                onPress={onPress}
                onPressIn={handlePressIn}
                onPressOut={handlePressOut}
                activeOpacity={1}
                style={styles.fabTouchable}
            >
                <Ionicons name="add" size={28} color="#FFFFFF" />
            </TouchableOpacity>
        </Animated.View>
    );
}

/** Animated modal content — springs in from scale 0.8 */
function AnimatedModalContent({ children, visible, colors }: { children: React.ReactNode; visible: boolean; colors: any }) {
    const scale = useRef(new Animated.Value(0.8)).current;
    const opacity = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        if (visible) {
            scale.setValue(0.8);
            opacity.setValue(0);
            Animated.parallel([
                Animated.spring(scale, {
                    toValue: 1,
                    tension: 65,
                    friction: 8,
                    useNativeDriver: true,
                }),
                Animated.timing(opacity, {
                    toValue: 1,
                    duration: 200,
                    useNativeDriver: true,
                }),
            ]).start();
        }
    }, [visible]);

    return (
        <Animated.View
            style={[
                styles.modalContent,
                { backgroundColor: colors.cardSolid, opacity, transform: [{ scale }] },
            ]}
        >
            {children}
        </Animated.View>
    );
}

// ========================================
// MAIN SCREEN
// ========================================

interface Room {
    id: string;
    name: string;
    type: string;
    last_message?: string;
    last_message_at?: string;
    is_member?: boolean;
}

export default function ConversationListScreen() {
    const colors = useColors();
    const { colorScheme, toggleTheme } = useTheme();
    const router = useRouter();
    const { user, profile, signOut } = useAuth();
    const [refreshing, setRefreshing] = useState(false);
    const [myRooms, setMyRooms] = useState<Room[]>([]);
    const [browseRooms, setBrowseRooms] = useState<Room[]>([]);
    const [searchText, setSearchText] = useState('');
    const [loading, setLoading] = useState(true);
    const [showBrowse, setShowBrowse] = useState(false);

    // Create room modal state
    const [showCreateModal, setShowCreateModal] = useState(false);
    const [newRoomName, setNewRoomName] = useState('');
    const [creating, setCreating] = useState(false);

    // Settings panel state
    const [showSettings, setShowSettings] = useState(false);
    const settingsSlide = useRef(new Animated.Value(400)).current;
    const settingsOpacity = useRef(new Animated.Value(0)).current;

    const displayName = profile?.full_name || profile?.username || user?.email?.split('@')[0] || 'User';
    const displayEmail = user?.email || '';
    const initials = displayName.split(' ').map((n: string) => n[0]).join('').toUpperCase().slice(0, 2);

    const toggleSettings = () => {
        if (showSettings) {
            Animated.parallel([
                Animated.timing(settingsSlide, { toValue: 400, duration: 250, easing: Easing.in(Easing.ease), useNativeDriver: true }),
                Animated.timing(settingsOpacity, { toValue: 0, duration: 200, useNativeDriver: true }),
            ]).start(() => setShowSettings(false));
        } else {
            setShowSettings(true);
            settingsSlide.setValue(400);
            settingsOpacity.setValue(0);
            Animated.parallel([
                Animated.spring(settingsSlide, { toValue: 0, tension: 65, friction: 10, useNativeDriver: true }),
                Animated.timing(settingsOpacity, { toValue: 1, duration: 200, useNativeDriver: true }),
            ]).start();
        }
    };

    const handleLogout = async () => {
        setShowSettings(false);
        if (Platform.OS === 'web') {
            const confirmed = window.confirm('Sign out?');
            if (confirmed) await signOut();
        } else {
            await signOut();
        }
    };

    // Title animation
    const titleScale = useRef(new Animated.Value(0.9)).current;
    const titleOpacity = useRef(new Animated.Value(0)).current;

    useEffect(() => {
        Animated.parallel([
            Animated.spring(titleScale, {
                toValue: 1, tension: 50, friction: 8, useNativeDriver: true,
            }),
            Animated.timing(titleOpacity, {
                toValue: 1, duration: 400, useNativeDriver: true,
            }),
        ]).start();
    }, []);

    // Fetch rooms user belongs to
    const fetchMyRooms = useCallback(async () => {
        if (!user) return;
        try {
            const { data: memberData } = await supabase
                .from('room_members')
                .select('room_id')
                .eq('user_id', user.id);

            if (!memberData || memberData.length === 0) {
                setMyRooms([]);
                setLoading(false);
                return;
            }

            const roomIds = memberData.map(m => m.room_id);
            const { data: roomsData } = await supabase
                .from('rooms')
                .select('*')
                .in('id', roomIds)
                .order('created_at', { ascending: false });

            if (roomsData) {
                const roomsWithMessages = await Promise.all(
                    roomsData.map(async (room) => {
                        const { data: messages } = await supabase
                            .from('messages')
                            .select('content, created_at')
                            .eq('room_id', room.id)
                            .order('created_at', { ascending: false })
                            .limit(1);

                        return {
                            ...room,
                            last_message: messages?.[0]?.content,
                            last_message_at: messages?.[0]?.created_at,
                            is_member: true,
                        };
                    })
                );
                setMyRooms(roomsWithMessages);
            }
        } catch (error) {
            console.error('Error fetching rooms:', error);
        } finally {
            setLoading(false);
        }
    }, [user]);

    // Fetch all group rooms for browsing
    const fetchBrowseRooms = useCallback(async () => {
        if (!user) return;
        try {
            const { data: allRooms } = await supabase
                .from('rooms')
                .select('*')
                .eq('type', 'group')
                .order('created_at', { ascending: false });

            const { data: memberData } = await supabase
                .from('room_members')
                .select('room_id')
                .eq('user_id', user.id);

            const myRoomIds = new Set((memberData || []).map(m => m.room_id));
            const available = (allRooms || [])
                .filter(r => !myRoomIds.has(r.id))
                .map(r => ({ ...r, is_member: false }));

            setBrowseRooms(available);
        } catch (error) {
            console.error('Error fetching browse rooms:', error);
        }
    }, [user]);

    useEffect(() => { fetchMyRooms(); }, [fetchMyRooms]);

    // Real-time: listen for new messages to update room list
    useEffect(() => {
        if (!user) return;
        const channel = supabase
            .channel('room-list-updates')
            .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages' }, () => {
                fetchMyRooms();
            })
            .subscribe();
        return () => { supabase.removeChannel(channel); };
    }, [user, fetchMyRooms]);

    const onRefresh = useCallback(async () => {
        setRefreshing(true);
        await fetchMyRooms();
        if (showBrowse) await fetchBrowseRooms();
        setRefreshing(false);
    }, [fetchMyRooms, fetchBrowseRooms, showBrowse]);

    // Create a new room
    const handleCreateRoom = async () => {
        if (!newRoomName.trim() || !user) return;
        setCreating(true);
        try {
            const { data: room, error: roomError } = await supabase
                .from('rooms')
                .insert({ name: newRoomName.trim(), type: 'group', created_by: user.id })
                .select()
                .single();
            if (roomError) throw roomError;
            await supabase.from('room_members').insert({ room_id: room.id, user_id: user.id });
            setShowCreateModal(false);
            setNewRoomName('');
            await fetchMyRooms();
            router.push(`/chat/${room.id}` as any);
        } catch (error: any) {
            Alert.alert('Error', error.message || 'Failed to create room');
        } finally {
            setCreating(false);
        }
    };

    // Join an existing room
    const handleJoinRoom = async (room: Room) => {
        if (!user) return;
        try {
            const { error } = await supabase
                .from('room_members')
                .insert({ room_id: room.id, user_id: user.id });
            if (error) throw error;
            setBrowseRooms(prev => prev.filter(r => r.id !== room.id));
            await fetchMyRooms();
            router.push(`/chat/${room.id}` as any);
        } catch (error: any) {
            Alert.alert('Error', error.message || 'Failed to join room');
        }
    };

    const toggleBrowse = () => {
        const next = !showBrowse;
        setShowBrowse(next);
        if (next) fetchBrowseRooms();
    };

    const filteredMyRooms = searchText
        ? myRooms.filter(r =>
            r.name?.toLowerCase().includes(searchText.toLowerCase()) ||
            r.last_message?.toLowerCase().includes(searchText.toLowerCase())
        )
        : myRooms;

    const formatTime = (dateStr?: string) => {
        if (!dateStr) return '';
        const date = new Date(dateStr);
        const now = new Date();
        const diffMs = now.getTime() - date.getTime();
        const diffHours = Math.floor(diffMs / 3600000);
        if (diffHours < 1) return 'Just now';
        if (diffHours < 24) return `${diffHours}h ago`;
        return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
    };

    const renderMyRoomItem = ({ item, index }: { item: Room; index: number }) => (
        <AnimatedRoomItem index={index}>
            <TouchableOpacity
                style={styles.roomItem}
                onPress={() => router.push(`/chat/${item.id}` as any)}
                activeOpacity={0.6}
            >
                <View style={[styles.roomAvatar, { backgroundColor: colors.tint }]}>
                    <Text style={styles.roomAvatarText}>👥</Text>
                </View>
                <View style={styles.roomInfo}>
                    <View style={styles.roomHeader}>
                        <Text style={[styles.roomName, { color: colors.text }]} numberOfLines={1}>
                            {item.name || 'Unnamed Room'}
                        </Text>
                        <Text style={[styles.roomTime, { color: colors.textTertiary }]}>
                            {formatTime(item.last_message_at)}
                        </Text>
                    </View>
                    <Text style={[styles.roomLastMessage, { color: colors.textSecondary }]} numberOfLines={2}>
                        {item.last_message || 'No messages yet'}
                    </Text>
                </View>
            </TouchableOpacity>
            {index < filteredMyRooms.length - 1 && (
                <View style={[styles.separator, { backgroundColor: colors.separator, marginLeft: 84 }]} />
            )}
        </AnimatedRoomItem>
    );

    const renderBrowseRoomItem = ({ item, index }: { item: Room; index: number }) => (
        <AnimatedRoomItem index={index}>
            <View style={[styles.browseItem, { backgroundColor: colors.cardSolid }]}>
                <View style={[styles.browseAvatar, { backgroundColor: colors.tintSecondary }]}>
                    <Text style={styles.roomAvatarText}>🌐</Text>
                </View>
                <View style={styles.browseInfo}>
                    <Text style={[styles.roomName, { color: colors.text }]} numberOfLines={1}>
                        {item.name || 'Unnamed Room'}
                    </Text>
                    <Text style={[styles.browseSubtitle, { color: colors.textTertiary }]}>
                        Group Chat
                    </Text>
                </View>
                <TouchableOpacity
                    style={[styles.joinButton, { backgroundColor: colors.tint }]}
                    onPress={() => handleJoinRoom(item)}
                    activeOpacity={0.7}
                >
                    <Text style={styles.joinButtonText}>Join</Text>
                </TouchableOpacity>
            </View>
        </AnimatedRoomItem>
    );

    const renderHeader = () => (
        <View style={[styles.header, { backgroundColor: colors.background }]}>
            <View style={styles.titleRow}>
                <Animated.Text
                    style={[
                        styles.largeTitle,
                        { color: colors.text, opacity: titleOpacity, transform: [{ scale: titleScale }] },
                    ]}
                >
                    Messages
                </Animated.Text>
                <View style={styles.headerButtons}>
                    <TouchableOpacity
                        style={styles.headerButton}
                        onPress={toggleBrowse}
                        activeOpacity={0.6}
                    >
                        <Ionicons
                            name={showBrowse ? "chatbubble-ellipses" : "globe-outline"}
                            size={26}
                            color={colors.tint}
                        />
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={styles.headerButton}
                        onPress={() => setShowCreateModal(true)}
                        activeOpacity={0.6}
                    >
                        <Ionicons name="create-outline" size={26} color={colors.tint} />
                    </TouchableOpacity>
                    <TouchableOpacity
                        style={styles.headerButton}
                        onPress={toggleSettings}
                        activeOpacity={0.6}
                    >
                        <Ionicons name={showSettings ? "settings" : "settings-outline"} size={24} color={colors.tint} />
                    </TouchableOpacity>
                </View>
            </View>
            <View style={[styles.searchContainer, { backgroundColor: colors.inputBackground }]}>
                <Ionicons name="search" size={18} color={colors.textTertiary} style={styles.searchIcon} />
                <TextInput
                    style={[styles.searchInput, { color: colors.text }]}
                    placeholder="Search"
                    placeholderTextColor={colors.inputPlaceholder}
                    value={searchText}
                    onChangeText={setSearchText}
                />
                {searchText.length > 0 && (
                    <TouchableOpacity onPress={() => setSearchText('')} activeOpacity={0.6}>
                        <View style={[styles.clearButton, { backgroundColor: colors.textTertiary }]}>
                            <Ionicons name="close" size={12} color={colors.cardSolid} />
                        </View>
                    </TouchableOpacity>
                )}
            </View>
            {showBrowse && (
                <View style={[styles.browseHeader, { borderBottomColor: colors.separator }]}>
                    <Ionicons name="globe-outline" size={18} color={colors.tint} />
                    <Text style={[styles.browseHeaderText, { color: colors.tint }]}>
                        Browse Rooms — tap "Join" to enter a room
                    </Text>
                </View>
            )}
        </View>
    );

    const renderEmpty = () => (
        <View style={styles.emptyContainer}>
            <View style={[styles.emptyIcon, { backgroundColor: colors.inputBackground }]}>
                <Ionicons
                    name={showBrowse ? "globe-outline" : "chatbubbles"}
                    size={48}
                    color={colors.textTertiary}
                />
            </View>
            <Text style={[styles.emptyTitle, { color: colors.text }]}>
                {showBrowse ? 'No Rooms to Join' : 'No Conversations'}
            </Text>
            <Text style={[styles.emptySubtitle, { color: colors.textSecondary }]}>
                {showBrowse
                    ? 'All rooms have been joined, or none exist yet. Create one!'
                    : 'Tap the ✏️ button to create a new chat room, or 🌐 to browse existing rooms.'
                }
            </Text>
        </View>
    );

    const displayData = showBrowse ? browseRooms : filteredMyRooms;

    return (
        <View style={[styles.container, { backgroundColor: colors.background }]}>
            <FlatList
                data={displayData}
                renderItem={showBrowse ? renderBrowseRoomItem : renderMyRoomItem}
                keyExtractor={(item) => item.id}
                ListHeaderComponent={renderHeader}
                contentContainerStyle={displayData.length === 0 ? styles.emptyList : styles.list}
                ListEmptyComponent={!loading ? renderEmpty : null}
                refreshControl={
                    <RefreshControl
                        refreshing={refreshing}
                        onRefresh={onRefresh}
                        tintColor={colors.tint}
                    />
                }
                showsVerticalScrollIndicator={false}
                stickyHeaderIndices={[0]}
            />

            {/* Floating animated FAB */}
            <FloatingFAB onPress={() => setShowCreateModal(true)} color={colors.tint} />

            {/* Create Room Modal */}
            <Modal
                visible={showCreateModal}
                transparent
                animationType="fade"
                onRequestClose={() => setShowCreateModal(false)}
            >
                <View style={[styles.modalOverlay, { backgroundColor: colors.overlay }]}>
                    <AnimatedModalContent visible={showCreateModal} colors={colors}>
                        <Text style={[styles.modalTitle, { color: colors.text }]}>New Chat Room</Text>
                        <Text style={[styles.modalSubtitle, { color: colors.textSecondary }]}>
                            Create a room so others can find and join it
                        </Text>

                        <View style={[styles.modalInput, { backgroundColor: colors.inputBackground, borderColor: colors.inputBorder }]}>
                            <Ionicons name="chatbubbles-outline" size={20} color={colors.textTertiary} />
                            <TextInput
                                style={[styles.modalInputText, { color: colors.text }]}
                                placeholder="Room name (e.g. General Chat)"
                                placeholderTextColor={colors.inputPlaceholder}
                                value={newRoomName}
                                onChangeText={setNewRoomName}
                                autoFocus
                                maxLength={50}
                            />
                        </View>

                        <View style={styles.modalButtons}>
                            <TouchableOpacity
                                style={[styles.modalButton, styles.cancelButton, { borderColor: colors.separator }]}
                                onPress={() => { setShowCreateModal(false); setNewRoomName(''); }}
                                activeOpacity={0.7}
                            >
                                <Text style={[styles.cancelButtonText, { color: colors.text }]}>Cancel</Text>
                            </TouchableOpacity>
                            <TouchableOpacity
                                style={[
                                    styles.modalButton,
                                    styles.createButton,
                                    { backgroundColor: colors.tint, opacity: newRoomName.trim() && !creating ? 1 : 0.5 },
                                ]}
                                onPress={handleCreateRoom}
                                disabled={!newRoomName.trim() || creating}
                                activeOpacity={0.7}
                            >
                                <Text style={styles.createButtonText}>
                                    {creating ? 'Creating...' : 'Create'}
                                </Text>
                            </TouchableOpacity>
                        </View>
                    </AnimatedModalContent>
                </View>
            </Modal>

            {/* Floating Settings Panel — Instagram DM style */}
            {showSettings && (
                <Animated.View
                    style={[
                        styles.settingsPanel,
                        {
                            backgroundColor: colors.cardSolid,
                            opacity: settingsOpacity,
                            transform: [{ translateY: settingsSlide }],
                        },
                    ]}
                >
                    {/* Panel Header */}
                    <View style={[styles.panelHeader, { borderBottomColor: colors.separator }]}>
                        <Text style={[styles.panelTitle, { color: colors.text }]}>Settings</Text>
                        <TouchableOpacity onPress={toggleSettings} activeOpacity={0.6}>
                            <View style={[styles.panelClose, { backgroundColor: colors.inputBackground }]}>
                                <Ionicons name="close" size={16} color={colors.textSecondary} />
                            </View>
                        </TouchableOpacity>
                    </View>

                    {/* Profile */}
                    <View style={[styles.panelProfile, { borderBottomColor: colors.separator }]}>
                        <View style={[styles.panelAvatar, { backgroundColor: colors.tint }]}>
                            <Text style={styles.panelAvatarText}>{initials}</Text>
                        </View>
                        <View style={{ flex: 1 }}>
                            <Text style={[styles.panelName, { color: colors.text }]}>{displayName}</Text>
                            <Text style={[styles.panelEmail, { color: colors.textTertiary }]}>{displayEmail}</Text>
                        </View>
                    </View>

                    {/* Options */}
                    <View style={[styles.panelOption, { borderBottomColor: colors.separator }]}>
                        <View style={[styles.panelOptionIcon, { backgroundColor: '#1C1C1E' }]}>
                            <Ionicons name="moon" size={14} color="#FFFFFF" />
                        </View>
                        <Text style={[styles.panelOptionLabel, { color: colors.text }]}>Dark Mode</Text>
                        <Switch
                            value={colorScheme === 'dark'}
                            onValueChange={toggleTheme}
                            trackColor={{ false: colors.inputBackground, true: colors.success }}
                            thumbColor="#FFFFFF"
                            style={Platform.OS !== 'ios' ? { transform: [{ scaleX: 0.8 }, { scaleY: 0.8 }] } : undefined}
                        />
                    </View>

                    <TouchableOpacity
                        style={styles.panelOption}
                        onPress={handleLogout}
                        activeOpacity={0.6}
                    >
                        <View style={[styles.panelOptionIcon, { backgroundColor: '#FF3B30' }]}>
                            <Ionicons name="log-out-outline" size={14} color="#FFFFFF" />
                        </View>
                        <Text style={[styles.panelOptionLabel, { color: '#FF3B30' }]}>Sign Out</Text>
                        <Ionicons name="chevron-forward" size={16} color={colors.textTertiary} />
                    </TouchableOpacity>
                </Animated.View>
            )}
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1 },
    header: {
        paddingTop: Platform.OS === 'ios' ? 60 : 50,
        paddingHorizontal: 16,
        paddingBottom: 10,
    },
    titleRow: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginBottom: 12,
    },
    largeTitle: {
        fontSize: 34, fontWeight: '700', letterSpacing: 0.4,
    },
    headerButtons: { flexDirection: 'row', gap: 16 },
    headerButton: { padding: 4 },
    searchContainer: {
        flexDirection: 'row', alignItems: 'center',
        borderRadius: 10, paddingHorizontal: 10, height: 36,
    },
    searchIcon: { marginRight: 6 },
    searchInput: {
        flex: 1, fontSize: 17, letterSpacing: -0.4, paddingVertical: 0,
    },
    clearButton: {
        width: 18, height: 18, borderRadius: 9,
        justifyContent: 'center', alignItems: 'center',
    },
    browseHeader: {
        flexDirection: 'row', alignItems: 'center', gap: 8,
        marginTop: 12, paddingBottom: 8,
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    browseHeaderText: {
        fontSize: 14, fontWeight: '500', letterSpacing: -0.2,
    },
    list: { paddingBottom: 100 },
    emptyList: { flex: 1 },
    separator: { height: StyleSheet.hairlineWidth },
    roomItem: {
        flexDirection: 'row', alignItems: 'center',
        paddingHorizontal: 16, paddingVertical: 12,
    },
    roomAvatar: {
        width: 56, height: 56, borderRadius: 28,
        justifyContent: 'center', alignItems: 'center',
    },
    roomAvatarText: { fontSize: 24 },
    roomInfo: { flex: 1, marginLeft: 12 },
    roomHeader: {
        flexDirection: 'row', justifyContent: 'space-between',
        alignItems: 'center', marginBottom: 4,
    },
    roomName: {
        fontSize: 17, fontWeight: '600', letterSpacing: -0.4,
        flex: 1, marginRight: 8,
    },
    roomTime: { fontSize: 14, letterSpacing: -0.2 },
    roomLastMessage: { fontSize: 15, letterSpacing: -0.2, lineHeight: 20 },
    browseItem: {
        flexDirection: 'row', alignItems: 'center',
        marginHorizontal: 16, marginVertical: 4,
        padding: 12, borderRadius: 12,
    },
    browseAvatar: {
        width: 48, height: 48, borderRadius: 24,
        justifyContent: 'center', alignItems: 'center',
    },
    browseInfo: { flex: 1, marginLeft: 12 },
    browseSubtitle: { fontSize: 13, marginTop: 2 },
    joinButton: {
        paddingHorizontal: 20, paddingVertical: 8, borderRadius: 20,
    },
    joinButtonText: { color: '#FFFFFF', fontSize: 15, fontWeight: '600' },
    emptyContainer: {
        flex: 1, justifyContent: 'center', alignItems: 'center',
        paddingHorizontal: 40, paddingTop: 100,
    },
    emptyIcon: {
        width: 100, height: 100, borderRadius: 50,
        justifyContent: 'center', alignItems: 'center', marginBottom: 20,
    },
    emptyTitle: { fontSize: 22, fontWeight: '600', marginBottom: 8, letterSpacing: -0.4 },
    emptySubtitle: { fontSize: 15, textAlign: 'center', lineHeight: 20, letterSpacing: -0.2 },
    fabButton: {
        position: 'absolute',
        bottom: 100, right: 20,
        width: 56, height: 56, borderRadius: 28,
        justifyContent: 'center', alignItems: 'center',
        ...Platform.select({
            ios: {
                shadowColor: '#007AFF',
                shadowOffset: { width: 0, height: 4 },
                shadowOpacity: 0.3,
                shadowRadius: 8,
            },
            android: { elevation: 8 },
        }),
    },
    fabTouchable: {
        width: 56, height: 56, borderRadius: 28,
        justifyContent: 'center', alignItems: 'center',
    },
    modalOverlay: {
        flex: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 24,
    },
    modalContent: {
        width: '100%', maxWidth: 400, borderRadius: 16, padding: 24,
        ...Platform.select({
            ios: {
                shadowColor: '#000',
                shadowOffset: { width: 0, height: 8 },
                shadowOpacity: 0.2,
                shadowRadius: 24,
            },
            android: { elevation: 16 },
        }),
    },
    modalTitle: {
        fontSize: 20, fontWeight: '700', letterSpacing: -0.4,
        textAlign: 'center', marginBottom: 4,
    },
    modalSubtitle: {
        fontSize: 14, textAlign: 'center', marginBottom: 20, letterSpacing: -0.2,
    },
    modalInput: {
        flexDirection: 'row', alignItems: 'center',
        borderRadius: 12, borderWidth: 1,
        paddingHorizontal: 14, height: 48, gap: 10, marginBottom: 20,
    },
    modalInputText: { flex: 1, fontSize: 16, letterSpacing: -0.3 },
    modalButtons: { flexDirection: 'row', gap: 12 },
    modalButton: {
        flex: 1, height: 44, borderRadius: 12,
        justifyContent: 'center', alignItems: 'center',
    },
    cancelButton: { borderWidth: 1 },
    cancelButtonText: { fontSize: 16, fontWeight: '500' },
    createButton: {},
    createButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '600' },
    // Settings Panel
    settingsPanel: {
        position: 'absolute',
        bottom: 80, right: 16,
        width: 300,
        borderRadius: 16,
        overflow: 'hidden',
        ...Platform.select({
            ios: {
                shadowColor: '#000', shadowOffset: { width: 0, height: 8 },
                shadowOpacity: 0.15, shadowRadius: 24,
            },
            android: { elevation: 16 },
            web: {
                shadowColor: '#000', shadowOffset: { width: 0, height: 8 },
                shadowOpacity: 0.15, shadowRadius: 24,
            },
        }),
    },
    panelHeader: {
        flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
        paddingHorizontal: 16, paddingVertical: 14,
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    panelTitle: { fontSize: 16, fontWeight: '700', letterSpacing: -0.3 },
    panelClose: {
        width: 26, height: 26, borderRadius: 13,
        justifyContent: 'center', alignItems: 'center',
    },
    panelProfile: {
        flexDirection: 'row', alignItems: 'center', gap: 12,
        paddingHorizontal: 16, paddingVertical: 14,
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    panelAvatar: {
        width: 36, height: 36, borderRadius: 18,
        justifyContent: 'center', alignItems: 'center',
    },
    panelAvatarText: { fontSize: 14, fontWeight: '600', color: '#FFFFFF' },
    panelName: { fontSize: 14, fontWeight: '600', letterSpacing: -0.3 },
    panelEmail: { fontSize: 11, letterSpacing: -0.2, marginTop: 1 },
    panelOption: {
        flexDirection: 'row', alignItems: 'center', gap: 10,
        paddingHorizontal: 16, paddingVertical: 12,
        borderBottomWidth: StyleSheet.hairlineWidth,
    },
    panelOptionIcon: {
        width: 26, height: 26, borderRadius: 6,
        justifyContent: 'center', alignItems: 'center',
    },
    panelOptionLabel: { flex: 1, fontSize: 14, fontWeight: '500', letterSpacing: -0.2 },
});
