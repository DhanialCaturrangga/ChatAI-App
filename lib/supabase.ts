// Supabase client for React Native (iOS/Android)
// Uses expo-sqlite's localStorage polyfill for session persistence
import 'expo-sqlite/localStorage/install';
import { createClient } from '@supabase/supabase-js';
import { AppState } from 'react-native';

const supabaseUrl = process.env.EXPO_PUBLIC_SUPABASE_URL || '';
const supabaseAnonKey = process.env.EXPO_PUBLIC_SUPABASE_ANON_KEY || '';

const supabase = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
        storage: localStorage, // from expo-sqlite polyfill
        autoRefreshToken: true,
        persistSession: true,
        detectSessionInUrl: false, // REQUIRED for React Native!
    },
});

// IMPORTANT: Handle app state changes to manage session refresh
// Without this, user will be logged out after ~1 hour
AppState.addEventListener('change', (state) => {
    if (state === 'active') {
        supabase.auth.startAutoRefresh();
    } else {
        supabase.auth.stopAutoRefresh();
    }
});

export default supabase;
