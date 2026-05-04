import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.REACT_APP_SUPABASE_URL;
const supabaseAnonKey = process.env.REACT_APP_SUPABASE_ANON_KEY;

console.log('[Supabase] REACT_APP_SUPABASE_URL loaded:', Boolean(supabaseUrl));
console.log('[Supabase] REACT_APP_SUPABASE_ANON_KEY loaded:', Boolean(supabaseAnonKey));

// Check if Supabase is properly configured
export const isSupabaseConfigured = () => {
  return Boolean(
    supabaseUrl &&
    supabaseUrl !== 'your_supabase_url_here' &&
    supabaseAnonKey &&
    supabaseAnonKey !== 'your_supabase_anon_key_here'
  );
};

// Create a real client only if configured, null otherwise
let _supabase = null;

// Supabase auth uses browser LockManager by default. In some browsers/dev setups,
// the lock can be force-stolen and raise uncaught AbortError exceptions.
// This in-tab lock queue avoids that browser-specific behavior.
const inTabAuthLock = (() => {
  const queues = new Map();

  return async (name, _acquireTimeout, fn) => {
    const previous = queues.get(name) || Promise.resolve();
    let releaseCurrent;
    const current = new Promise((resolve) => {
      releaseCurrent = resolve;
    });
    const nextTail = previous.then(() => current);
    queues.set(name, nextTail);

    await previous;
    try {
      return await fn();
    } finally {
      releaseCurrent();
      if (queues.get(name) === nextTail) {
        queues.delete(name);
      }
    }
  };
})();

if (isSupabaseConfigured()) {
  _supabase = createClient(supabaseUrl, supabaseAnonKey, {
    auth: {
      lock: inTabAuthLock,
    },
  });
}

// Export a proxy that silently fails for unconfigured calls
export const supabase = _supabase || {
  auth: {
    getSession: () => Promise.resolve({ data: { session: null } }),
    onAuthStateChange: () => ({ data: { subscription: { unsubscribe: () => {} } } }),
    signUp: () => Promise.resolve({ data: null, error: { message: 'Supabase not configured' } }),
    signInWithPassword: () => Promise.resolve({ data: null, error: { message: 'Supabase not configured' } }),
    signOut: () => Promise.resolve(),
  },
  from: () => ({
    select: () => ({ eq: () => ({ single: () => Promise.resolve({ data: null }), order: () => ({ limit: () => Promise.resolve({ data: [] }) }), data: [] }), order: () => ({ ascending: true, data: [] }) }),
    insert: () => ({ select: () => ({ single: () => Promise.resolve({ data: null }) }) }),
    update: () => ({ eq: () => Promise.resolve({}) }),
    delete: () => ({ eq: () => Promise.resolve({}) }),
  }),
  storage: {
    from: () => ({
      upload: () => Promise.resolve({ error: { message: 'Supabase not configured' } }),
      getPublicUrl: () => ({ data: { publicUrl: '' } }),
    }),
  },
};
