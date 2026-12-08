import { computed, ref } from 'vue';
import { authApi, type AuthResponse } from '@/api/authApi';

// Достаём { users_id, login } из payload JWT-токена и проверяем, не истёк ли срок его действия
const parseUserFromToken = (rawToken: string | null): AuthResponse['user'] | null => {
  if (!rawToken) return null;

  try {
    const parts = rawToken.split('.');
    if (parts.length < 2) return null;

    // Декодируем base64url с корректной поддержкой кириллицы в логине
    const base64 = parts[1]!.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + ((4 - (base64.length % 4)) % 4), '=');
    const jsonPayload = decodeURIComponent(
      atob(padded)
        .split('')
        .map((c) => '%' + ('00' + c.charCodeAt(0).toString(16)).slice(-2))
        .join('')
    );

    const payload = JSON.parse(jsonPayload);

    // Если у токена есть exp и он уже просрочен — считаем сессию недействительной
    if (payload.exp && Date.now() >= payload.exp * 1000) {
      return null;
    }

    if (payload.users_id && payload.login) {
      return {
        users_id: String(payload.users_id),
        login: String(payload.login),
      };
    }

    return null;
  } catch {
    return null;
  }
};

const initialToken = localStorage.getItem('token');
const initialUser = parseUserFromToken(initialToken);

// Если токен в storage оказался битым или просроченным — сразу чистим
if (initialToken && !initialUser) {
  localStorage.removeItem('token');
}

const token = ref<string | null>(initialUser ? initialToken : null);
const user = ref<AuthResponse['user'] | null>(initialUser);

const isAuthenticated = computed(() => !!token.value && !!user.value);

const setSession = (authData: AuthResponse) => {
  token.value = authData.token;
  user.value = authData.user;
  localStorage.setItem('token', authData.token);
};

const clearSession = () => {
  token.value = null;
  user.value = null;
  localStorage.removeItem('token');
  localStorage.removeItem('movie-tracker-chat-session-id');
};

export const useAuth = () => ({
  token,
  user,
  isAuthenticated,
  login: async (payload: { login: string; password: string }) => {
    const authData = await authApi.login(payload);
    setSession(authData);
    return authData;
  },
  register: async (payload: {
    login: string;
    password: string;
    secret_question: string;
    secret_answer: string;
  }) => {
    const authData = await authApi.register(payload);
    setSession(authData);
    return authData;
  },
  resetPassword: async (payload: {
    login: string;
    password: string;
    secret_answer: string;
  }) => {
    const authData = await authApi.resetPassword(payload);
    setSession(authData);
    return authData;
  },
  logout: () => {
    clearSession();
  },
  restoreSession: () => {
    const savedToken = localStorage.getItem('token');
    const parsedUser = parseUserFromToken(savedToken);

    if (!savedToken || !parsedUser) {
      clearSession();
      return false;
    }

    token.value = savedToken;
    user.value = parsedUser;
    return true;
  },
});
