<!-- components/OtherPagesNavigation.vue -->
<template>
    <div class="global-navigation" :class="{ 'is-intro': isIntro }">
        <!-- Текст-подсказка на интро-экране -->
        <Transition name="fade">
            <div v-if="isIntro" class="intro-title">
                Нажмите для запуска системы
            </div>
        </Transition>

        <!-- ПЛАВНАЯ ГОЛОГРАФИЧЕСКАЯ ВОЛНА ЗАПУСКА СИСТЕМЫ -->
        <div v-if="isLaunching" class="launch-shockwave">
            <span class="shock-ring ring-cyan" />
            <span class="shock-ring ring-violet" />
            <span class="shock-ring ring-white" />
            <span class="shock-flash" />
        </div>

        <!-- МЕНЮ-ПУЗЫРИ НАВИГАЦИИ -->
        <Transition name="menu-bubbles">
            <div v-if="showMenu && !isIntro" class="menu-bubbles">
                <button 
                    v-for="item in menuItems" 
                    :key="item.path"
                    class="menu-bubble"
                    :class="{ 'is-active': isRouteActive(item.path) }"
                    @click="handleMenuClick(item.path)"
                >
                    <span class="bubble-label">{{ item.label }}</span>
                    <span v-if="isRouteActive(item.path)" class="bubble-active-dot" />
                </button>
            </div>
        </Transition>

        <!-- ЕДИНАЯ КНОПКА ПИТАНИЯ -->
        <button 
            class="power-btn" 
            :class="{ 
                'is-unauthorized': !isIntro && !isAuthEnabled,
                'just-authorized': justAuthorized
            }" 
            @click="handlePowerClick"
        >
            <span class="power-aura" />
            <svg class="power-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
                <path d="M18.36 6.64a9 9 0 1 1-12.73 0" />
                <line x1="12" y1="2" x2="12" y2="12" />
            </svg>
            <span class="power-ring" />
        </button>

        <!-- ПОЛНОЕ МОДАЛЬНОЕ ОКНО (АВТОРИЗАЦИЯ + РЕГИСТРАЦИЯ) -->
        <Transition name="modal">
            <div v-if="showModal && !isIntro" class="modal-overlay" @click.self="closeModal">
                <div class="modal">
                <button class="modal-close" @click="closeModal">✕</button>
                <p class="modal-eyebrow">Кино-терминал</p>
                <h2 class="modal-title">
                    {{
                        modalMode === 'login'
                            ? 'Авторизация'
                            : modalMode === 'register'
                            ? 'Регистрация'
                            : 'Восстановление пароля'
                    }}
                </h2>

                <form @submit.prevent="handleSubmit" class="modal-form">
                    <input
                        v-model="form.login"
                        type="text"
                        placeholder="Логин"
                        class="modal-input"
                        :disabled="modalMode === 'reset' && !!fetchedQuestion"
                        required
                    />

                    <!-- РЕЖИМ ВХОДА И РЕГИСТРАЦИИ -->
                    <template v-if="modalMode !== 'reset'">
                        <input
                            v-model="form.password"
                            type="password"
                            placeholder="Пароль"
                            class="modal-input"
                            required
                        />

                        <template v-if="modalMode === 'register'">
                            <div class="select-wrapper">
                                <select v-model="form.secret_question" class="modal-input modal-select" required>
                                    <option value="" disabled>Выберите секретный вопрос</option>
                                    <option v-for="q in secretQuestions" :key="q" :value="q">
                                        {{ q }}
                                    </option>
                                </select>
                            </div>
                            <input
                                v-model="form.secret_answer"
                                type="text"
                                placeholder="Ответ на секретный вопрос"
                                class="modal-input"
                                required
                            />
                        </template>
                    </template>

                    <!-- РЕЖИМ ВОССТАНОВЛЕНИЯ ПАРОЛЯ (ШАГ 2: ВОПРОС ПОЛУЧЕН) -->
                    <template v-else-if="fetchedQuestion">
                        <div class="secret-question-box">
                            <span class="secret-question-label">Секретный вопрос:</span>
                            <p class="secret-question-text">{{ fetchedQuestion }}</p>
                        </div>
                        <input
                            v-model="form.secret_answer"
                            type="text"
                            placeholder="Ваш ответ"
                            class="modal-input"
                            required
                        />
                        <input
                            v-model="form.password"
                            type="password"
                            placeholder="Новый пароль"
                            class="modal-input"
                            required
                        />
                    </template>

                    <button type="submit" class="modal-submit" :disabled="loading">
                        {{
                            loading
                                ? 'Загрузка...'
                                : modalMode === 'login'
                                ? 'Войти'
                                : modalMode === 'register'
                                    ? 'Зарегистрироваться'
                                    : fetchedQuestion
                                    ? 'Сбросить пароль и войти'
                                    : 'Найти аккаунт'
                        }}
                    </button>

                    <p v-if="error" class="modal-error">{{ error }}</p>
                </form>

                    <!-- Ссылки переключения режимов -->
                    <div class="modal-links">
                        <p v-if="modalMode === 'login'" class="toggle-link" @click="switchMode('reset')">
                            Забыли пароль?
                        </p>

                        <p v-if="modalMode === 'login'" class="toggle-link" @click="switchMode('register')">
                            Нет аккаунта? Зарегистрироваться
                        </p>

                        <p v-else class="toggle-link" @click="switchMode('login')">
                            {{ modalMode === 'reset' ? 'Вспомнили пароль? Войти' : 'Уже есть аккаунт? Войти' }}
                        </p>
                    </div>
                </div>

            </div>
        </Transition>
    </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted, watch, nextTick } from 'vue';
import { useRouter, useRoute } from 'vue-router';
import { useAuth } from '@/composables/useAuth';
import { authApi } from '@/api/authApi';
import { useIntroState } from '@/composables/useIntroState';

const { login, register, resetPassword, logout, isAuthenticated: isAuthEnabled } = useAuth();

const router = useRouter();
const route = useRoute();

// Интро показываем только на главной странице (/) и только если пользователь не авторизован
const {
    isIntroActive: isIntro,
    finishIntro,
    isAuthModalRequested,
    clearAuthModalRequest,
    consumePendingRedirect,
} = useIntroState();
const isLaunching = ref(false);
const showModal = ref(false);
const showMenu = ref(false);
const loading = ref(false);
const error = ref('');
const justAuthorized = ref(false);


watch(isAuthModalRequested, (requested) => {
    if (requested) {
        openModal();
        clearAuthModalRequest();
    }
});

const form = ref({
    login: '',
    password: '',
    secret_question: '',
    secret_answer: '',
});

const modalMode = ref<'login' | 'register' | 'reset'>('login');
const fetchedQuestion = ref('');

const secretQuestions = [
    'Любимый фильм детства?',
    'Имя первого домашнего питомца?',
    'Ваша девичья фамилия?',
    'Город, в котором вы родились?',
    'Любимый режиссёр?',
    'Марка вашей первой машины?',
    'Фамилия актера, который бесит?'
];

const resetFormFields = () => {
    form.value.login = '';
    form.value.password = '';
    form.value.secret_question = '';
    form.value.secret_answer = '';
    fetchedQuestion.value = '';
    error.value = '';
};

const closeModal = () => {
    showModal.value = false;
    modalMode.value = 'login';
    resetFormFields();
    consumePendingRedirect();
};

const switchMode = (mode: 'login' | 'register' | 'reset') => {
    modalMode.value = mode;
    fetchedQuestion.value = '';
    form.value.password = '';
    form.value.secret_question = '';
    form.value.secret_answer = '';
    error.value = '';
};

const handleSubmit = async () => {
    loading.value = true;
    error.value = '';

    try {
        // Шаг 1 восстановления пароля: получаем секретный вопрос по логину
        if (modalMode.value === 'reset' && !fetchedQuestion.value) {
            const res = await authApi.getSecretQuestion({ login: form.value.login.trim() });
            fetchedQuestion.value = res.secret_question;
            return;
        }

        if (modalMode.value === 'login') {
            await login({
                login: form.value.login,
                password: form.value.password,
            });
        } else if (modalMode.value === 'register') {
            await register({
                login: form.value.login,
                password: form.value.password,
                secret_question: form.value.secret_question,
                secret_answer: form.value.secret_answer,
            });
        } else if (modalMode.value === 'reset' && fetchedQuestion.value) {
            await resetPassword({
                login: form.value.login,
                password: form.value.password,
                secret_answer: form.value.secret_answer,
            });
        }

        justAuthorized.value = true;
        const redirectTarget = consumePendingRedirect();
        showModal.value = false;
        modalMode.value = 'login';
        resetFormFields();

        if (redirectTarget) {
            await router.push({
                path: redirectTarget.path,
                query: redirectTarget.prompt ? { prompt: redirectTarget.prompt } : undefined,
            });
        }

        setTimeout(() => {
            justAuthorized.value = false;
        }, 3500);
    } catch (err: any) {
        error.value = err?.message || 'Что-то пошло не так';
    } finally {
        loading.value = false;
    }

};

const menuItems = [
    { path: '/', label: 'Главная' },
    { path: '/ai-chat', label: 'AI-чат' },
    { path: '/profile', label: 'Профиль' },
    { path: 'logout', label: 'Выйти' },
];

const isRouteActive = (path: string) => path !== 'logout' && route.path === path;

// Если пользователь ушёл с главной на внутреннюю страницу, интро точно выключаем
watch(
    () => route.path,
    (newPath) => {
        showMenu.value = false;
        if (newPath !== '/') {
            isIntro.value = false;
        }
    },
);

// Если пользователь авторизовался (из любого места), интро сразу выключаем
watch(isAuthEnabled, (authed) => {
    if (authed) {
        isIntro.value = false;
    }
});

const handlePowerClick = () => {
    if (isIntro.value) {
        isLaunching.value = true;
        finishIntro();

        setTimeout(() => {
            isLaunching.value = false;
        }, 3500);
        return;
    }

    if (isAuthEnabled.value) {
        showMenu.value = !showMenu.value;
    } else {
        openModal();
    }
};

const handleMenuClick = async (path: string) => {
    showMenu.value = false;
    
    if (path === 'logout') {
        logout();
        if (route.path !== '/') {
            await router.push('/');
        }
        isIntro.value = true;
        return;
    }
    
    if (route.path === path) {
        return;
    }
    
    router.push(path);
};


const openModal = () => {
    showModal.value = true;
    error.value = '';
};

const handleOutsideClick = (e: MouseEvent) => {
    if (showMenu.value) {
        const target = e.target as HTMLElement;
        if (!target.closest('.menu-bubbles') && !target.closest('.power-btn')) {
            showMenu.value = false;
        }
    }
};

const handleKeydown = (e: KeyboardEvent) => {
    if (e.key === 'Escape' && showModal.value) {
        closeModal();
    }
};

onMounted(() => {
    form.value.login = '';
    form.value.password = '';
    form.value.secret_question = '';
    form.value.secret_answer = '';
    document.addEventListener('click', handleOutsideClick);
    window.addEventListener('keydown', handleKeydown);
});

onUnmounted(() => {
    document.removeEventListener('click', handleOutsideClick);
    window.removeEventListener('keydown', handleKeydown);
});
</script>

<style scoped>
/* ============================================================
   ПРИЗЫВ К ДЕЙСТВИЮ НА ИНТРО-ЭКРАНЕ
   ============================================================ */
.intro-title {
    position: fixed;
    top: calc(50% - 135px); 
    left: 50%;
    transform: translateX(-50%);
    font-size: 15px;
    font-weight: 600;
    letter-spacing: 3.5px;
    text-transform: uppercase;
    text-align: center;
    pointer-events: none;
    z-index: 1095;
    background: linear-gradient(90deg, #8beeff 0%, #e4d4ff 50%, #a584ff 100%);
    -webkit-background-clip: text;
    background-clip: text;
    -webkit-text-fill-color: transparent;
    animation: textPulse 4s ease-in-out infinite alternate;
}

@keyframes textPulse {
    0% {
        opacity: 0.45;
        filter: drop-shadow(0 0 8px rgba(110, 195, 255, 0.25));
    }
    100% {
        opacity: 0.92;
        filter: drop-shadow(0 0 16px rgba(155, 110, 255, 0.55));
    }
}

.fade-leave-active {
    animation: textFadeOut 1.4s cubic-bezier(0.2, 0.8, 0.2, 1) forwards;
}

@keyframes textFadeOut {
    0% {
        opacity: 0.85;
        transform: translate(-50%, 0);
    }
    50% {
        opacity: 0.2;
    }
    100% {
        opacity: 0;
        transform: translate(-50%, -15px);
    }
}

/* ============================================================
   ПЛАВНАЯ ГОЛОГРАФИЧЕСКАЯ ВОЛНА ЗАПУСКА СИСТЕМЫ
   ============================================================ */
.launch-shockwave {
    position: fixed;
    top: 50%;
    left: 50%;
    width: 140px;
    height: 140px;
    transform: translate(-50%, -50%);
    pointer-events: none;
    z-index: 1090;
    display: flex;
    align-items: center;
    justify-content: center;
}

.shock-flash {
    position: absolute;
    inset: -45px;
    border-radius: 50%;
    background: radial-gradient(
        circle,
        rgba(220, 245, 255, 0.35) 0%,
        rgba(0, 242, 254, 0.24) 38%,
        rgba(165, 105, 255, 0.16) 65%,
        transparent 82%
    );

    filter: blur(26px);
animation: shockFlashBurst 2.6s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}
.shock-ring {
position: absolute;
inset: 0;
border-radius: 50%;
opacity: 0;
will-change: transform, opacity;
}
.ring-white {
border: 1.5px solid rgba(235, 248, 255, 0.55);
box-shadow: 0 0 28px rgba(210, 240, 255, 0.4);
filter: blur(1.5px);
animation: shockRingExpand 2.4s cubic-bezier(0.22, 1, 0.36, 1) forwards;
}
.ring-cyan {
border: 1.5px solid rgba(0, 242, 254, 0.5);
box-shadow: 0 0 38px rgba(0, 242, 254, 0.35), inset 0 0 24px rgba(0, 242, 254, 0.2);
filter: blur(2px);
animation: shockRingExpand 2.8s cubic-bezier(0.22, 1, 0.36, 1) 0.15s forwards;
}
.ring-violet {
border: 1.5px solid rgba(170, 110, 255, 0.48);
box-shadow: 0 0 42px rgba(170, 110, 255, 0.32), inset 0 0 26px rgba(170, 110, 255, 0.18);
filter: blur(2.5px);
animation: shockRingExpand 3.2s cubic-bezier(0.22, 1, 0.36, 1) 0.3s forwards;
}
@keyframes shockFlashBurst {
0% { transform: scale(0.85); opacity: 0; }
22% { transform: scale(1.6); opacity: 0.75; }
100% { transform: scale(4.2); opacity: 0; }
}
@keyframes shockRingExpand {
0% { transform: scale(0.95); opacity: 0; }
18% { opacity: 0.65; }
65% { opacity: 0.25; }
100% { transform: scale(11); opacity: 0; }
}
/* ============================================================
ЕДИНАЯ КНОПКА ПИТАНИЯ (ЦЕНТР НА ИНТРО -> ЛЕВЫЙ НИЖНИЙ УГОЛ)
============================================================ */
.power-btn {
position: fixed;
top: 50%;
left: 50%;
width: 64px;
height: 64px;
border-radius: 50%;
background: linear-gradient(135deg, rgba(12, 18, 34, 0.85), rgba(20, 14, 38, 0.88));
backdrop-filter: blur(14px);
-webkit-backdrop-filter: blur(14px);
border: 1.5px solid rgba(135, 175, 255, 0.28);
cursor: pointer;
display: flex;
align-items: center;
justify-content: center;
z-index: 1100;
/* Базовое положение: левый нижний угол (отступ 40px от низа и 40px от левого края) */
transform: translate(calc(-50vw + 40px), calc(50vh - 104px)) scale(1);
transition: transform 2.5s cubic-bezier(0.2, 0.8, 0.2, 1),
border-color 1.2s cubic-bezier(0.25, 1, 0.5, 1),
box-shadow 1.2s cubic-bezier(0.25, 1, 0.5, 1),
background 0.4s ease;
animation: powerSuperSoftBreath 8s cubic-bezier(0.25, 1, 0.5, 1) infinite alternate;
}
.power-ring {
position: absolute;
inset: -6px;
border-radius: 50%;
border: 1px solid rgba(145, 165, 255, 0.16);
pointer-events: none;
transition: all 0.8s ease;
}
.power-aura {
position: absolute;
inset: -24px;
border-radius: 50%;
background: radial-gradient(
circle at center,
rgba(0, 242, 254, 0.18) 0%,
rgba(155, 95, 255, 0.14) 48%,
transparent 75%
);
filter: blur(12px);
opacity: 0;
pointer-events: none;
transition: opacity 1.8s ease;
}
.power-icon {
width: 26px;
height: 26px;
color: rgba(235, 246, 255, 0.9);
filter: drop-shadow(0 0 5px rgba(110, 210, 255, 0.6))
drop-shadow(0 0 12px rgba(160, 105, 255, 0.35));
transition: all 1.2s cubic-bezier(0.2, 0.8, 0.2, 1);
position: relative;
z-index: 2;
}
/* СОСТОЯНИЕ НА ИНТРО-ЭКРАНЕ (По центру и большая) */
.is-intro .power-btn {
transform: translate(-50%, -50%) scale(2.1875);
border-color: rgba(160, 185, 255, 0.45);
box-shadow:
0 0 40px rgba(0, 242, 254, 0.18),
0 0 80px rgba(150, 95, 255, 0.2),
inset 0 0 22px rgba(140, 175, 255, 0.14);
}
.is-intro .power-aura {
opacity: 1;
}
.is-intro .power-ring {
inset: -9px;
border-color: rgba(165, 130, 255, 0.3);
}
.is-intro .power-icon {
color: #eef8ff;
filter: drop-shadow(0 0 8px rgba(0, 242, 254, 0.7))
drop-shadow(0 0 16px rgba(165, 105, 255, 0.55));
}
/* Ховеры */
.is-intro .power-btn:hover {
transform: translate(-50%, -50%) scale(2.26);
border-color: rgba(205, 225, 255, 0.75);
}
.power-btn:hover {
transform: translate(calc(-50vw + 40px), calc(50vh - 104px)) scale(1.05);
border-color: rgba(175, 155, 255, 0.68);
box-shadow: 0 0 32px rgba(125, 145, 255, 0.35),
inset 0 0 16px rgba(0, 242, 254, 0.14);
background: linear-gradient(135deg, rgba(16, 26, 48, 0.92), rgba(28, 18, 52, 0.92));
}
.power-btn:hover .power-ring {
inset: -8px;
border-color: rgba(175, 155, 255, 0.35);
}
.power-btn:hover .power-icon {
color: #ffffff;
filter: drop-shadow(0 0 7px rgba(0, 242, 254, 0.85))
drop-shadow(0 0 16px rgba(165, 105, 255, 0.65));
}
.is-intro .power-btn:active {
transform: translate(-50%, -50%) scale(2.1);
}
.power-btn:active {
transform: translate(calc(-50vw + 40px), calc(50vh - 104px)) scale(0.95);
}
@keyframes powerSuperSoftBreath {
0% {
box-shadow: 0 6px 22px rgba(4, 6, 18, 0.5), 0 0 18px rgba(0, 242, 254, 0.08);
border-color: rgba(120, 180, 255, 0.22);
}
100% {
box-shadow: 0 8px 28px rgba(4, 6, 18, 0.6), 0 0 28px rgba(155, 100, 255, 0.2);
border-color: rgba(170, 135, 255, 0.45);
}
}
/* ============================================================
НЕАВТОРИЗОВАННОЕ СОСТОЯНИЕ И ВСПЛЕСК ПРИ ВХОДЕ
============================================================ */
.power-btn.is-unauthorized {
border-color: rgba(244, 63, 145, 0.45);
animation: powerRedBreath 8s cubic-bezier(0.25, 1, 0.5, 1) infinite alternate;
}
.power-btn.just-authorized {
animation: authPulse 3.5s cubic-bezier(0.25, 1, 0.5, 1);
border-color: rgba(160, 215, 255, 0.9);
}
@keyframes authPulse {
0% {
box-shadow: 0 0 22px rgba(244, 63, 145, 0.35),
0 0 45px rgba(244, 63, 145, 0.15);
}
20% {
box-shadow: 0 0 65px rgba(0, 242, 254, 0.8),
0 0 130px rgba(160, 100, 255, 0.5),
inset 0 0 35px rgba(255, 255, 255, 0.4);
border-color: #ffffff;
}
60% {
box-shadow: 0 0 35px rgba(125, 165, 255, 0.35),
0 0 70px rgba(155, 100, 255, 0.18);
border-color: rgba(165, 155, 255, 0.55);
}
100% {
box-shadow: 0 6px 22px rgba(4, 6, 18, 0.5), 0 0 18px rgba(0, 242, 254, 0.08);
border-color: rgba(135, 175, 255, 0.28);
}
}
.power-btn.is-unauthorized:hover {
border-color: rgba(244, 63, 145, 0.85);
box-shadow: 0 0 32px rgba(244, 63, 145, 0.35),
inset 0 0 15px rgba(255, 255, 255, 0.08);
}
.power-btn.is-unauthorized:hover .power-icon {
color: #ffffff;
filter: drop-shadow(0 0 6px rgba(244, 63, 145, 0.85))
drop-shadow(0 0 16px rgba(185, 80, 255, 0.45));
}
.power-btn.is-unauthorized .power-icon {
color: rgba(255, 235, 245, 0.9);
filter: drop-shadow(0 0 5px rgba(244, 63, 145, 0.6))
drop-shadow(0 0 12px rgba(185, 80, 255, 0.3));
}
@keyframes powerRedBreath {
0% {
box-shadow: 0 0 18px rgba(244, 63, 145, 0.08), 0 0 38px rgba(185, 80, 255, 0.04);
border-color: rgba(244, 63, 145, 0.28);
}
100% {
box-shadow: 0 0 32px rgba(244, 63, 145, 0.22), 0 0 65px rgba(185, 80, 255, 0.12);
border-color: rgba(244, 63, 145, 0.58);
}
}
/* ============================================================
МОДАЛЬНОЕ ОКНО (АВТОРИЗАЦИЯ И РЕГИСТРАЦИЯ)
============================================================ */
.modal-overlay {
position: fixed;
inset: 0;
background: rgba(5, 7, 16, 0.78);
backdrop-filter: blur(10px);
-webkit-backdrop-filter: blur(10px);
z-index: 10000;
display: flex;
align-items: center;
justify-content: center;
padding: 16px;
}
.modal {
position: relative;
background: linear-gradient(145deg, rgba(11, 17, 34, 0.86), rgba(18, 13, 34, 0.92));
backdrop-filter: blur(20px);
-webkit-backdrop-filter: blur(20px);
border: 1px solid rgba(145, 175, 255, 0.22);
border-radius: 18px;
padding: 36px 32px;
max-width: 400px;
width: 100%;
animation: neonBreath 5s ease-in-out infinite alternate;
}
.modal-close {
position: absolute;
top: 14px;
right: 16px;
background: none;
border: none;
color: rgba(255, 255, 255, 0.35);
font-size: 18px;
cursor: pointer;
transition: color 0.2s ease;
}
.modal-close:hover {
color: #ffffff;
}
.modal-eyebrow {
margin: 0 0 6px;
text-align: center;
font-size: 9.5px;
letter-spacing: 0.18em;
color: #a996ff;
text-transform: uppercase;
}
.modal-title {
font-size: 22px;
font-weight: 600;
text-align: center;
margin: 0 0 24px;
letter-spacing: 1px;
background: linear-gradient(90deg, #9beeff 0%, #e4d4ff 50%, #b48eff 100%);
-webkit-background-clip: text;
background-clip: text;
-webkit-text-fill-color: transparent;
}
.modal-form {
display: flex;
flex-direction: column;
gap: 13px;
}
.modal-input {
padding: 12px 16px;
background: rgba(8, 12, 24, 0.65);
border: 1px solid rgba(135, 175, 255, 0.16);
border-radius: 10px;
color: #edf6ff;
font-size: 14px;
outline: none;
transition: all 0.3s ease;
}
.modal-input:focus {
border-color: rgba(155, 140, 255, 0.6);
background: rgba(14, 20, 40, 0.8);
box-shadow: 0 0 18px rgba(120, 145, 255, 0.2);
}
.modal-input::placeholder {
color: rgba(220, 232, 248, 0.28);
}
.modal-submit {
width: 100%;
margin-top: 8px;
padding: 13px;
background: linear-gradient(135deg, rgba(0, 242, 254, 0.22), rgba(150, 95, 255, 0.28));
border: 1px solid rgba(155, 180, 255, 0.38);
border-radius: 10px;
color: #eef8ff;
font-size: 14px;
font-weight: 600;
letter-spacing: 0.04em;
cursor: pointer;
transition: all 0.3s ease;
}
.modal-submit:hover:not(:disabled) {
background: linear-gradient(135deg, rgba(0, 242, 254, 0.34), rgba(165, 105, 255, 0.42));
border-color: rgba(205, 225, 255, 0.75);
box-shadow: 0 0 24px rgba(135, 130, 255, 0.35);
color: #ffffff;
}
.modal-submit:disabled {
opacity: 0.45;
cursor: not-allowed;
border-color: rgba(255, 255, 255, 0.1);
color: rgba(255, 255, 255, 0.3);
background: transparent;
}
.modal-error {
color: #ff9aa8;
font-size: 13px;
text-align: center;
margin-top: 6px;
}
.toggle-link {
color: rgba(175, 165, 255, 0.72);
text-align: center;
margin-top: 18px;
font-size: 13.5px;
cursor: pointer;
transition: color 0.3s ease;
display: block;
}
.toggle-link:hover {
color: #9beeff;
}
.modal-enter-active, .modal-leave-active {
transition: opacity 0.35s ease, backdrop-filter 0.35s ease;
}
.modal-enter-from, .modal-leave-to {
opacity: 0;
backdrop-filter: blur(0px);
}
.modal-enter-active .modal, .modal-leave-active .modal {
transition: transform 0.35s cubic-bezier(0.16, 1, 0.3, 1), opacity 0.35s ease;
}
.modal-enter-from .modal {
opacity: 0;
transform: translateY(24px) scale(0.96);
}
.modal-leave-to .modal {
opacity: 0;
transform: translateY(-10px) scale(0.95);
}
@keyframes neonBreath {
0% {
border-color: rgba(130, 175, 255, 0.18);
box-shadow: 0 20px 60px rgba(4, 6, 18, 0.75), 0 0 28px rgba(0, 242, 254, 0.08);
}
100% {
border-color: rgba(165, 130, 255, 0.38);
box-shadow: 0 20px 60px rgba(4, 6, 18, 0.82), 0 0 42px rgba(150, 95, 255, 0.18);
}
}
/* ============================================================
МЕНЮ-ПУЗЫРИ НАВИГАЦИИ С ПОДСВЕТКОЙ АКТИВНОГО РАЗДЕЛА
============================================================ */
.menu-bubbles {
position: fixed;
left: 40px;
bottom: 120px;
display: flex;
flex-direction: column;
gap: 12px;
z-index: 1099;
}
.menu-bubble {
position: relative;
display: flex;
align-items: center;
justify-content: center;
gap: 10px;
padding: 12px 22px;
background: linear-gradient(135deg, rgba(12, 18, 34, 0.78), rgba(20, 14, 38, 0.84));
backdrop-filter: blur(16px);
-webkit-backdrop-filter: blur(16px);
border-radius: 999px;
border: 1.5px solid rgba(135, 175, 255, 0.26);
cursor: pointer;
transition: all 0.35s cubic-bezier(0.25, 0.8, 0.25, 1);
animation: bubbleBreath 5s ease-in-out infinite alternate;
box-shadow: 0 8px 24px rgba(4, 6, 18, 0.5),
inset 0 0 14px rgba(145, 105, 255, 0.08);
}
.menu-bubble:nth-child(2) { animation-delay: -1.5s; }
.menu-bubble:nth-child(3) { animation-delay: -3s; }
/* Активный раздел (текущая открытая страница) */
.menu-bubble.is-active {
border-color: rgba(140, 215, 255, 0.75);
background: linear-gradient(135deg, rgba(18, 32, 58, 0.92), rgba(32, 22, 60, 0.92));
box-shadow: 0 0 24px rgba(0, 242, 254, 0.28),
0 0 42px rgba(160, 105, 255, 0.22),
inset 0 0 16px rgba(110, 210, 255, 0.16);
}
.bubble-active-dot {
width: 6px;
height: 6px;
border-radius: 50%;
background: #8beeff;
box-shadow: 0 0 8px #00f2fe, 0 0 14px #a98bff;
flex-shrink: 0;
}
.menu-bubble:hover {
border-color: rgba(175, 155, 255, 0.72);
background: linear-gradient(135deg, rgba(16, 26, 48, 0.9), rgba(28, 18, 52, 0.92));
box-shadow: 0 0 28px rgba(125, 145, 255, 0.35),
inset 0 0 18px rgba(0, 242, 254, 0.12);
transform: translateX(8px) scale(1.03);
}
.bubble-label {
font-size: 12.5px;
font-weight: 600;
letter-spacing: 1.2px;
text-transform: uppercase;
white-space: nowrap;
background: linear-gradient(
90deg,
#8ceeff 0%,
#d8ccff 40%,
#ffffff 50%,
#b58eff 60%,
#8ceeff 100%
);
background-size: 200% auto;
background-clip: text;
-webkit-background-clip: text;
-webkit-text-fill-color: transparent;
filter: drop-shadow(0 0 6px rgba(130, 175, 255, 0.45));
animation: textShine 4s linear infinite;
}
@keyframes bubbleBreath {
0% {
border-color: rgba(125, 175, 255, 0.2);
box-shadow: 0 6px 20px rgba(4, 6, 18, 0.45),
inset 0 0 12px rgba(0, 242, 254, 0.04);
}
100% {
border-color: rgba(165, 130, 255, 0.42);
box-shadow: 0 8px 26px rgba(4, 6, 18, 0.55),
inset 0 0 16px rgba(155, 100, 255, 0.12);
}
}
@keyframes textShine {
0% { background-position: 200% center; }
100% { background-position: -200% center; }
}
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
.menu-bubbles-enter-active .menu-bubble {
animation: bubbleAppear 0.5s cubic-bezier(0.2, 0.8, 0.2, 1) both;
}
.menu-bubbles-enter-active .menu-bubble:nth-child(1) { animation-delay: 0s; }
.menu-bubbles-enter-active .menu-bubble:nth-child(2) { animation-delay: 0.08s; }
.menu-bubbles-enter-active .menu-bubble:nth-child(3) { animation-delay: 0.16s; }
.menu-bubbles-enter-active .menu-bubble:nth-child(4) { animation-delay: 0.24s; }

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

.select-wrapper {
    position: relative;
    width: 100%;
}

.select-wrapper::after {
    content: '▾';
    position: absolute;
    right: 16px;
    top: 50%;
    transform: translateY(-50%);
    color: rgba(155, 210, 255, 0.75);
    font-size: 13px;
    pointer-events: none;
}

.modal-select {
    width: 100%;
    appearance: none;
    -webkit-appearance: none;
    padding-right: 36px;
    cursor: pointer;
}

.modal-select:invalid {
    color: rgba(220, 232, 248, 0.28);
}

.modal-select option {
    background-color: #0e152b;
    color: #edf6ff;
}

.modal-select option:disabled {
    color: rgba(220, 232, 248, 0.4);
}

/*----*/
.secret-question-box {
    padding: 11px 14px;
    border-radius: 10px;
    background: rgba(16, 24, 48, 0.72);
    border: 1px solid rgba(155, 195, 255, 0.25);
    display: flex;
    flex-direction: column;
    gap: 4px;
}

.secret-question-label {
    font-size: 10.5px;
    letter-spacing: 0.08em;
    text-transform: uppercase;
    color: #9beeff;
}

.secret-question-text {
    margin: 0;
    font-size: 13.5px;
    font-weight: 500;
    color: #ffffff;
}

.modal-links {
    margin-top: 16px;
    display: flex;
    flex-direction: column;
    gap: 8px;
}

.modal-links .toggle-link {
    margin-top: 0;
}


</style>
