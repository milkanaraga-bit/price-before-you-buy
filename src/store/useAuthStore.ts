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

    supabase.auth.getSession().then(({ data: { session } }) => {
      set({ session, status: session ? 'signed-in' : 'signed-out' });
      if (session) void get().refreshProfile();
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
    const profile = await getProfile(userId);
    set({ profile });
  },
}));
