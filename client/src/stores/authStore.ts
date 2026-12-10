import { create } from "zustand";
import type { AuthUser, LoginResponse } from "@medez/shared";
import axios from "axios";

interface AuthState {
  accessToken: string | null;
  user: AuthUser | null;
  isHydrating: boolean;
  setSession: (accessToken: string, user: AuthUser) => void;
  clearSession: () => void;
  hydrateSession: () => Promise<void>;
}

const baseURL = import.meta.env.VITE_API_BASE_URL ?? "/api/v1";

export const useAuthStore = create<AuthState>((set, get) => ({
  accessToken: null,
  user: null,
  isHydrating: true,

  setSession: (accessToken, user) => {
    set({ accessToken, user, isHydrating: false });
  },

  clearSession: () => {
    set({ accessToken: null, user: null, isHydrating: false });
  },

  hydrateSession: async () => {
    if (get().user) {
      set({ isHydrating: false });
      return;
    }

    try {
      const response = await axios.post<LoginResponse>(
        `${baseURL}/auth/refresh`,
        {},
        { withCredentials: true }
      );
      set({
        accessToken: response.data.accessToken,
        user: response.data.user,
        isHydrating: false
      });
    } catch {
      set({ accessToken: null, user: null, isHydrating: false });
    }
  }
}));
