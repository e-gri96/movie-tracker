<template>
    <div class="main-page" :class="{ 'is-intro': isIntro }">

        <!-- КИБЕР-СЕТКА НА ИНТРО-ЭКРАНЕ -->
        <div class="cyber-grid" :class="{ 'grid-exit': !isIntro }" />

        <!-- Текст-подсказка на интро-экране -->
        <Transition name="fade">
            <div v-if="isIntro" class="intro-title">
                Нажмите для запуска системы
            </div>
        </Transition>

        <!-- Единая кнопка питания -->
            <button 
                class="power-btn" 
                :class="{ 
                    'is-unauthorized': !isIntro && !isAuthenticated,
                    'just-authorized': justAuthorized
                }" 
                @click="handlePowerClick"
            >
                <svg class="power-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                    <path d="M18.36 6.64a9 9 0 1 1-12.73 0" />
                    <line x1="12" y1="2" x2="12" y2="12" />
                </svg>
                <span class="power-ring" />
            </button>

            <!-- МЕНЮ-ПУЗЫРИ НАВИГАЦИИ -->
            <Transition name="menu-bubbles">
                <div v-if="showMenu && !isIntro" class="menu-bubbles">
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


        <!-- Модальное окно (доступно только после входа на главную) -->
        <Transition name="modal">
            <div v-if="showModal && !isIntro" class="modal-overlay" @click.self="closeModal">
                <div class="modal">
                    <button class="modal-close" @click="closeModal">✕</button>
                    <h2 class="modal-title">{{ isLoginMode ? 'Авторизация' : 'Регистрация' }}</h2>
                    <form @submit.prevent="handleSubmit" class="modal-form">
                        <input v-model="form.login" type="text" placeholder="Логин" class="modal-input" required />
                        <input v-model="form.password" type="password" placeholder="Пароль" class="modal-input" required />
                        
                        <template v-if="!isLoginMode">
                            <input v-model="form.secret_question" type="text" placeholder="Секретный вопрос" class="modal-input" required />
                            <input v-model="form.secret_answer" type="text" placeholder="Ответ на секретный вопрос" class="modal-input" required />
                        </template>

                        <button type="submit" class="modal-submit" :disabled="loading">
                            {{ loading ? 'Загрузка...' : (isLoginMode ? 'Войти' : 'Зарегистрироваться') }}
                        </button>
                        <p v-if="error" class="modal-error">{{ error }}</p>
                    </form>
                    <p class="toggle-link" @click="toggleMode">
                        {{ isLoginMode ? 'Нет аккаунта? Зарегистрироваться' : 'Уже есть аккаунт? Войти' }}
                    </p>
                </div>
            </div>
        </Transition>
    </div>
</template>


<script setup lang="ts">
import { ref, onMounted, onUnmounted, nextTick } from 'vue';
import { useRouter } from 'vue-router';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

const isIntro = ref(!localStorage.getItem('token'));
const showModal = ref(false);
const showMenu = ref(false);
const loading = ref(false);
const error = ref('');
const isLoginMode = ref(true);
const isAuthenticated = ref(false);
const justAuthorized = ref(false);

const form = ref({
    login: '',
    password: '',
    secret_question: '',
    secret_answer: '',
});

const router = useRouter();

// Пункты меню-пузырей
const menuItems = [
    { path: '/', label: 'Главная', icon: '🏠' },
    { path: '/ai-chat', label: 'AI-чат', icon: '🤖' },
    { path: 'logout', label: 'Выйти', icon: '🚪' },
];

// Функция проверки токена
const checkAuth = () => {
    isAuthenticated.value = !!localStorage.getItem('token');
};

// Клик по кнопке питания
const handlePowerClick = () => {
    if (isIntro.value) {
        // Если мы на интро-экране — переходим на главную
        isIntro.value = false;
    } else if (isAuthenticated.value) {
        // Если авторизован — показываем меню-пузыри
        showMenu.value = !showMenu.value;
    } else {
        // Если не авторизован — показываем модалку
        openModal();
    }
};

// Обработчик клика по пункту меню
const handleMenuClick = (path: string) => {
    showMenu.value = false;
    
    if (path === 'logout') {
        localStorage.removeItem('token');
        checkAuth();
        window.location.reload();
        return;
    }
    
    if (path === '/') {
        return;
    }
    
    router.push(path);
};

const openModal = () => {
    showModal.value = true;
    error.value = '';
};

const closeModal = () => {
    showModal.value = false;
    form.value.login = '';
    form.value.password = '';
    form.value.secret_question = '';
    form.value.secret_answer = '';
    error.value = '';
};

const toggleMode = () => {
    isLoginMode.value = !isLoginMode.value;
    error.value = '';
};

const handleSubmit = async () => {
    loading.value = true;
    error.value = '';

    const endpoint = isLoginMode.value ? '/auth/login' : '/auth/register';
    const body = isLoginMode.value
        ? { login: form.value.login, password: form.value.password }
        : form.value;

    try {
        const response = await fetch(`${API_URL}${endpoint}`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(body),
        });

        const data = await response.json();

        if (!response.ok) {
            throw new Error(data.error || 'Ошибка');
        }

        localStorage.setItem('token', data.token);
        checkAuth(); // ← Обновляем isAuthenticated
        justAuthorized.value = true;
        form.value.login = '';
        form.value.password = '';
        form.value.secret_question = '';
        form.value.secret_answer = '';

        closeModal();

        setTimeout(() => {
            justAuthorized.value = false;
        }, 3500);

        await nextTick();
        form.value.login = '';
        form.value.password = '';
        form.value.secret_question = '';
        form.value.secret_answer = '';
    } catch (err: any) {
        error.value = err.message || 'Что-то пошло не так';
    } finally {
        loading.value = false;
    }
};

// Закрытие меню при клике вне его
const handleOutsideClick = (e: MouseEvent) => {
    if (showMenu.value) {
        const target = e.target as HTMLElement;
        if (!target.closest('.menu-bubbles') && !target.closest('.power-btn')) {
            showMenu.value = false;
        }
    }
};

onMounted(() => {
    // Проверяем токен при загрузке
    checkAuth();

    // Очищаем форму при загрузке (на случай автозаполнения браузера)
    form.value.login = '';
    form.value.password = '';
    form.value.secret_question = '';
    form.value.secret_answer = '';
    
    // Если токен есть — сразу показываем главный экран
    if (isAuthenticated.value) {
        isIntro.value = false;
    }
    
    // Слушатель кликов для закрытия меню
    document.addEventListener('click', handleOutsideClick);
});

onUnmounted(() => {
    document.removeEventListener('click', handleOutsideClick);
});
</script>

<style scoped>
.main-page {
    width: 100%;
    height: 100vh;
    background: #0d0d0d;
    position: relative;
    overflow: hidden;
    font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}

/* ============================================================
   ПРИЗЫВ К ДЕЙСТВИЮ НА ИНТРО-ЭКРАНЕ
   ============================================================ */
.intro-title {
    position: absolute;
    top: calc(50% - 120px); 
    left: 50%;
    transform: translateX(-50%);
    color: rgba(0, 242, 254, 0.4);
    font-size: 16px;
    letter-spacing: 3px;
    text-transform: uppercase;
    text-align: center;
    pointer-events: none;
    animation: textPulse 4s ease-in-out infinite alternate;
    transition: transform 2.5s cubic-bezier(0.2, 0.8, 0.2, 1),
                opacity 2.5s cubic-bezier(0.2, 0.8, 0.2, 1);
}

@keyframes textPulse {
    0% { opacity: 0.2; text-shadow: 0 0 10px rgba(0, 242, 254, 0); }
    100% { opacity: 0.6; text-shadow: 0 0 15px rgba(0, 242, 254, 0.4); }
}

.fade-leave-active {
    /* Запускаем анимацию на 2.7 секунды с линейным замедлением */
    animation: textFadeOut 1.4s cubic-bezier(0.2, 0.8, 0.2, 1) forwards;
}

@keyframes textFadeOut {
    0% {
        opacity: 0.6;
        transform: translate(-50%, 0);
    }
    /* Первую половину пути (пока летит кнопка) текст остается хорошо видимым */
    50% {
        opacity: 0.15;
    }
    /* Затухание происходит глубоко в конце, плавно сходя на нет */
    100% {
        opacity: 0;
        transform: translate(-50%, -15px);
    }
}

/* ============================================================
   КНОПКА ПИТАНИЯ (Базовое положение: Главная страница, в углу)
   ============================================================ */
.power-btn {
    position: absolute;
    top: 50%;
    left: 50%;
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
    
    transform: translate(calc(-50vw + 57px), calc(50vh - 102px)) scale(1);
    
    /* ЗАМЕДЛЯЕМ ПЕРЕХОД ЦВЕТА ДО 2 СЕКУНД */
    transition: transform 2.5s cubic-bezier(0.2, 0.8, 0.2, 1),
                border-color 2s cubic-bezier(0.25, 1, 0.5, 1),
                box-shadow 2s cubic-bezier(0.25, 1, 0.5, 1);
                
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

/* ============================================================
   СОСТОЯНИЕ КНОПКИ НА ИНТРО-ЭКРАНЕ (По центру и большая)
   ============================================================ */
.is-intro .power-btn {
    /* Центрируем ее (-50%, -50%) и одновременно увеличиваем в 2.18 раза (64px * 2.1875 = 140px) */
    transform: translate(-50%, -50%) scale(2.1875);
    border-color: rgba(0, 242, 254, 0.3);
}

.is-intro .power-icon {
    /* Пропорционально делаем иконку четче на интро-экране */
    color: rgba(0, 242, 254, 0.6);
    filter: drop-shadow(0 0 12px rgba(0, 242, 254, 0.4));
}

/* ============================================================
   ИНТЕРАКТИВНОСТЬ (ХОВЕРЫ)
   ============================================================ */
/* Эффект наведения на интро-экране (слегка увеличиваем от текущего состояния) */
.is-intro .power-btn:hover {
    transform: translate(-50%, -50%) scale(2.25);
}

/* Эффект наведения на главной странице */
.power-btn:hover {
    transform: translate(calc(-50vw + 57px), calc(50vh - 102px)) scale(1.05);
    /* Рамка становится яркой холодно-белой при наведении */
    border-color: rgba(240, 252, 253, 0.6); 
    /* Бирюзовое внешнее облако + белый внутренний отблеск */
    box-shadow: 0 0 35px rgba(0, 242, 254, 0.3),
                inset 0 0 15px rgba(255, 255, 255, 0.08);
}

.power-btn:hover .power-icon {
    color: #ffffff;
    filter: drop-shadow(0 0 6px rgba(0, 242, 254, 0.8))
            drop-shadow(0 0 16px rgba(0, 242, 254, 0.4));
}

/* Клики */
.is-intro .power-btn:active {
    transform: translate(-50%, -50%) scale(2.1);
}
.power-btn:active {
    transform: translate(calc(-50vw + 57px), calc(50vh - 102px)) scale(0.95);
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
.screen-border {
    position: fixed;
    top: 0; left: 0; width: 100vw; height: 100vh;
    z-index: 50; pointer-events: none; border: 1px solid rgba(0, 242, 254, 0.03);
}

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
   РЕГИСТРИРУЕМ КИНЕТИЧЕСКУЮ ПЕРЕМЕННУЮ ДЛЯ РАДИУСА ВОЛНЫ
   ============================================================ */
@property --wave-radius {
    syntax: '<percentage>';
    inherits: false;
    initial-value: 0%;
}

/* ============================================================
   МОНОЛИТНАЯ КИБЕР-СЕТКА ПОД УПРАВЛЕНИЕМ РАДИАЛЬНОЙ МАСКИ
   ============================================================ */
.cyber-grid {
    position: absolute;
    inset: 0;
    z-index: 1;
    pointer-events: none;
    
    background-image: 
        linear-gradient(to right, rgba(0, 242, 254, 0.07) 1px, transparent 1px),
        linear-gradient(to bottom, rgba(0, 242, 254, 0.07) 1px, transparent 1px);
    background-size: 50px 50px;
    background-position: center center;
    
    mask-image: radial-gradient(circle at center, transparent var(--wave-radius), black calc(var(--wave-radius) + 20%), black 40%, transparent 85%);
    -webkit-mask-image: radial-gradient(circle at center, transparent var(--wave-radius), black calc(var(--wave-radius) + 20%), black 40%, transparent 85%);
    
    animation: gridAnimateUp 14s linear infinite;
    will-change: mask-image, opacity;
    
    /* ВАЖНО: Синхронизируем с кнопкой */
    transition: --wave-radius 4.5s cubic-bezier(0.25, 1, 0.5, 1),
                opacity 4.5s cubic-bezier(0.25, 1, 0.5, 1),
                box-shadow 4.5s cubic-bezier(0.25, 1, 0.5, 1),
                filter 4.5s cubic-bezier(0.25, 1, 0.5, 1);
}

.cyber-grid.grid-exit {
    --wave-radius: 100%;
    opacity: 0;
    box-shadow: inset 0 0 100px rgba(0, 242, 254, 0.85),
                inset 0 0 40px rgba(0, 242, 254, 0.5);
    filter: drop-shadow(0 0 10px rgba(0, 242, 254, 0.9));
    
    animation: gridAnimateUp 14s linear infinite,
               edgeBurnSlow 4.5s cubic-bezier(0.25, 1, 0.4, 1) forwards;
}

/* Бесконечный фоновый подъем в покое */
@keyframes gridAnimateUp {
    0% { background-position-y: 0px; }
    100% { background-position-y: -50px; }
}

/* ============================================================
   ЗАМЕДЛЕННЫЙ НАКАЛ КРАЕВ (4.5 СЕКУНДЫ)
   ============================================================ */
.grid-wave-leave-active {
    /* Переменная радиуса прозрачности расширяется в течение 4.5 секунд */
    transition: --wave-radius 4.5s cubic-bezier(0.25, 1, 0.5, 1);
    
    /* Растягиваем анимацию неонового пожара до 4.5 секунд */
    animation: edgeBurnSlow 4.5s cubic-bezier(0.25, 1, 0.4, 1) forwards;
}

/* Конечная точка для радиуса волны */
.grid-wave-leave-to {
    --wave-radius: 100%;
}

/* ============================================================
   АНАЛИЗ И СГОРАНИЕ КОНТУРА В СВЕРХМЕДЛЕННОМ ТЕМПЕ
   ============================================================ */
@keyframes edgeBurnSlow {
    0% {
        opacity: 1;
        box-shadow: inset 0 0 0px rgba(0, 242, 254, 0);
    }
    40% {
        opacity: 1;
        box-shadow: inset 0 0 100px rgba(0, 242, 254, 0.85),
                    inset 0 0 40px rgba(0, 242, 254, 0.5);
        filter: drop-shadow(0 0 10px rgba(0, 242, 254, 0.9));
    }
    70% {
        opacity: 0.7;
        box-shadow: inset 0 0 60px rgba(0, 242, 254, 0.4),
                    inset 0 0 25px rgba(0, 242, 254, 0.2);
        filter: drop-shadow(0 0 5px rgba(0, 242, 254, 0.4));
    }
    100% {
        opacity: 0;
        box-shadow: inset 0 0 0px rgba(0, 242, 254, 0);
        filter: drop-shadow(0 0 0px rgba(0, 242, 254, 0));
    }
}

/* ============================================================
   МЕНЮ-ПУЗЫРИ НАВИГАЦИИ (ПРОЗРАЧНЫЕ НЕОНОВЫЕ СФЕРЫ)
   ============================================================ */
.menu-bubbles {
    position: absolute;
    left: 57px;
    bottom: 145px; /* Подняли выше над кнопкой */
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
