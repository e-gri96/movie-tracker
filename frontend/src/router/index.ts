import { createRouter, createWebHistory } from 'vue-router';
import MainPage from '../pages/MainPage.vue';
import AiChatView from '../pages/AiChatView.vue';
import ProfilePage from '../pages/ProfilePage.vue';
import UserLibraryPage from '../pages/UserLibraryPage.vue';
import { useAuth } from '@/composables/useAuth';
import { useIntroState } from '@/composables/useIntroState';

const routes = [
    {
        path: '/',
        name: 'Main',
        component: MainPage,
    },
    {
        path: '/ai-chat',
        name: 'ai-chat',
        component: AiChatView,
        meta: { requiresAuth: true },
    },
    {
        path: '/profile',
        name: 'profile',
        component: ProfilePage,
        meta: { requiresAuth: true },
    },
    {
        path: '/library',
        name: 'library',
        component: UserLibraryPage,
        meta: { requiresAuth: true },
    },
    {
        path: '/:pathMatch(.*)*',
        redirect: '/',
    },
];

const router = createRouter({
    history: createWebHistory(),
    routes,
});

router.beforeEach((to) => {
    const { isAuthenticated, restoreSession } = useAuth();
    if (!isAuthenticated.value) {
        restoreSession();
    }

    if (to.meta.requiresAuth && !isAuthenticated.value) {
        const { finishIntro, requestAuthModal } = useIntroState();
        finishIntro();
        requestAuthModal({ path: to.fullPath });
        return '/';
    }

    return true;
});

export default router;
