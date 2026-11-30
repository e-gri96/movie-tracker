import { ref } from 'vue';

interface PendingRedirect {
    path: string;
    prompt?: string;
}

const isIntroActive = ref(!localStorage.getItem('token'));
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
