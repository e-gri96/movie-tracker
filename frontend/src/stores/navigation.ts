// composables/useNavigation.ts
import { ref, computed } from 'vue';
import { useRouter } from 'vue-router';

const showMenu = ref(false);
const isIntroComplete = ref(false);

export const useNavigation = () => {
    const router = useRouter();
    const isAuthenticated = computed(() => !!localStorage.getItem('token'));

    const menuItems = [
        { path: '/', label: 'Главная', icon: '🏠' },
        { path: '/library', label: 'Библиотека', icon: '📚' },
        { path: '/ai-chat', label: 'AI-чат', icon: '🤖' },
        { path: '/forum', label: 'Форум', icon: '💬' },
    ];

    const allItems = computed(() => {
        const items = [...menuItems];
        if (isAuthenticated.value) {
            items.push({ path: 'logout', label: 'Выйти', icon: '🚪' });
        }
        return items;
    });

    const toggleMenu = () => {
        showMenu.value = !showMenu.value;
    };

    const closeMenu = () => {
        showMenu.value = false;
    };

    const navigateTo = (path: string) => {
        closeMenu();
        if (path === 'logout') {
            localStorage.removeItem('token');
            router.push('/');
            return;
        }
        router.push(path);
    };

    const completeIntro = () => {
        isIntroComplete.value = true;
    };

    return {
        showMenu,
        isIntroComplete,
        menuItems,
        allItems,
        toggleMenu,
        closeMenu,
        navigateTo,
        completeIntro,
    };
};