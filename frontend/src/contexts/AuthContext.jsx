import { createContext, useContext, useEffect, useState } from 'react';
import { supabase, isSupabaseConfigured } from '../lib/supabase';

const AuthContext = createContext({});

export const useAuth = () => useContext(AuthContext);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!isSupabaseConfigured()) {
      setLoading(false);
      return;
    }

    // Get initial session
    supabase.auth.getSession().then(({ data: { session } }) => {
      setUser(session?.user ?? null);
      if (session?.access_token) {
        localStorage.setItem('supabase_access_token', session.access_token);
      }
      if (session?.user) fetchProfile(session.user.id);
      setLoading(false);
    }).catch(() => {
      setLoading(false);
    });

    // Listen for auth changes
    const { data: { subscription } } = supabase.auth.onAuthStateChange(
      async (_event, session) => {
        setUser(session?.user ?? null);
        if (session?.access_token) {
          localStorage.setItem('supabase_access_token', session.access_token);
        } else {
          localStorage.removeItem('supabase_access_token');
        }
        if (session?.user) fetchProfile(session.user.id);
        else setProfile(null);
      }
    );

    return () => subscription.unsubscribe();
  }, []);

  const fetchProfile = async (userId) => {
    try {
      console.log('[Auth] Fetching profile for user:', userId);
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', userId)
        .single();
      
      if (error && error.code === 'PGRST116') {
        // No profile row exists — create one from auth metadata
        console.log('[Auth] No profile found, creating from auth metadata...');
        const { data: { user: authUser } } = await supabase.auth.getUser();
        const fullName = authUser?.user_metadata?.full_name || authUser?.email?.split('@')[0] || '';
        const { data: newProfile } = await supabase
          .from('profiles')
          .upsert({ id: userId, full_name: fullName, plan: 'free' })
          .select()
          .single();
        console.log('[Auth] Created profile:', newProfile);
        setProfile(newProfile);
        return;
      }
      
      if (error) throw error;
      console.log('[Auth] Profile loaded:', data);
      setProfile(data);
    } catch (err) {
      console.error('[Auth] Profile fetch failed:', err);
    }
  };

  const normalizeAuthError = (err, fallbackMessage) => {
    if (!err) return { message: fallbackMessage };
    const message = err.message || fallbackMessage;

    if (/failed to fetch|networkerror|load failed/i.test(message)) {
      const configuredSupabaseUrl = process.env.REACT_APP_SUPABASE_URL;
      let supabaseHost = '';

      try {
        supabaseHost = configuredSupabaseUrl ? new URL(configuredSupabaseUrl).host : '';
      } catch (_parseErr) {
        supabaseHost = '';
      }

      if (typeof navigator !== 'undefined' && navigator.onLine === false) {
        return {
          message: 'No internet connection detected. Please reconnect and try again.',
        };
      }

      return {
        message: supabaseHost
          ? `Cannot reach Supabase host (${supabaseHost}). Check your REACT_APP_SUPABASE_URL or DNS/network settings.`
          : 'Cannot reach Supabase. Check your REACT_APP_SUPABASE_URL and network settings.',
      };
    }

    if (err.name === 'AbortError' && /lock|steal/i.test(message)) {
      return {
        message: 'Authentication is temporarily busy. Please try again.',
      };
    }

    return { message };
  };

  const signUp = async (email, password, fullName) => {
    if (!isSupabaseConfigured()) {
      return { error: { message: 'Supabase is not configured. Please add REACT_APP_SUPABASE_URL and REACT_APP_SUPABASE_ANON_KEY to your .env file.' } };
    }
    try {
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: { data: { full_name: fullName } },
      });
      return { data, error };
    } catch (err) {
      console.error('[Auth] signUp failed:', err);
      return {
        data: null,
        error: normalizeAuthError(err, 'Sign up failed. Please try again.'),
      };
    }
  };

  const signIn = async (email, password) => {
    if (!isSupabaseConfigured()) {
      return { error: { message: 'Supabase is not configured. Please add REACT_APP_SUPABASE_URL and REACT_APP_SUPABASE_ANON_KEY to your .env file.' } };
    }
    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });
      return { data, error };
    } catch (err) {
      console.error('[Auth] signIn failed:', err);
      return {
        data: null,
        error: normalizeAuthError(err, 'Sign in failed. Please try again.'),
      };
    }
  };

  const signOut = async () => {
    if (isSupabaseConfigured()) {
      await supabase.auth.signOut();
    }
    localStorage.removeItem('supabase_access_token');
    setUser(null);
    setProfile(null);
  };

  const updateProfile = async (updates) => {
    if (!user) return;
    try {
      await supabase.from('profiles').update(updates).eq('id', user.id);
      await fetchProfile(user.id);
    } catch (err) {
      console.error('Profile update error:', err);
    }
  };

  const value = {
    user,
    profile,
    loading,
    signUp,
    signIn,
    signOut,
    fetchProfile,
    updateProfile,
    isConfigured: isSupabaseConfigured(),
  };

  return (
    <AuthContext.Provider value={value}>
      {children}
    </AuthContext.Provider>
  );
}
