import { create } from 'zustand';
import type { Session } from '@supabase/supabase-js';
import { supabase } from '@/lib/supabase';
import { getProfile } from '@/api/auth';
import type { Profile } from '@/types/models';

interface AuthState {
  status: 'loading' | 'signed-in' | 'signed-out';
  session: Session | null;
  profile: Profile | null;
  initialize: () => void;
  refreshProfile: () => Promise<void>;
}

let initialized = false;

// A hung network request that neither resolves nor rejects (unusual, but
// real on flaky mobile connections) would bypass even a .catch() and leave
// the splash screen up forever, since App.tsx only hides it once status
// leaves 'loading'. Racing against a timeout guarantees status always
// settles one way or another.
function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => setTimeout(() => reject(new Error('Timed out')), ms)),
  ]);
}

export const useAuthStore = create<AuthState>((set, get) => ({
  status: 'loading',
  session: null,
  profile: null,

  // Idempotent on purpose — App.tsx calls this from a top-level effect,
  // which under React 18 Strict Mode / fast refresh can run twice. The
  // Supabase auth listener itself must only ever be attached once, or
  // every subsequent auth event fires its handler multiple times.
  initialize: () => {
    if (initialized) return;
    initialized = true;

    withTimeout(supabase.auth.getSession(), 8000)
      .then(({ data: { session } }) => {
        set({ session, status: session ? 'signed-in' : 'signed-out' });
        if (session) void get().refreshProfile();
      })
      .catch((err) => {
        // A failed/unreachable session check must never leave the app
        // stuck on the splash screen forever — fall back to the signed-out
        // (sign-in) screen so the user can see something and retry.
        console.error('Failed to restore session', err);
        set({ status: 'signed-out' });
      });

    supabase.auth.onAuthStateChange((_event, session) => {
      set({ session, status: session ? 'signed-in' : 'signed-out' });
      if (session) {
        void get().refreshProfile();
      } else {
        set({ profile: null });
      }
    });
  },

  refreshProfile: async () => {
    const userId = get().session?.user.id;
    if (!userId) return;
    try {
      const profile = await getProfile(userId);
      set({ profile });
    } catch (err) {
      console.error('Failed to load profile', err);
    }
  },
}));
