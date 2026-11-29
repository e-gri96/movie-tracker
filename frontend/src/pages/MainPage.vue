<template>
    <div class="main-page" :class="{ 'is-intro': isIntro }" @mousemove="handleMouseMove">
        <!-- ЖИВОЙ КОСМИЧЕСКИЙ ФОН С ИСКРАМИ (КАК В AI-ЧАТЕ) -->
        <canvas ref="bgCanvasRef" class="ambient-bg-canvas" />

        <!-- ГОЛОГРАФИЧЕСКИЙ ЭНЕРГО-ВЗРЫВ ПРИ ЗАПУСКЕ СИСТЕМЫ -->
        <div v-if="isLaunching" class="launch-shockwave">
            <span class="shock-ring ring-cyan" />
            <span class="shock-ring ring-violet" />
            <span class="shock-ring ring-white" />
            <span class="shock-flash" />
        </div>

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
            <span class="power-aura" />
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
                    <p class="modal-eyebrow">Кино-терминал</p>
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
import { useAuth } from '@/composables/useAuth';

const { login, register, isAuthenticated: isAuthEnabled, logout } = useAuth();

const isIntro = ref(!localStorage.getItem('token'));
const showModal = ref(false);
const showMenu = ref(false);
const loading = ref(false);
const error = ref('');
const isLoginMode = ref(true);
const isAuthenticated = ref(false);
const justAuthorized = ref(false);
const isLaunching = ref(false);

const form = ref({
    login: '',
    password: '',
    secret_question: '',
    secret_answer: '',
});

const router = useRouter();

const menuItems = [
    { path: '/', label: 'Главная', icon: '🏠' },
    { path: '/ai-chat', label: 'AI-чат', icon: '🤖' },
    { path: 'logout', label: 'Выйти', icon: '🚪' },
];

// ============================================================
// ЖИВОЙ КОСМИЧЕСКИЙ ФОН (КАК В AI-ЧАТЕ)
// ============================================================
const bgCanvasRef = ref<HTMLCanvasElement | null>(null);
let bgAnimationFrameId: number | null = null;
const mouseBgPos = { x: -9999, y: -9999 };

const handleMouseMove = (event: MouseEvent) => {
    mouseBgPos.x = event.clientX;
    mouseBgPos.y = event.clientY;
};

const resizeBg = () => {
    const canvas = bgCanvasRef.value;
    if (!canvas) return;
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
};

const startBgCanvasAnimation = () => {
    const canvas = bgCanvasRef.value;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    resizeBg();
    window.addEventListener('resize', resizeBg);

    const particles = Array.from({ length: 42 }, (_, i) => {
        const isViolet = i % 3 === 0;
        const isNear = i % 5 === 0;
        return {
            x: Math.random() * window.innerWidth,
            y: Math.random() * window.innerHeight,
            vx: (Math.random() - 0.5) * (isNear ? 0.35 : 0.18),
            vy: -0.15 - Math.random() * (isNear ? 0.35 : 0.2),
            radius: isNear ? 2.4 + Math.random() * 1.4 : 1.1 + Math.random() * 1.1,
            phase: Math.random() * Math.PI * 2,
            twinkleSpeed: 0.015 + Math.random() * 0.025,
            color: isViolet ? '170, 110, 255' : '0, 242, 254',
            baseAlpha: isNear ? 0.55 : 0.32,
        };
    });

    let t = 0;

    const renderBg = () => {
        t += 0.008;
        const w = canvas.width;
        const h = canvas.height;

        ctx.clearRect(0, 0, w, h);

        const neb1X = w * 0.22 + Math.sin(t * 0.7) * (w * 0.08);
        const neb1Y = h * 0.28 + Math.cos(t * 0.5) * (h * 0.08);
        const grad1 = ctx.createRadialGradient(neb1X, neb1Y, 0, neb1X, neb1Y, w * 0.42);
        grad1.addColorStop(0, 'rgba(0, 210, 255, 0.08)');
        grad1.addColorStop(0.5, 'rgba(30, 80, 180, 0.03)');
        grad1.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = grad1;
        ctx.fillRect(0, 0, w, h);

        const neb2X = w * 0.78 + Math.cos(t * 0.6) * (w * 0.09);
        const neb2Y = h * 0.72 + Math.sin(t * 0.8) * (h * 0.08);
        const grad2 = ctx.createRadialGradient(neb2X, neb2Y, 0, neb2X, neb2Y, w * 0.45);
        grad2.addColorStop(0, 'rgba(145, 80, 255, 0.085)');
        grad2.addColorStop(0.5, 'rgba(70, 40, 160, 0.03)');
        grad2.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = grad2;
        ctx.fillRect(0, 0, w, h);

        for (let i = 0; i < particles.length; i++) {
            const p = particles[i]!;
            p.phase += p.twinkleSpeed;
            p.x += p.vx + Math.sin(t + p.phase) * 0.15;
            p.y += p.vy;

            const dxMouse = mouseBgPos.x - p.x;
            const dyMouse = mouseBgPos.y - p.y;
            const distMouse = Math.hypot(dxMouse, dyMouse);
            if (distMouse < 180 && distMouse > 1) {
                const force = (180 - distMouse) / 180;
                p.x -= (dxMouse / distMouse) * force * 0.45;
                p.y -= (dyMouse / distMouse) * force * 0.45;
            }

            if (p.y < -20) { p.y = h + 20; p.x = Math.random() * w; }
            if (p.x < -20) p.x = w + 20;
            if (p.x > w + 20) p.x = -20;

            const twinkle = 0.45 + 0.55 * Math.sin(p.phase);
            const alpha = p.baseAlpha * twinkle;

            const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.radius * 4.5);
            glow.addColorStop(0, `rgba(${p.color}, ${alpha})`);
            glow.addColorStop(1, `rgba(${p.color}, 0)`);
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.radius * 4.5, 0, Math.PI * 2);
            ctx.fill();

            ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.95})`;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.radius * 0.55, 0, Math.PI * 2);
            ctx.fill();

            for (let j = i + 1; j < particles.length; j++) {
                const p2 = particles[j]!;
                const dist = Math.hypot(p.x - p2.x, p.y - p2.y);
                if (dist < 115) {
                    const lineAlpha = (1 - dist / 115) * 0.12 * twinkle;
                    ctx.strokeStyle = `rgba(110, 215, 255, ${lineAlpha})`;
                    ctx.lineWidth = 0.7;
                    ctx.beginPath();
                    ctx.moveTo(p.x, p.y);
                    ctx.lineTo(p2.x, p2.y);
                    ctx.stroke();
                }
            }
        }

        bgAnimationFrameId = requestAnimationFrame(renderBg);
    };

    renderBg();
};

const checkAuth = () => {
    isAuthenticated.value = isAuthEnabled.value;
};

const handlePowerClick = () => {
    if (isIntro.value) {
        isLaunching.value = true;
        isIntro.value = false;

        // Убираем DOM-элементы ударной волны после завершения анимации (2.2 сек)
        setTimeout(() => {
            isLaunching.value = false;
        }, 3500);
    } else if (isAuthenticated.value) {
        showMenu.value = !showMenu.value;
    } else {
        openModal();
    }
};

const handleMenuClick = (path: string) => {
    showMenu.value = false;
    
    if (path === 'logout') {
        logout();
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
try {
isLoginMode.value
? await login({
login: form.value.login,
password: form.value.password,
})
: await register({
login: form.value.login,
password: form.value.password,
secret_question: form.value.secret_question,
secret_answer: form.value.secret_answer,
});
checkAuth();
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
const handleOutsideClick = (e: MouseEvent) => {
if (showMenu.value) {
const target = e.target as HTMLElement;
if (!target.closest('.menu-bubbles') && !target.closest('.power-btn')) {
showMenu.value = false;
}
}
};
onMounted(() => {
startBgCanvasAnimation();
checkAuth();
form.value.login = '';
form.value.password = '';
form.value.secret_question = '';
form.value.secret_answer = '';
if (isAuthenticated.value) {
isIntro.value = false;
}
document.addEventListener('click', handleOutsideClick);
});
onUnmounted(() => {
window.removeEventListener('resize', resizeBg);
if (bgAnimationFrameId) cancelAnimationFrame(bgAnimationFrameId);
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
.ambient-bg-canvas {
position: absolute;
inset: 0;
width: 100%;
height: 100%;
z-index: 1;
pointer-events: none;
}
/* ============================================================
ПРИЗЫВ К ДЕЙСТВИЮ НА ИНТРО-ЭКРАНЕ
============================================================ */
.intro-title {
position: absolute;
top: calc(50% - 135px);
left: 50%;
transform: translateX(-50%);
font-size: 15px;
font-weight: 600;
letter-spacing: 3.5px;
text-transform: uppercase;
text-align: center;
pointer-events: none;
z-index: 5;
background: linear-gradient(90deg, #8beeff 0%, #e4d4ff 50%, #a584ff 100%);
-webkit-background-clip: text;
background-clip: text;
-webkit-text-fill-color: transparent;
animation: textPulse 4s ease-in-out infinite alternate;
transition: transform 2.5s cubic-bezier(0.2, 0.8, 0.2, 1),
opacity 2.5s cubic-bezier(0.2, 0.8, 0.2, 1);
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
КНОПКА ПИТАНИЯ В СИНЕ-ФИОЛЕТОВО-БИРЮЗОВОЙ ГАММЕ
============================================================ */
.power-btn {
position: absolute;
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
z-index: 9999;
transform: translate(calc(-50vw + 57px), calc(50vh - 102px)) scale(1);
transition: transform 2.5s cubic-bezier(0.2, 0.8, 0.2, 1),
border-color 2s cubic-bezier(0.25, 1, 0.5, 1),
box-shadow 2s cubic-bezier(0.25, 1, 0.5, 1),
background 1.5s ease;
animation: powerSuperSoftBreath 8s cubic-bezier(0.25, 1, 0.5, 1) infinite alternate;
}
/* Внешнее орбитальное кольцо around кнопки */
.power-ring {
position: absolute;
inset: -7px;
border-radius: 50%;
border: 1px solid rgba(145, 165, 255, 0.16);
pointer-events: none;
transition: all 1.5s ease;
}
/* Атмосферное гало (раскрывается на интро-экране, перекликаясь со сферой ИИ) */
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
transition: all 2.5s cubic-bezier(0.2, 0.8, 0.2, 1);
position: relative;
z-index: 2;
}
/* ============================================================
СОСТОЯНИЕ КНОПКИ НА ИНТРО-ЭКРАНЕ (По центру и большая)
============================================================ */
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
/* ============================================================
ИНТЕРАКТИВНОСТЬ (ХОВЕРЫ)
============================================================ */
.is-intro .power-btn:hover {
transform: translate(-50%, -50%) scale(2.26);
border-color: rgba(205, 225, 255, 0.75);
}
.power-btn:hover {
transform: translate(calc(-50vw + 57px), calc(50vh - 102px)) scale(1.05);
border-color: rgba(175, 155, 255, 0.68);
box-shadow: 0 0 32px rgba(125, 145, 255, 0.35),
inset 0 0 16px rgba(0, 242, 254, 0.14);
background: linear-gradient(135deg, rgba(16, 26, 48, 0.92), rgba(28, 18, 52, 0.92));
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
transform: translate(calc(-50vw + 57px), calc(50vh - 102px)) scale(0.95);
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
НЕАВТОРИЗОВАННОЕ СОСТОЯНИЕ (МЯГКИЙ НЕОНОВО-МАЛИНОВЫЙ АКЦЕНТ)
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
МОДАЛЬНОЕ ОКНО АВТОРИЗАЦИИ В ОБЩЕЙ СТИЛИСТИКЕ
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
МЕНЮ-ПУЗЫРИ НАВИГАЦИИ В СТИЛЕ СФЕР И КАРТОЧКИ БИБЛИОТЕКИ
============================================================ */
.menu-bubbles {
position: absolute;
left: 57px;
bottom: 145px;
display: flex;
flex-direction: column;
gap: 12px;
z-index: 998;
}
.menu-bubble {
position: relative;
display: flex;
align-items: center;
justify-content: center;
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
.menu-bubble:nth-child(2) {
animation-delay: -1.5s;
}
.menu-bubble:nth-child(3) {
animation-delay: -3s;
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

/* ============================================================
   ПЛАВНАЯ ГОЛОГРАФИЧЕСКАЯ ВОЛНА ЗАПУСКА СИСТЕМЫ
   ============================================================ */
.launch-shockwave {
    position: absolute;
    top: 50%;
    left: 50%;
    width: 140px;
    height: 140px;
    transform: translate(-50%, -50%);
    pointer-events: none;
    z-index: 4;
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
    0% {
        transform: scale(0.85);
        opacity: 0;
    }
    22% {
        transform: scale(1.6);
        opacity: 0.75;
    }
    100% {
        transform: scale(4.2);
        opacity: 0;
    }
}

@keyframes shockRingExpand {
    0% {
        transform: scale(0.95);
        opacity: 0;
    }
    18% {
        opacity: 0.65;
    }
    65% {
        opacity: 0.25;
    }
    100% {
        transform: scale(11);
        opacity: 0;
    }
}



</style>
