import { ref } from 'vue';
import { useAuth } from './useAuth';

export interface PendingRedirect {
    path: string;
    prompt?: string;
}

const { isAuthenticated } = useAuth();

const isIntroActive = ref(!isAuthenticated.value);
const isAuthModalRequested = ref(false);
const pendingRedirect = ref<PendingRedirect | null>(null);

export const useIntroState = () => ({
    isIntroActive,
    isAuthModalRequested,
    pendingRedirect,
    finishIntro: () => {
        isIntroActive.value = false;
    },
    requestAuthModal: (redirect?: PendingRedirect) => {
        if (redirect) {
            pendingRedirect.value = redirect;
        }
        isAuthModalRequested.value = true;
    },
    clearAuthModalRequest: () => {
        isAuthModalRequested.value = false;
    },
    consumePendingRedirect: () => {
        const target = pendingRedirect.value;
        pendingRedirect.value = null;
        return target;
    },
});
