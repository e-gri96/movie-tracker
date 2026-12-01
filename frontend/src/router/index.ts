import { createRouter, createWebHistory } from 'vue-router';
import MainPage from '../pages/MainPage.vue';
import AiChatView from '../pages/AiChatView.vue';
import ProfilePage from '../pages/ProfilePage.vue'
import UserLibraryPage from '../pages/UserLibraryPage.vue'

const routes = [
    {
        path: '/',
        name: 'Main',
        component: MainPage,
    },
    {
        path: '/ai-chat',
        name: 'ai-chat',
        component: AiChatView, // Привязываем компонент к адресу
        meta: { requiresAuth: true }
    },
    {
        path: '/profile',
        name: 'profile',
        component: ProfilePage,
    },
    {
        path: '/library',
        name: 'library',
        component: UserLibraryPage,
    }
];

const router = createRouter({
    history: createWebHistory(),
    routes,
});

router.beforeEach((to, from, next) => {
    const token = localStorage.getItem('token');

    if (to.meta.requiresAuth && !token) {
        next('/');  // ← теперь редирект на главную
    } else {
        next();
    }
});

export default router;