<template>
    <div class="main-page" :class="{ 'is-intro': isIntro }">
        <!-- КИБЕР-СЕТКА -->
        <Transition name="grid-wave">
            <div v-if="isIntro" class="cyber-grid" />
        </Transition>

        <!-- ТЕКСТ ПОДСКАЗКА -->
        <Transition name="fade">
            <div v-if="isIntro" class="intro-title">
                Нажмите для запуска системы
            </div>
        </Transition>

        <!-- ============================================= -->
        <!-- КНОПКА ПИТАНИЯ + ВЕЕР (ОСТАЁТСЯ ЗДЕСЬ) -->
        <!-- ============================================= -->
        <div class="fan-menu-container" :class="{ 'intro-centered': isIntro }">
            <button 
                class="power-btn" 
                :class="{ 'is-active': showMenu }"
                @click="handlePowerClick"
            >
                <svg class="power-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                    <path d="M18.36 6.64a9 9 0 1 1-12.73 0" />
                    <line x1="12" y1="2" x2="12" y2="12" />
                </svg>
                <span class="power-ring" />
            </button>

            <!-- ВЕЕРНЫЕ ПУНКТЫ -->
            <TransitionGroup name="fan">
                <button
                    v-for="(item, index) in allItems"
                    v-show="showMenu && !isIntro"
                    :key="item.path"
                    class="fan-item"
                    :class="{ active: showMenu }"
                    :style="getFanStyle(index)"
                    @click="navigateTo(item.path)"
                >
                    <span class="fan-item-icon">{{ item.icon }}</span>
                    <span class="fan-item-label">{{ item.label }}</span>
                    <span class="fan-item-glow" />
                </button>
            </TransitionGroup>
        </div>

        <!-- ТАСКБАР -->
        <Transition name="taskbar-fade">
            <div v-if="!isIntro" class="cyber-taskbar">
                <div class="taskbar-nav">
                    <button class="nav-item" @click="navigateTo('/')">
                        <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="m3 9 9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
                            <polyline points="9 22 9 12 15 12 15 22"/>
                        </svg>
                        <span class="nav-text">Главная</span>
                    </button>
                    <button class="nav-item" @click="navigateTo('/library')">
                        <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M4 19.5v-15A2.5 2.5 0 0 1 6.5 2H20v20H6.5a2.5 2.5 0 0 1-2-2.5z"/>
                            <path d="M6 6h10M6 10h10"/>
                        </svg>
                        <span class="nav-text">Библиотека</span>
                    </button>
                    <button class="nav-item" @click="navigateTo('/ai-chat')">
                        <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M12 8V4H8"/>
                            <rect width="16" height="12" x="4" y="8" rx="2"/>
                            <path d="M2 14h2M20 14h2M15 13v2M9 13v2"/>
                        </svg>
                        <span class="nav-text">AI-чат</span>
                    </button>
                    <button class="nav-item" @click="navigateTo('/forum')">
                        <svg class="nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/>
                        </svg>
                        <span class="nav-text">Форум</span>
                    </button>
                </div>
            </div>
        </Transition>

        <!-- МОДАЛКА -->
        <Transition name="modal">
            <div v-if="showModal" class="modal-overlay" @click.self="closeModal">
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
import { ref, computed, onMounted, onUnmounted, watch } from 'vue';
import { useRouter, useRoute } from 'vue-router';

const API_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

// =============================================
// СОСТОЯНИЕ
// =============================================
const isIntro = ref(true);
const showMenu = ref(false);
const showModal = ref(false);
const loading = ref(false);
const error = ref('');
const isLoginMode = ref(true);

const form = ref({
    login: '',
    password: '',
    secret_question: '',
    secret_answer: '',
});

const router = useRouter();
const route = useRoute();
const isAuthenticated = computed(() => !!localStorage.getItem('token'));

// =============================================
// ПУНКТЫ МЕНЮ
// =============================================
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

// =============================================
// ВЕЕРНАЯ МАТЕМАТИКА
// =============================================
const getFanStyle = (index: number) => {
    const total = allItems.value.length;
    // Угол от -60° до +60° (120° веер)
    const angle = -60 + (index / (total - 1)) * 120;
    // Радиус разлёта
    const radius = 140;

    const rad = (angle * Math.PI) / 180;
    const x = Math.sin(rad) * radius;
    const y = -Math.cos(rad) * radius;

    return {
        '--fan-x': `${x}px`,
        '--fan-y': `${y}px`,
        '--fan-delay': `${index * 50}ms`,
        '--fan-rotate': `${angle}deg`,
    };
};

// =============================================
// УПРАВЛЕНИЕ
// =============================================
const handlePowerClick = () => {
    if (isIntro.value) {
        // ЗАВЕРШАЕМ ИНТРО
        isIntro.value = false;
        return;
    }
    // ИНАЧЕ ТОГГЛИМ МЕНЮ
    showMenu.value = !showMenu.value;
};

const navigateTo = (path: string) => {
    showMenu.value = false;

    if (path === 'logout') {
        localStorage.removeItem('token');
        router.push('/');
        return;
    }

    if (path !== '/' && !isAuthenticated.value) {
        openModal();
        return;
    }

    router.push(path);
};

// =============================================
// АВТОРИЗАЦИЯ
// =============================================
const openModal = () => {
    showModal.value = true;
    error.value = '';
};

const closeModal = () => {
    showModal.value = false;
    form.value = { login: '', password: '', secret_question: '', secret_answer: '' };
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
        closeModal();
        
        if (router.currentRoute.value.path === '/') {
            window.location.reload();
        } else {
            router.push('/');
        }
    } catch (err: any) {
        error.value = err.message || 'Что-то пошло не так';
    } finally {
        loading.value = false;
    }
};

// =============================================
// ЗАКРЫТИЕ ПО КЛИКУ ВНЕ
// =============================================
const handleClickOutside = (event: MouseEvent) => {
    const target = event.target as HTMLElement;
    if (!target.closest('.fan-menu-container') && !target.closest('.power-btn')) {
        showMenu.value = false;
    }
};

onMounted(() => {
    document.addEventListener('click', handleClickOutside);
});

onUnmounted(() => {
    document.removeEventListener('click', handleClickOutside);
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
    /* Кнопка ВСЕГДА инициализируется в центре экрана */
    top: 50%;
    left: 50%;
    
    /* Фиксируем базовый размер маленькой кнопки */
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

    /* Смещаем ее из центра в левый нижний угол:
       -50vw + 40px (отступ слева) + 32px (половина ширины кнопки) = -50vw + 72px
       50vh - 40px (отступ снизу) - 32px (половина высоты кнопки) = 50vh - 72px */
    transform: translate(calc(-50vw + 57px), calc(50vh - 102px)) scale(1);
    
    /* Анимируем только transform для идеальной плавности без прыжков */
    transition: transform 2.5s cubic-bezier(0.2, 0.8, 0.2, 1),
                border-color 0.5s ease,
                box-shadow 0.5s ease;
                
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
    
    /* Идеально стабильное цельное полотно без сдвигов */
    background-image: 
        linear-gradient(to right, rgba(0, 242, 254, 0.07) 1px, transparent 1px),
        linear-gradient(to bottom, rgba(0, 242, 254, 0.07) 1px, transparent 1px);
    background-size: 50px 50px;
    background-position: center center;
    
    /* Маска, размер прозрачной зоны в которой управляется нашей переменной --wave-radius.
       В покое центр черный (видимый), а края мягко затухают (виньетка) */
    mask-image: radial-gradient(circle at center, transparent var(--wave-radius), black calc(var(--wave-radius) + 20%), black 40%, transparent 85%);
    -webkit-mask-image: radial-gradient(circle at center, transparent var(--wave-radius), black calc(var(--wave-radius) + 20%), black 40%, transparent 85%);
    
    animation: gridAnimateUp 14s linear infinite;
    will-change: mask-image, opacity;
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
    /* ФАЗА 1 (С 0 до 1.8 секунды): Сетка плавно смывается из центра, 
       а по краям экрана неторопливо и густо разгорается бирюзовое пламя.
       Оно достигает пика и замирает на экране */
    40% {
        opacity: 1;
        /* Максимально плотное неоновое облако по периметру */
        box-shadow: inset 0 0 100px rgba(0, 242, 254, 0.85),
                    inset 0 0 40px rgba(0, 242, 254, 0.5);
        filter: drop-shadow(0 0 10px rgba(0, 242, 254, 0.9));
    }
    /* ФАЗА 2 (С 1.8 до 3.2 секунд): Пожар удерживает свою силу, 
       пока кнопка паркуется в углу, а затем начинает медленно остывать */
    70% {
        opacity: 0.7;
        box-shadow: inset 0 0 60px rgba(0, 242, 254, 0.4),
                    inset 0 0 25px rgba(0, 242, 254, 0.2);
        filter: drop-shadow(0 0 5px rgba(0, 242, 254, 0.4));
    }
    /* ФАЗА 3 (С 3.2 до 4.5 секунд): Финальное, очень ленивое 
       растворение остатков свечения в полной темноте */
    100% {
        opacity: 0;
        box-shadow: inset 0 0 0px rgba(0, 242, 254, 0);
        filter: drop-shadow(0 0 0px rgba(0, 242, 254, 0));
    }
}


/* ============================================================
   ФУТУРИСТИЧЕСКИЙ ТАСКБАР (НИЖНЯЯ ПАНЕЛЬ)
   ============================================================ */
.cyber-taskbar {
    position: absolute;
    bottom: 0;
    left: 0;
    width: 100%;
    height: 60px;
    background: rgba(6, 9, 10, 0.8);
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);
    z-index: 999;
    
    /* Тонкая неоновая бирюзовая линия по верхней границе панели */
    border-top: 1px solid rgba(0, 242, 254, 0.25);
    box-shadow: 0 -10px 30px rgba(0, 242, 254, 0.03);
    
    display: flex;
    align-items: center;
    justify-content: center;
}

/* Контейнер навигации (центрируем элементы как в Win 11) */
.taskbar-nav {
    display: flex;
    gap: 35px;
    height: 100%;
    align-items: center;
}

/* Кнопка навигации */
.nav-item {
    background: transparent;
    border: none;
    cursor: pointer;
    display: flex;
    align-items: center;
    gap: 10px;
    padding: 8px 16px;
    border-radius: 6px;
    color: rgba(0, 242, 254, 0.55); /* Изначально мягкий бирюзовый тон */
    transition: all 0.3s cubic-bezier(0.25, 0.8, 0.25, 1);
}

/* Иконка внутри кнопки */
.nav-icon {
    width: 18px;
    height: 18px;
    transition: transform 0.3s ease, filter 0.3s ease;
}

/* Лаконичный текст */
.nav-text {
    font-size: 13px;
    font-weight: 500;
    letter-spacing: 0.5px;
    text-transform: uppercase;
}

/* ============================================================
   ИНТЕРАКТИВНОСТЬ И НЕОНОВЫЕ ХОВЕРЫ ДЛЯ ТАСКБАРА
   ============================================================ */
.nav-item:hover {
    /* При наведении текст и иконка наливаются белым неоном */
    color: #ffffff;
    background: rgba(255, 255, 255, 0.03);
}

.nav-item:hover .nav-icon {
    transform: translateY(-2px); /* Легкий интерактивный подскок иконки */
    /* Бирюзовое свечение вокруг белой иконки */
    filter: drop-shadow(0 0 5px #00f2fe);
}

/* Эффект нажатия на элемент меню */
.nav-item:active {
    transform: scale(0.96);
}

/* ============================================================
   ПЛАВНОЕ ПОЯВЛЕНИЕ ПАНЕЛИ ИЗ-ЗА ЭКРАНА (Vue ТРАНЗИШЕН)
   ============================================================ */
.taskbar-fade-enter-active {
    /* Таскбар выезжает снизу за 1.5 секунды, плавно замедляясь */
    transition: transform 1.5s cubic-bezier(0.2, 0.8, 0.2, 1),
                opacity 1.5s cubic-bezier(0.2, 0.8, 0.2, 1);
}

.taskbar-fade-enter-from {
    opacity: 0;
    transform: translateY(100%); /* Начинает движение полностью скрытым внизу */
}


/* ============================================================
   ВЕЕРНОЕ МЕНЮ - ПРАВИЛЬНЫЕ СТИЛИ
   ============================================================ */

/* Контейнер - точка привязки для веера */
.fan-menu-container {
    position: fixed;
    bottom: 30px;
    left: 30px;
    z-index: 9999;
}

/* Кнопка питания */
.power-btn {
    width: 56px;
    height: 56px;
    border-radius: 50%;
    background: rgba(6, 9, 10, 0.85);
    backdrop-filter: blur(12px);
    border: 1.5px solid rgba(0, 242, 254, 0.25);
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    position: relative;
    transition: all 0.4s cubic-bezier(0.25, 0.8, 0.25, 1);
    box-shadow: 0 4px 20px rgba(0, 0, 0, 0.4);
    z-index: 10;
}

.power-btn:hover {
    border-color: rgba(0, 242, 254, 0.6);
    box-shadow: 0 0 30px rgba(0, 242, 254, 0.15);
    transform: scale(1.05);
}

.power-btn.is-active {
    border-color: rgba(0, 242, 254, 0.8);
    box-shadow: 0 0 40px rgba(0, 242, 254, 0.25);
    transform: rotate(90deg);
}

.power-icon {
    width: 24px;
    height: 24px;
    color: rgba(240, 252, 253, 0.8);
    filter: drop-shadow(0 0 6px rgba(0, 242, 254, 0.3));
    transition: all 0.4s ease;
}

.power-btn.is-active .power-icon {
    color: #00f2fe;
    filter: drop-shadow(0 0 12px rgba(0, 242, 254, 0.6));
}

/* ============================================================
   ВЕЕРНЫЕ ПУНКТЫ - ГЛАВНАЯ МАГИЯ
   ============================================================ */
.fan-item {
    position: absolute;
    bottom: 28px;
    left: 28px;
    width: 48px;
    height: 48px;
    border-radius: 50%;
    background: rgba(6, 9, 10, 0.9);
    backdrop-filter: blur(12px);
    border: 1px solid rgba(0, 242, 254, 0.15);
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: all 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
    box-shadow: 0 4px 20px rgba(0, 0, 0, 0.4);
    opacity: 0;
    transform: translate(0, 0) scale(0) rotate(0deg);
    pointer-events: none;
    
    /* CSS-переменные для позиции */
    --fan-x: 0px;
    --fan-y: 0px;
    --fan-delay: 0ms;
    --fan-rotate: 0deg;
}

/* АКТИВНОЕ СОСТОЯНИЕ - ПУНКТЫ ВЫЛЕТАЮТ ПО ДУГЕ */
.fan-item.active {
    opacity: 1;
    transform: translate(var(--fan-x), var(--fan-y)) scale(1) rotate(var(--fan-rotate));
    pointer-events: auto;
    transition-delay: var(--fan-delay);
}

/* ============================================================
   ХОВЕРЫ ВЕЕРНЫХ ПУНКТОВ
   ============================================================ */
.fan-item:hover {
    border-color: rgba(0, 242, 254, 0.6);
    box-shadow: 0 0 30px rgba(0, 242, 254, 0.2);
    transform: translate(var(--fan-x), var(--fan-y)) scale(1.15) rotate(var(--fan-rotate));
}

.fan-item-icon {
    font-size: 20px;
    transition: transform 0.2s ease;
    position: relative;
    z-index: 2;
}

.fan-item-label {
    position: absolute;
    right: -80px;
    top: 50%;
    transform: translateY(-50%);
    font-size: 11px;
    color: rgba(255, 255, 255, 0.6);
    background: rgba(6, 9, 10, 0.8);
    backdrop-filter: blur(8px);
    padding: 4px 10px;
    border-radius: 4px;
    border: 1px solid rgba(0, 242, 254, 0.1);
    opacity: 0;
    transition: all 0.2s ease;
    white-space: nowrap;
    pointer-events: none;
}

.fan-item:hover .fan-item-label {
    opacity: 1;
    right: -90px;
    border-color: rgba(0, 242, 254, 0.3);
    color: #fff;
}

.fan-item-glow {
    position: absolute;
    inset: -2px;
    border-radius: 50%;
    background: radial-gradient(circle at center, rgba(0, 242, 254, 0.1), transparent 70%);
    opacity: 0;
    transition: opacity 0.3s ease;
}

.fan-item:hover .fan-item-glow {
    opacity: 1;
}

</style>
