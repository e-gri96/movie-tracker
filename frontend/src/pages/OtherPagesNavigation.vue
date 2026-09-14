<!-- components/OtherPagesNavigation.vue -->
<template>
    <!-- Отображается везде, кроме главной страницы -->
    <div v-if="isNotMainPage" class="global-navigation">
        
        <!-- МЕНЮ-ПУЗЫРИ НАВИГАЦИИ -->
        <Transition name="menu-bubbles">
            <div v-if="showMenu" class="menu-bubbles">
                <button 
                    v-for="item in menuItems" 
                    :key="item.path"
                    class="menu-bubble"
                    @click="handleMenuClick(item.path)"
                >
                    <span class="bubble-label">{{ item.label }}</span>
                </button>
            </div>
        </Transition>

        <!-- Кнопка питания (всегда в углу) -->
        <button 
            class="power-btn" 
            :class="{ 'is-unauthorized': !isAuthenticated }" 
            @click="handlePowerClick"
        >
            <svg class="power-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                <path d="M18.36 6.64a9 9 0 1 1-12.73 0" />
                <line x1="12" y1="2" x2="12" y2="12" />
            </svg>
            <span class="power-ring" />
        </button>

        <!-- Модальное окно (если пользователь разлогинился, но нажал на кнопку) -->
        <Transition name="modal">
            <div v-if="showModal" class="modal-overlay" @click.self="closeModal">
                <div class="modal">
                    <button class="modal-close" @click="closeModal">✕</button>
                    <h2 class="modal-title">{{ isLoginMode ? 'Авторизация' : 'Регистрация' }}</h2>
                    <form @submit.prevent="handleSubmit" class="modal-form">
                        <input v-model="form.login" type="text" placeholder="Логин" class="modal-input" required />
                        <input v-model="form.password" type="password" placeholder="Пароль" class="modal-input" required />
                        <button type="submit" class="modal-submit" :disabled="loading">
                            {{ loading ? 'Загрузка...' : (isLoginMode ? 'Войти' : 'Зарегистрироваться') }}
                        </button>
                        <p v-if="error" class="modal-error">{{ error }}</p>
                    </form>
                </div>
            </div>
        </Transition>
    </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, computed } from 'vue';
import { useRouter, useRoute } from 'vue-router';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const router = useRouter();
const route = useRoute();

// Кнопка активна только если роут НЕ корневой (не главная страница)
const isNotMainPage = computed(() => route.path !== '/');

const showModal = ref(false);
const showMenu = ref(false);
const loading = ref(false);
const error = ref('');
const isLoginMode = ref(true);
const isAuthenticated = ref(!!localStorage.getItem('token'));

const form = ref({ login: '', password: '' });

const menuItems = [
    { path: '/', label: 'Главная' },
    { path: '/ai-chat', label: 'AI-чат' },
    { path: 'logout', label: 'Выйти' },
];

const handlePowerClick = () => {
    isAuthenticated.value = !!localStorage.getItem('token');
    if (isAuthenticated.value) {
        showMenu.value = !showMenu.value;
    } else {
        showModal.value = true;
    }
};

const handleMenuClick = (path: string) => {
    showMenu.value = false;
    if (path === 'logout') {
        localStorage.removeItem('token');
        window.location.reload();
        return;
    }
    router.push(path);
};

const closeModal = () => {
    showModal.value = false;
    form.value.login = '';
    form.value.password = '';
    error.value = '';
};

const handleSubmit = async () => {
    loading.value = true;
    error.value = '';
    try {
        const response = await fetch(`${API_URL}/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(form.value),
        });
        const data = await response.json();
        if (!response.ok) throw new Error(data.error || 'Ошибка');

        localStorage.setItem('token', data.token);
        isAuthenticated.value = true;
        closeModal();
    } catch (err: any) {
        error.value = err.message || 'Ошибка';
    } finally {
        loading.value = false;
    }
};

const handleOutsideClick = (e: MouseEvent) => {
    if (showMenu.value) {
        const target = e.target as HTMLElement;
        if (!target.closest('.menu-bubbles') && !target.closest('.power-btn')) {
            showMenu.value = false;
        }
    }
};

onMounted(() => document.addEventListener('click', handleOutsideClick));
onUnmounted(() => document.removeEventListener('click', handleOutsideClick));
</script>

<style scoped>
   
.power-btn {
    position: fixed; /* Прижимаем намертво к экрану, а не к центру */
    bottom: 40px;    /* Фиксированный отступ снизу */
    left: 40px;      /* Фиксированный отступ слева */
    width: 64px;
    height: 64px;
    border-radius: 50%;
    background: rgba(6, 9, 10, 0.85);
    backdrop-filter: blur(12px);
    border: 1.5px solid rgba(0, 242, 254, 0.2);
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 9999;
    
    transform: scale(1); /* Убираем сложный translate, кнопка просто стоит на месте */
    
    /* Ускоряем переход до 0.3s (на внутренних страницах долгий пролет в 2.5s не нужен) */
    transition: transform 0.3s cubic-bezier(0.2, 0.8, 0.2, 1),
                border-color 0.3s cubic-bezier(0.25, 1, 0.5, 1),
                box-shadow 0.3s cubic-bezier(0.25, 1, 0.5, 1);
                
    animation: powerSuperSoftBreath 8s cubic-bezier(0.25, 1, 0.5, 1) infinite alternate;
}

.power-icon {
    width: 26px;
    height: 26px;
    /* ИСПРАВЛЕНО: Белое ядро вместо чисто бирюзового */
    color: rgba(240, 252, 253, 0.85); 
    /* Бирюзовое облако вокруг белого ядра */
    filter: drop-shadow(0 0 4px rgba(0, 242, 254, 0.5))
            drop-shadow(0 0 10px rgba(0, 242, 254, 0.2));
    transition: all 2.5s cubic-bezier(0.2, 0.8, 0.2, 1);
    position: relative;
    z-index: 2;
}

/* Эффект наведения на главной странице */
.power-btn:hover {
    transform: scale(1.05); /* Просто легкое увеличение на месте */
    border-color: rgba(240, 252, 253, 0.6); 
    box-shadow: 0 0 35px rgba(0, 242, 254, 0.3),
                inset 0 0 15px rgba(255, 255, 255, 0.08);
}

.power-btn:hover .power-icon {
    color: #ffffff;
    filter: drop-shadow(0 0 6px rgba(0, 242, 254, 0.8))
            drop-shadow(0 0 16px rgba(0, 242, 254, 0.4));
}

.power-btn:active {
    transform: scale(0.95); /* Легкое сжатие кнопки при клике */
}


/* Подсветка дыхания */
@keyframes powerSuperSoftBreath {
    0% {
        box-shadow: 0 0 20px rgba(0, 242, 254, 0.03), 0 0 40px rgba(0, 242, 254, 0.01);
        border-color: rgba(0, 242, 254, 0.15);
    }
    100% {
        box-shadow: 0 0 35px rgba(0, 242, 254, 0.1), 0 0 70px rgba(0, 242, 254, 0.04);
        border-color: rgba(0, 242, 254, 0.3);
    }
}

/* ============================================================
   КРАСНОЕ СОСТОЯНИЕ КНОПКИ (НЕАВТОРИЗОВАННЫЙ ПОЛЬЗОВАТЕЛЬ)
   ============================================================ */
/* Красное состояние */
.power-btn.is-unauthorized {
    border-color: rgba(255, 0, 85, 0.4);
    animation: powerRedBreath 8s cubic-bezier(0.25, 1, 0.5, 1) infinite alternate;
}

.power-btn.just-authorized {
    animation: authPulse 3.5s cubic-bezier(0.25, 1, 0.5, 1);
    border-color: rgba(0, 242, 254, 0.9);
    box-shadow: 0 0 50px rgba(0, 242, 254, 0.5),
                0 0 100px rgba(0, 242, 254, 0.2),
                inset 0 0 30px rgba(0, 242, 254, 0.3);
}

@keyframes authPulse {
    0% {
        /* Начало: кнопка ещё красная */
        box-shadow: 0 0 20px rgba(255, 0, 85, 0.3),
                    0 0 40px rgba(255, 0, 85, 0.1);
    }
    20% {
        /* Резкий всплеск неона */
        box-shadow: 0 0 70px rgba(0, 242, 254, 0.9),
                    0 0 150px rgba(0, 242, 254, 0.4),
                    inset 0 0 40px rgba(0, 242, 254, 0.5);
        border-color: rgba(0, 242, 254, 1);
    }
    60% {
        /* Плавное затухание */
        box-shadow: 0 0 35px rgba(0, 242, 254, 0.3),
                    0 0 70px rgba(0, 242, 254, 0.1);
        border-color: rgba(0, 242, 254, 0.5);
    }
    100% {
        /* Возврат к спокойному неону */
        box-shadow: 0 0 20px rgba(0, 242, 254, 0.03),
                    0 0 40px rgba(0, 242, 254, 0.01);
        border-color: rgba(0, 242, 254, 0.2);
    }
}

/* При наведении на красную кнопку */
.power-btn.is-unauthorized:hover {
    border-color: rgba(255, 0, 85, 0.8);
    box-shadow: 0 0 35px rgba(255, 0, 85, 0.3),
                inset 0 0 15px rgba(255, 255, 255, 0.08);
}

.power-btn.is-unauthorized:hover .power-icon {
    color: #ffffff;
    filter: drop-shadow(0 0 6px rgba(255, 0, 85, 0.8))
            drop-shadow(0 0 16px rgba(255, 0, 85, 0.4));
}

/* Иконка в красном состоянии */
.power-btn.is-unauthorized .power-icon {
    color: rgba(255, 255, 255, 0.85);
    filter: drop-shadow(0 0 4px rgba(255, 0, 85, 0.5))
            drop-shadow(0 0 10px rgba(255, 0, 85, 0.2));
}

/* Дыхание красной кнопки */
@keyframes powerRedBreath {
    0% {
        box-shadow: 0 0 20px rgba(255, 0, 85, 0.03), 0 0 40px rgba(255, 0, 85, 0.01);
        border-color: rgba(255, 0, 85, 0.2);
    }
    100% {
        box-shadow: 0 0 35px rgba(255, 0, 85, 0.1), 0 0 70px rgba(255, 0, 85, 0.04);
        border-color: rgba(255, 0, 85, 0.5);
    }
}

/* ============================================================
   ОСТАЛЬНЫЕ СТИЛИ (ЛАЗЕР, МОДАЛКА) БЕЗ ИЗМЕНЕНИЙ
   ============================================================ */

.modal-overlay {
    position: fixed; inset: 0; background: rgba(4, 6, 7, 0.85); backdrop-filter: blur(8px);
    z-index: 1000; display: flex; align-items: center; justify-content: center;
}
.modal {
    position: relative; background: linear-gradient(145deg, #0d1215, #060809);
    border: 1px solid rgba(0, 242, 254, 0.15); border-radius: 12px; padding: 40px 35px;
    max-width: 420px; width: 100%; animation: neonBreath 4s ease-in-out infinite alternate;
}
.modal-close { position: absolute; top: 12px; right: 16px; background: none; border: none; color: rgba(255, 255, 255, 0.3); font-size: 20px; cursor: pointer; }
.modal-close:hover { color: #fff; }
.modal-title { color: #00f2fe; font-size: 24px; font-weight: 600; text-align: center; margin-bottom: 24px; letter-spacing: 1px; }
.modal-form { display: flex; flex-direction: column; gap: 14px; }
.modal-input { padding: 12px 16px; background: rgba(255, 255, 255, 0.04); border: 1px solid rgba(255, 255, 255, 0.06); border-radius: 6px; color: #e0e8ed; font-size: 14px; outline: none; transition: all 0.3s ease; }
.modal-input:focus { border-color: #00f2fe; background: rgba(0, 242, 254, 0.02); box-shadow: 0 0 15px rgba(0, 242, 254, 0.15); }
.modal-input::placeholder { color: rgba(255, 255, 255, 0.2); }
.modal-submit { width: 100%; margin-top: 8px; padding: 14px; background: linear-gradient(135deg, rgba(0, 242, 254, 0.1), rgba(6, 9, 10, 0.8)); border: 1px solid rgba(0, 242, 254, 0.25); border-radius: 6px; color: #00f2fe; font-size: 14px; font-weight: 600; cursor: pointer; transition: all 0.3s ease; }
.modal-submit:hover:not(:disabled) { background: rgba(0, 242, 254, 0.15); box-shadow: 0 0 30px rgba(0, 242, 254, 0.1); }
.modal-submit:disabled { opacity: 0.5; cursor: not-allowed; border-color: rgba(255, 255, 255, 0.1); color: rgba(255, 255, 255, 0.3); background: transparent; }
.modal-error { color: #ff6b6b; font-size: 13px; text-align: center; margin-top: 8px; }
.toggle-link { color: rgba(0, 242, 254, 0.6); text-align: center; margin-top: 16px; font-size: 14px; cursor: pointer; transition: color 0.3s ease; display: block; }
.toggle-link:hover { color: #00f2fe; }

.modal-enter-active, .modal-leave-active { transition: opacity 0.4s ease, backdrop-filter 0.4s ease; }
.modal-enter-from, .modal-leave-to { opacity: 0; backdrop-filter: blur(0px); }
.modal-enter-active .modal, .modal-leave-active .modal { transition: transform 0.4s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.4s ease; }
.modal-enter-from .modal { opacity: 0; transform: translateY(30px) scale(0.95); }
.modal-leave-to .modal { opacity: 0; transform: translateY(-10px) scale(0.93); }

@keyframes neonBreath {
    0% { border-color: rgba(0, 242, 254, 0.12); box-shadow: 0 20px 60px rgba(0, 0, 0, 0.8), inset 0 0 15px rgba(0, 242, 254, 0.02), 0 0 30px rgba(0, 242, 254, 0.05); }
    100% { border-color: rgba(0, 242, 254, 0.4); box-shadow: 0 20px 60px rgba(0, 0, 0, 0.85), inset 0 0 25px rgba(0, 242, 254, 0.05), 0 0 45px rgba(0, 242, 254, 0.15), 0 0 80px rgba(0, 242, 254, 0.08); }
}

/* ============================================================
   МЕНЮ-ПУЗЫРИ НАВИГАЦИИ (ПРОЗРАЧНЫЕ НЕОНОВЫЕ СФЕРЫ)
   ============================================================ */
.menu-bubbles {
    position: fixed; /* Чтобы пузыри не улетали при скролле страницы чата */
    left: 40px;      /* Выравниваем ровно по вертикальной оси кнопки */
    bottom: 120px;   /* Размещаем ровно НАД фиксированной кнопкой */
    display: flex;
    flex-direction: column;
    gap: 14px;
    z-index: 998;
}

.menu-bubble {
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 12px 22px;
    
    /* Прозрачный фон с блюром */
    background: rgba(6, 9, 10, 0.35);
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    
    /* Круглая форма как у ИИ-сферы */
    border-radius: 30px;
    
    /* Неоновая рамка */
    border: 1.5px solid rgba(0, 242, 254, 0.25);
    
    cursor: pointer;
    transition: all 0.4s cubic-bezier(0.25, 0.8, 0.25, 1);
    
    /* Живое дыхание как у ИИ */
    animation: bubbleBreath 4s ease-in-out infinite alternate;
    
    /* Лёгкое свечение */
    box-shadow: 0 0 15px rgba(0, 242, 254, 0.08),
                inset 0 0 15px rgba(0, 242, 254, 0.03);
}

/* Разная задержка анимации для каждого пузыря */
.menu-bubble:nth-child(2) {
    animation-delay: -1.5s;
}
.menu-bubble:nth-child(3) {
    animation-delay: -3s;
}

.menu-bubble:hover {
    /* При наведении пузырь разгорается */
    border-color: rgba(0, 242, 254, 0.7);
    box-shadow: 0 0 30px rgba(0, 242, 254, 0.2),
                inset 0 0 20px rgba(0, 242, 254, 0.08);
    transform: translateX(8px) scale(1.03);
}

.bubble-label {
    font-size: 13px;
    font-weight: 500;
    letter-spacing: 1px;
    text-transform: uppercase;
    white-space: nowrap;
    
    /* Градиентный неоновый текст как у статуса ИИ */
    background: linear-gradient(
        90deg, 
        #00f2fe 0%, 
        #00f2fe 40%, 
        #ffffff 50%, 
        #00f2fe 60%, 
        #00f2fe 100%
    );
    background-size: 200% auto;
    background-clip: text;
    -webkit-background-clip: text;
    -webkit-text-fill-color: transparent;
    filter: drop-shadow(0 0 6px rgba(0, 242, 254, 0.5));
    animation: textShine 4s linear infinite;
}

/* Анимация дыхания пузырей */
@keyframes bubbleBreath {
    0% {
        border-color: rgba(0, 242, 254, 0.15);
        box-shadow: 0 0 15px rgba(0, 242, 254, 0.04),
                    inset 0 0 15px rgba(0, 242, 254, 0.02);
    }
    100% {
        border-color: rgba(0, 242, 254, 0.4);
        box-shadow: 0 0 25px rgba(0, 242, 254, 0.12),
                    inset 0 0 20px rgba(0, 242, 254, 0.05);
    }
}

/* Бегущий блик по тексту */
@keyframes textShine {
    0% {
        background-position: 200% center;
    }
    100% {
        background-position: -200% center;
    }
}

/* ============================================================
   АНИМАЦИЯ ПОЯВЛЕНИЯ ПУЗЫРЕЙ
   ============================================================ */
.menu-bubbles-enter-active {
    transition: all 0.5s cubic-bezier(0.2, 0.8, 0.2, 1);
}

.menu-bubbles-leave-active {
    transition: all 0.3s cubic-bezier(0.2, 0.8, 0.2, 1);
}

.menu-bubbles-enter-from,
.menu-bubbles-leave-to {
    opacity: 0;
    transform: translateY(15px);
}

/* Каскадное появление пузырей */
.menu-bubbles-enter-active .menu-bubble {
    animation: bubbleAppear 0.5s cubic-bezier(0.2, 0.8, 0.2, 1) both;
}

.menu-bubbles-enter-active .menu-bubble:nth-child(1) {
    animation-delay: 0s;
}
.menu-bubbles-enter-active .menu-bubble:nth-child(2) {
    animation-delay: 0.08s;
}
.menu-bubbles-enter-active .menu-bubble:nth-child(3) {
    animation-delay: 0.16s;
}

@keyframes bubbleAppear {
    0% {
        opacity: 0;
        transform: translateY(20px) scale(0.9);
    }
    100% {
        opacity: 1;
        transform: translateY(0) scale(1);
    }
}
</style>
