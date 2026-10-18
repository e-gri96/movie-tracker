import { computed, ref } from 'vue';
import { authApi, type AuthResponse } from '@/api/authApi';

const token = ref<string | null>(localStorage.getItem('token'));
const user = ref<AuthResponse['user'] | null>(null);

const isAuthenticated = computed(() => !!token.value);

const setSession = (authData: AuthResponse) => {
  token.value = authData.token;
  user.value = authData.user;
  localStorage.setItem('token', authData.token);
};

const clearSession = () => {
  token.value = null;
  user.value = null;
  localStorage.removeItem('token');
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
  logout: () => {
    clearSession();
  },
  restoreSession: () => {
    const savedToken = localStorage.getItem('token');

    if (!savedToken) {
      clearSession();
      return false;
    }

    token.value = savedToken;
    return true;
  },
});
