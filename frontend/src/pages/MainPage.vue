<template>
    <div class="main-page" @mousemove="handleMouseMove">
        <Transition name="projector-boot">
            <section v-if="!isIntroActive" class="cinema-center-stage">
                <!-- CANVAS: СВЕТОВОЙ КОНУС ПРОЕКТОРА, ОТБЛЕСК НА ПОЛУ ЗАЛА И ТОНКАЯ ПЫЛЬ -->
                <canvas ref="beamCanvasRef" class="projector-beam-canvas" width="1200" height="720" />

                                <!-- ПАРЯЩИЕ ВОКРУГ ЭКРАНА КАПСУЛЫ-ПРИМЕРЫ И СВЯЗУЮЩИЕ НИТИ (ДЛЯ ГОСТЕЙ) -->
                <div
                    v-if="isFallbackSlide"
                    class="floating-prompts-layer"
                    :style="{ transform: `translate3d(${tilt.y * -1.4}px, ${tilt.x * -1.4}px, 0)` }"
                >
                    <!-- Тонкие голографические орбиты-дуги вокруг экрана -->
                    <svg class="orbit-arcs-svg" viewBox="0 0 1440 900" preserveAspectRatio="none">
                        <ellipse
                            cx="720"
                            cy="390"
                            rx="540"
                            ry="290"
                            fill="none"
                            stroke="rgba(135, 185, 255, 0.1)"
                            stroke-width="1"
                            stroke-dasharray="4 10"
                        />
                        <ellipse
                            cx="720"
                            cy="390"
                            rx="630"
                            ry="345"
                            fill="none"
                            stroke="rgba(165, 115, 255, 0.08)"
                            stroke-width="1"
                            stroke-dasharray="2 14"
                        />
                    </svg>

                    <button
                        v-for="(chip, idx) in guestPromptChips"
                        :key="chip.text"
                        type="button"
                        class="floating-prompt-chip"
                        :class="[`chip-pos-${idx + 1}`, chip.depth ? `chip-depth-${chip.depth}` : '']"
                        @click="handleGuestPromptClick(chip.text)"
                    >
                        <span class="chip-spark" />
                        <span class="chip-text">«{{ chip.text }}»</span>
                    </button>
                </div>


                <!-- ШИРОКОФОРМАТНЫЙ КИНОЭКРАН ВПЕРЕДИ В ЗАЛЕ -->
                <div
                    class="cinema-screen-wrapper"
                    :style="{
                        transform: `perspective(1400px) translateY(-68px) scale(0.86) rotateX(${2.5 + tilt.x}deg) rotateY(${tilt.y}deg)`
                    }"
                >
                    <Transition name="holo-slide" mode="out-in">
                        <!-- РЕЖИМ 1: ДИНАМИЧЕСКАЯ ПРОЕКЦИЯ ДЛЯ ГОСТЯ (3 СМЕНЯЮЩИХСЯ СЛАЙДА + ТАЙМКОД) -->
                        <div v-if="isFallbackSlide" :key="`guest-${guestSlideIndex}`" class="cinema-canvas-frame is-welcome">
                            <div class="screen-vignette" />
                            <div class="screen-scanline" />

                            <!-- Верхняя строка телеметрии кинопроектора -->
                            <div class="screen-hud-top">
                                <span class="hud-rec">
                                    <span class="hud-rec-dot" />
                                    <span>PROJECTION // 24 FPS</span>
                                </span>
                                <span class="hud-timecode">{{ timecode }}</span>
                            </div>

                            <div class="welcome-content">
                                <span class="screen-kicker">{{ currentGuestSlide.kicker }}</span>
                                <h1 class="welcome-title">{{ currentGuestSlide.title }}</h1>
                                <p class="welcome-subtitle">
                                    {{ currentGuestSlide.subtitle }}
                                </p>
                                <div class="screen-actions">
                                    <button type="button" class="screen-btn-primary" @click="goToAiChat">
                                        {{ isAuthenticated ? 'Перейти в AI-чат' : 'Войти в терминал' }}
                                    </button>
                                </div>
                            </div>

                            <!-- Нижняя строка статуса систем -->
                            <div class="screen-hud-bottom">
                                <span>TMDB · KINOPOISK · NEURAL CORE</span>
                                <span>0{{ guestSlideIndex + 1 }} / 0{{ guestSlides.length }}</span>
                            </div>
                        </div>

                        <!-- РЕЖИМ 2: КИНОПРОЕКЦИЯ ФИЛЬМА ИЗ БИБЛИОТЕКИ (ПОСЛЕ АВТОРИЗАЦИИ) -->
                        <article v-else :key="currentIndex" class="cinema-canvas-frame">
                            <div
                                v-if="currentMovie.poster"
                                class="screen-backdrop"
                                :style="{ backgroundImage: `url(${currentMovie.poster})` }"
                            />
                            <div class="screen-vignette" />
                            <div class="screen-scanline" />

                            <div class="screen-movie-layout">
                                <img
                                    v-if="currentMovie.poster"
                                    :src="currentMovie.poster"
                                    :alt="currentMovie.title"
                                    class="screen-poster"
                                />

                                <div class="screen-movie-info">
                                    <div class="screen-kicker">
                                        <span class="kicker-dot" />
                                        <span>В ПРОКАТЕ БИБЛИОТЕКИ</span>
                                        <span v-if="currentMovie.year" class="kicker-year">· {{ currentMovie.year }}</span>
                                    </div>

                                    <h1 class="screen-movie-title">{{ currentMovie.title }}</h1>

                                    <div v-if="currentMovie.genres?.length" class="screen-genres">
                                        <span v-for="genre in currentMovie.genres.slice(0, 3)" :key="genre" class="genre-tag">
                                            {{ genre }}
                                        </span>
                                    </div>

                                    <p v-if="currentMovie.comment" class="screen-comment">
                                        {{ currentMovie.comment }}
                                    </p>

                                    <div class="screen-actions">
                                        <button type="button" class="screen-btn-primary" @click="askAiSimilar(currentMovie)">
                                            <span>Похожие в AI-чате</span>
                                        </button>

                                        <a
                                            v-if="currentMovie.link"
                                            :href="currentMovie.link"
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            class="screen-btn-ghost"
                                        >
                                            Источник
                                        </a>
                                    </div>
                                </div>
                            </div>
                        </article>
                    </Transition>

                    <!-- Навигация слайдов под экраном (работает и для гостевых слайдов, и для фильмов) -->
                    <div v-if="totalSlidesCount > 1" class="holo-controls">
                        <button type="button" class="holo-nav-btn" aria-label="Предыдущий" @click="prevSlide">‹</button>
                        <div class="holo-dots">
                            <button
                                v-for="(_, idx) in Math.min(totalSlidesCount, 8)"
                                :key="idx"
                                type="button"
                                class="holo-dot"
                                :class="{ 'is-active': idx === activeSlideDot }"
                                @click="goToSlide(idx)"
                            />
                        </div>
                        <button type="button" class="holo-nav-btn" aria-label="Следующий" @click="nextSlide">›</button>
                    </div>
                </div>
                <!-- НИЖНЯЯ ПОЛОСА ТЕЛЕМЕТРИИ КИНОЗАЛА -->
                <div v-if="isFallbackSlide" class="hall-telemetry-bar">
                    <div class="telemetry-item">
                        <span class="telemetry-value">TMDB + КП</span>
                        <span class="telemetry-label">Двойной поиск</span>
                    </div>
                    <span class="telemetry-divider" />
                    <div class="telemetry-item">
                        <span class="telemetry-value">AI CORE</span>
                        <span class="telemetry-label">Подбор по настроению</span>
                    </div>
                    <span class="telemetry-divider" />
                    <div class="telemetry-item">
                        <span class="telemetry-value">3D CLOUD</span>
                        <span class="telemetry-label">Гравитация жанров</span>
                    </div>
                </div>
            </section>
        </Transition>
    </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRouter } from 'vue-router';
import { moviesApi, type CatalogMovie } from '@/api/moviesApi';
import { useAuth } from '@/composables/useAuth';
import { useIntroState } from '@/composables/useIntroState';

const router = useRouter();
const { isAuthenticated } = useAuth();
const { isIntroActive, requestAuthModal } = useIntroState();

const beamCanvasRef = ref<HTMLCanvasElement | null>(null);
let beamRafId: number | null = null;
let slideTimer: number | null = null;
let timecodeTimer: number | null = null;

const tilt = ref({ x: 0, y: 0 });
const currentIndex = ref(0);
const guestSlideIndex = ref(0);
const moviesList = ref<CatalogMovie[]>([]);

// Живой таймкод кинопроекции (24 кадра в секунду)
const frameCounter = ref(0);
const timecode = computed(() => {
    const totalFrames = frameCounter.value;
    const frames = totalFrames % 24;
    const totalSeconds = Math.floor(totalFrames / 24);
    const seconds = totalSeconds % 60;
    const minutes = Math.floor(totalSeconds / 60) % 60;
    const hours = Math.floor(totalSeconds / 3600);
    const pad = (n: number) => String(n).padStart(2, '0');
    return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}:${pad(frames)}`;
});

const guestSlides = [
    {
        kicker: 'CINEMA TERMINAL // SYSTEM ONLINE',
        title: 'КИНО-ТЕРМИНАЛ',
        subtitle: 'Интеллектуальный поиск фильмов, персональная коллекция и аналитика в едином пространстве',
    },
    {
        kicker: 'NEURAL DISCOVERY // TMDB + KINOPOISK',
        title: 'УМНЫЙ AI-АССИСТЕНТ',
        subtitle: 'Опишите настроение, страну или эпоху — нейросеть подберёт реальные фильмы с постерами и оценками',
    },
    {
        kicker: 'QUANTUM INTERFACE // INTERACTIVE CLOUD',
        title: 'ГРАВИТАЦИЯ ЖАНРОВ',
        subtitle: 'Соединяйте жанры, страны и десятилетия в единое созвездие и отправляйте в ядро ассистента',
    },
];

const guestPromptChips = [
    { text: 'Корейский триллер 2020-х', depth: 'near' },
    { text: 'Аниме 90-х с высоким рейтингом', depth: 'near' },
    { text: 'Новинки фантастики 2026', depth: 'near' },
    { text: 'Французская драма на вечер', depth: 'far' },
    { text: 'Детективный сериал с интригой', depth: 'far' },
    { text: 'Культовое кино США 2000-х', depth: 'far' },
    { text: 'Лёгкая комедия для компании', depth: 'mid' },
];
const isFallbackSlide = computed(() => moviesList.value.length === 0);
const currentGuestSlide = computed(() => guestSlides[guestSlideIndex.value] ?? guestSlides[0]!);
const currentMovie = computed(() => moviesList.value[currentIndex.value] || ({} as CatalogMovie));
const totalSlidesCount = computed(() =>
isFallbackSlide.value ? guestSlides.length : moviesList.value.length
);
const activeSlideDot = computed(() =>
isFallbackSlide.value
? guestSlideIndex.value
: currentIndex.value % Math.min(moviesList.value.length, 8)
);
const loadCatalog = async () => {
if (!isAuthenticated.value) {
moviesList.value = [];
currentIndex.value = 0;
return;
}
try {
const data = await moviesApi.getAllMovies();
if (Array.isArray(data) && data.length > 0) {
moviesList.value = [...data].sort(() => Math.random() - 0.5);
currentIndex.value = 0;
} else {
moviesList.value = [];
}
} catch {
moviesList.value = [];
}
};
const nextSlide = () => {
if (isFallbackSlide.value) {
guestSlideIndex.value = (guestSlideIndex.value + 1) % guestSlides.length;
} else if (moviesList.value.length > 1) {
currentIndex.value = (currentIndex.value + 1) % moviesList.value.length;
}
resetAutoPlay();
};
const prevSlide = () => {
if (isFallbackSlide.value) {
guestSlideIndex.value = (guestSlideIndex.value - 1 + guestSlides.length) % guestSlides.length;
} else if (moviesList.value.length > 1) {
currentIndex.value = (currentIndex.value - 1 + moviesList.value.length) % moviesList.value.length;
}
resetAutoPlay();
};
const goToSlide = (idx: number) => {
if (isFallbackSlide.value) {
guestSlideIndex.value = idx;
} else {
currentIndex.value = idx;
}
resetAutoPlay();
};
const resetAutoPlay = () => {
if (slideTimer) window.clearInterval(slideTimer);
slideTimer = window.setInterval(() => {
if (isFallbackSlide.value) {
guestSlideIndex.value = (guestSlideIndex.value + 1) % guestSlides.length;
} else if (moviesList.value.length > 1) {
currentIndex.value = (currentIndex.value + 1) % moviesList.value.length;
}
}, 6500);
};
const goToAiChat = () => {
    if (!isAuthenticated.value) {
        requestAuthModal({ path: '/ai-chat' });
        return;
    }
    router.push('/ai-chat');
};

const handleGuestPromptClick = (promptText: string) => {
    if (!isAuthenticated.value) {
        requestAuthModal({ path: '/ai-chat', prompt: promptText });
        return;
    }
    router.push({
        path: '/ai-chat',
        query: { prompt: promptText },
    });
};

const askAiSimilar = (movie: CatalogMovie) => {
router.push({
path: '/ai-chat',
query: { prompt: `Посоветуй фильмы, похожие на «${movie.title}»` },
});
};
const handleMouseMove = (event: MouseEvent) => {
const dx = event.clientX / window.innerWidth - 0.5;
const dy = event.clientY / window.innerHeight - 0.5;
tilt.value = {
x: -dy * 4.5,
y: dx * 6.5,
};
};
// ============================================================
// CANVAS: ПЕРСПЕКТИВНЫЙ ЛУЧ ПРОЕКТОРА + ОТБЛЕСК НА ПОЛУ + МЕЛКАЯ ПЫЛЬ
// ============================================================
const startBeamAnimation = () => {
const canvas = beamCanvasRef.value;
if (!canvas) return;
const ctx = canvas.getContext('2d');
if (!ctx) return;
const w = canvas.width;
const h = canvas.height;
const cx = w / 2;
const cy = h / 2 - 68;
const motes = Array.from({ length: 65 }, () => ({
x: cx + (Math.random() - 0.5) * 680,
y: cy + (Math.random() - 0.5) * 340,
vx: (Math.random() - 0.5) * 0.22,
vy: -0.07 - Math.random() * 0.16,
size: 0.55 + Math.random() * 0.85,
phase: Math.random() * Math.PI * 2,
speed: 0.018 + Math.random() * 0.025,
isViolet: Math.random() > 0.45,
}));
let t = 0;
const renderAtmosphere = () => {
t += 0.012;
ctx.clearRect(0, 0, w, h);
const flicker = 0.95 + Math.sin(t * 3.6) * 0.03 + Math.cos(t * 7.1) * 0.02;
ctx.save();
ctx.globalCompositeOperation = 'screen';
// 1. Перспективный конус проекции (без резкой верхней границы)
ctx.save();
ctx.filter = 'blur(18px)';
const coneGrad = ctx.createLinearGradient(cx, h, cx, cy);
coneGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
coneGrad.addColorStop(0.55, `rgba(125, 165, 255, ${0.045 * flicker})`);
coneGrad.addColorStop(0.88, `rgba(175, 225, 255, ${0.1 * flicker})`);
coneGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
ctx.beginPath();
ctx.moveTo(cx - 540, h);
ctx.lineTo(cx - 290, cy);
ctx.lineTo(cx + 290, cy);
ctx.lineTo(cx + 540, h);
ctx.closePath();
ctx.fillStyle = coneGrad;
ctx.fill();
ctx.restore();
// 2. Мягкое атмосферное гало вокруг экрана
const screenGlow = ctx.createRadialGradient(cx, cy, 80, cx, cy, 290);
screenGlow.addColorStop(0, `rgba(210, 240, 255, ${0.22 * flicker})`);
screenGlow.addColorStop(0.4, `rgba(115, 175, 255, ${0.1 * flicker})`);
screenGlow.addColorStop(0.75, `rgba(155, 95, 255, ${0.05 * flicker})`);
screenGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
ctx.fillStyle = screenGlow;
ctx.fillRect(0, 0, w, h);
// 3. Отражение экрана на полу зала
const floorY = cy + 195;
const floorGrad = ctx.createRadialGradient(cx, floorY, 20, cx, floorY, 340);
floorGrad.addColorStop(0, `rgba(145, 215, 255, ${0.12 * flicker})`);
floorGrad.addColorStop(0.5, `rgba(155, 105, 255, ${0.05 * flicker})`);
floorGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
ctx.save();
ctx.translate(cx, floorY);
ctx.scale(1.4, 0.22);
ctx.fillStyle = floorGrad;
ctx.beginPath();
ctx.arc(0, 0, 320, 0, Math.PI * 2);
ctx.fill();
ctx.restore();
// 4. Тонкая пыль в луче света
for (const m of motes) {
m.phase += m.speed;
m.x += m.vx + Math.sin(t * 0.8 + m.phase) * 0.14;
m.y += m.vy;
if (m.y < cy - 180) {
m.y = cy + 170;
m.x = cx + (Math.random() - 0.5) * 660;
}
const normDist = Math.hypot((m.x - cx) / 360, (m.y - cy) / 200);
const edgeFade = Math.max(0, 1 - Math.pow(normDist, 1.7));
const twinkle = 0.3 + 0.7 * Math.sin(m.phase);
const alpha = edgeFade * twinkle * 0.72;
if (alpha <= 0.01) continue;
const rgb = m.isViolet ? '210, 175, 255' : '195, 248, 255';
ctx.fillStyle = `rgba(${rgb}, ${alpha})`;
ctx.beginPath();
ctx.arc(m.x, m.y, m.size, 0, Math.PI * 2);
ctx.fill();
}
ctx.restore();
beamRafId = requestAnimationFrame(renderAtmosphere);
};
renderAtmosphere();
};
watch(
() => isIntroActive.value,
(intro) => {
if (!intro) {
requestAnimationFrame(() => startBeamAnimation());
}
},
);
watch(
() => isAuthenticated.value,
async () => {
await loadCatalog();
resetAutoPlay();
},
);
onMounted(async () => {
await loadCatalog();
resetAutoPlay();
timecodeTimer = window.setInterval(() => {
frameCounter.value += 1;
}, 1000 / 24);
if (!isIntroActive.value) {
startBeamAnimation();
}
});
onUnmounted(() => {
if (beamRafId) cancelAnimationFrame(beamRafId);
if (slideTimer) window.clearInterval(slideTimer);
if (timecodeTimer) window.clearInterval(timecodeTimer);
});



</script>

<style scoped>
.main-page {
width: 100%;
height: 100vh;
background: transparent;
position: relative;
overflow: hidden;
display: flex;
align-items: center;
justify-content: center;
font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}
.cinema-center-stage {
position: relative;
width: 100%;
height: 100%;
display: flex;
align-items: center;
justify-content: center;
z-index: 4;
}
.projector-beam-canvas {
position: absolute;
top: 50%;
left: 50%;
transform: translate(-50%, -50%);
width: 100vw;
height: 100vh;
pointer-events: none;
z-index: 3;
-webkit-mask-image: radial-gradient(ellipse 68% 65% at 50% 44%, #000 45%, transparent 82%);
mask-image: radial-gradient(ellipse 68% 65% at 50% 44%, #000 45%, transparent 82%);
}
/* ============================================================
ПАРЯЩИЕ КАПСУЛЫ-ПРИМЕРЫ ЗАПРОСОВ ВОКРУГ ЭКРАНА (ДЛЯ ГОСТЕЙ)
============================================================ */
.floating-prompts-layer {
position: absolute;
inset: 0;
pointer-events: none;
z-index: 6;
transition: transform 0.35s ease-out;
}
.floating-prompt-chip {
position: absolute;
pointer-events: auto;
display: inline-flex;
align-items: center;
gap: 8px;
padding: 9px 16px;
border-radius: 999px;
background: linear-gradient(135deg, rgba(12, 19, 38, 0.68), rgba(22, 15, 42, 0.76));
backdrop-filter: blur(14px);
-webkit-backdrop-filter: blur(14px);
border: 1px solid rgba(155, 190, 255, 0.24);
box-shadow: 0 10px 28px rgba(4, 6, 18, 0.55), inset 0 0 14px rgba(145, 110, 255, 0.08);
color: rgba(230, 242, 255, 0.85);
font-size: 11.5px;
letter-spacing: 0.03em;
cursor: pointer;
transition: border-color 0.25s ease, box-shadow 0.25s ease, color 0.25s ease, background 0.25s ease;
animation: chipFloat 6s ease-in-out infinite alternate;
}
.floating-prompt-chip:hover {
border-color: rgba(185, 215, 255, 0.72);
background: linear-gradient(135deg, rgba(18, 30, 58, 0.88), rgba(32, 20, 62, 0.9));
box-shadow: 0 0 24px rgba(0, 242, 254, 0.28), 0 0 40px rgba(155, 105, 255, 0.22);
color: #ffffff;
}
.chip-spark {
width: 6px;
height: 6px;
border-radius: 50%;
background: #8beeff;
box-shadow: 0 0 8px #00f2fe;
}
@keyframes chipFloat {
0% { transform: translateY(-5px); }
100% { transform: translateY(6px); }
}
@keyframes chipFloatCenter {
0% { transform: translate(-50%, -4px); }
100% { transform: translate(-50%, 6px); }
}

.orbit-arcs-svg {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    pointer-events: none;
}

/* Позиционирование 7 капсул по орбите вокруг экрана */
.chip-pos-1 {
    top: 15%;
    left: 9%;
    animation-delay: 0s;
}

.chip-pos-2 {
    top: 17%;
    right: 9%;
    animation-delay: -1.5s;
}

.chip-pos-3 {
    bottom: 25%;
    left: 50%;
    transform: translateX(-50%);
    animation-name: chipFloatCenter;
    animation-delay: -3s;
}

.chip-pos-4 {
    top: 43%;
    left: 4.5%;
    animation-delay: -2.2s;
}

.chip-pos-5 {
    top: 45%;
    right: 4.5%;
    animation-delay: -4.1s;
}

.chip-pos-6 {
    bottom: 29%;
    left: 11%;
    animation-delay: -1.1s;
}

.chip-pos-7 {
    bottom: 28%;
    right: 10%;
    animation-delay: -3.6s;
}

/* Разная глубина перспективы для дальних и средних капсул */
.chip-depth-far {
    font-size: 11px;
    padding: 8px 15px;
    opacity: 0.78;
}

.chip-depth-mid {
    font-size: 11.5px;
    padding: 9px 17px;
    opacity: 0.9;
}

/* Нижняя телеметрия кинозала */
.hall-telemetry-bar {
    position: absolute;
    bottom: 44px;
    left: 50%;
    transform: translateX(-50%);
    display: flex;
    align-items: center;
    gap: 24px;
    padding: 10px 26px;
    border-radius: 999px;
    background: linear-gradient(135deg, rgba(12, 18, 34, 0.55), rgba(20, 14, 38, 0.65));
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    border: 1px solid rgba(145, 185, 255, 0.18);
    box-shadow: 0 10px 30px rgba(4, 6, 18, 0.5);
    z-index: 6;
    pointer-events: none;
}

.telemetry-item {
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 2px;
}

.telemetry-value {
    font-size: 10.5px;
    font-weight: 700;
    letter-spacing: 0.14em;
    color: #9beeff;
    text-shadow: 0 0 10px rgba(0, 242, 254, 0.4);
}

.telemetry-label {
    font-size: 10px;
    letter-spacing: 0.04em;
    color: rgba(215, 228, 248, 0.55);
}

.telemetry-divider {
    width: 1px;
    height: 22px;
    background: linear-gradient(180deg, transparent, rgba(165, 155, 255, 0.35), transparent);
}

@media (max-width: 1100px) {
    .chip-pos-4,
    .chip-pos-5 {
        display: none;
    }
}

@media (max-width: 820px) {
    .floating-prompts-layer,
    .hall-telemetry-bar {
        display: none;
    }
}

/* ============================================================
ШИРОКОФОРМАТНЫЙ КИНОЭКРАН
============================================================ */
.cinema-screen-wrapper {
position: relative;
width: min(680px, 88vw);
display: flex;
flex-direction: column;
align-items: center;
z-index: 5;
transform-style: preserve-3d;
transition: transform 0.25s ease-out;
}
.cinema-canvas-frame {
position: relative;
width: 100%;
min-height: 278px;
border-radius: 10px;
background: linear-gradient(160deg, rgba(14, 22, 42, 0.82), rgba(18, 12, 34, 0.9));
backdrop-filter: blur(18px);
-webkit-backdrop-filter: blur(18px);
border: 1px solid rgba(190, 225, 255, 0.35);
box-shadow:
0 0 60px rgba(175, 225, 255, 0.22),
0 0 120px rgba(140, 95, 255, 0.14),
0 30px 70px rgba(0, 0, 0, 0.85),
inset 0 0 40px rgba(210, 240, 255, 0.08);
overflow: hidden;
display: flex;
align-items: center;
}
/* Телеметрия кинопроектора в углах экрана */
.screen-hud-top,
.screen-hud-bottom {
position: absolute;
left: 18px;
right: 18px;
display: flex;
align-items: center;
justify-content: space-between;
font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
font-size: 9.5px;
letter-spacing: 0.14em;
color: rgba(180, 215, 255, 0.48);
z-index: 3;
pointer-events: none;
}
.screen-hud-top {
top: 12px;
}
.screen-hud-bottom {
bottom: 11px;
}
.hud-rec {
display: inline-flex;
align-items: center;
gap: 6px;
}
.hud-rec-dot {
width: 5px;
height: 5px;
border-radius: 50%;
background: #00f2fe;
box-shadow: 0 0 8px #00f2fe;
animation: recBlink 1.8s ease-in-out infinite;
}
.hud-timecode {
color: rgba(195, 175, 255, 0.65);
}
@keyframes recBlink {
0%, 100% { opacity: 1; }
50% { opacity: 0.25; }
}
.screen-backdrop {
position: absolute;
inset: -12px;
background-size: cover;
background-position: center;
filter: blur(14px) saturate(1.2) brightness(0.42);
transform: scale(1.06);
pointer-events: none;
}
.screen-vignette {
position: absolute;
inset: 0;
background:
radial-gradient(ellipse at center, transparent 35%, rgba(6, 9, 18, 0.72) 100%),
linear-gradient(90deg, rgba(8, 12, 24, 0.65) 0%, rgba(8, 12, 24, 0.35) 50%, rgba(8, 12, 24, 0.78) 100%);
pointer-events: none;
}
.screen-scanline {
position: absolute;
inset: 0;
background: linear-gradient(180deg, transparent 0%, rgba(180, 235, 255, 0.045) 50%, transparent 100%);
height: 40%;
pointer-events: none;
animation: holoScan 8s linear infinite;
}
.welcome-content {
position: relative;
z-index: 2;
width: 100%;
padding: 44px 42px;
display: flex;
flex-direction: column;
align-items: center;
text-align: center;
gap: 12px;
}
.welcome-title {
margin: 0;
font-size: 1.85rem;
font-weight: 700;
letter-spacing: 0.14em;
background: linear-gradient(90deg, #dff6ff 0%, #ffffff 50%, #cbb6ff 100%);
-webkit-background-clip: text;
background-clip: text;
-webkit-text-fill-color: transparent;
text-shadow: 0 0 28px rgba(145, 200, 255, 0.32);
}
.welcome-subtitle {
margin: 0;
max-width: 470px;
font-size: 0.9rem;
line-height: 1.55;
color: rgba(225, 236, 252, 0.78);
}
.screen-movie-layout {
position: relative;
z-index: 2;
width: 100%;
padding: 24px 30px;
display: flex;
align-items: center;
gap: 26px;
}
.screen-poster {
width: 136px;
height: 196px;
object-fit: cover;
border-radius: 8px;
flex-shrink: 0;
border: 1px solid rgba(205, 230, 255, 0.35);
box-shadow: 0 14px 32px rgba(0, 0, 0, 0.7);
}
.screen-movie-info {
flex: 1;
min-width: 0;
display: flex;
flex-direction: column;
gap: 9px;
}
.screen-kicker {
display: inline-flex;
align-items: center;
gap: 8px;
font-size: 10px;
font-weight: 700;
letter-spacing: 0.18em;
color: #9beeff;
text-transform: uppercase;
}
.kicker-dot {
width: 6px;
height: 6px;
border-radius: 50%;
background: #00f2fe;
box-shadow: 0 0 8px #00f2fe;
}
.kicker-year {
color: #cbb6ff;
}
.screen-movie-title {
margin: 0;
font-size: 1.45rem;
font-weight: 700;
line-height: 1.22;
color: #ffffff;
text-shadow: 0 2px 18px rgba(0, 0, 0, 0.65);
}
.screen-genres {
display: flex;
flex-wrap: wrap;
gap: 6px;
}
.genre-tag {
padding: 3px 10px;
border-radius: 999px;
font-size: 10px;
font-weight: 600;
letter-spacing: 0.06em;
text-transform: uppercase;
color: #e4f2ff;
background: rgba(255, 255, 255, 0.08);
border: 1px solid rgba(180, 205, 255, 0.24);
}
.screen-comment {
margin: 2px 0 4px;
font-size: 0.85rem;
line-height: 1.48;
color: rgba(232, 240, 252, 0.82);
display: -webkit-box;
-webkit-line-clamp: 3;
-webkit-box-orient: vertical;
overflow: hidden;
}
.screen-actions {
display: flex;
align-items: center;
gap: 10px;
margin-top: 6px;
}
.screen-btn-primary {
padding: 9px 18px;
border-radius: 999px;
background: linear-gradient(135deg, rgba(0, 242, 254, 0.24), rgba(155, 95, 255, 0.3));
border: 1px solid rgba(185, 210, 255, 0.48);
color: #ffffff;
font-size: 12px;
font-weight: 600;
letter-spacing: 0.05em;
cursor: pointer;
transition: all 0.25s ease;
}
.screen-btn-primary:hover {
background: linear-gradient(135deg, rgba(0, 242, 254, 0.38), rgba(165, 105, 255, 0.46));
border-color: #ffffff;
box-shadow: 0 0 22px rgba(145, 165, 255, 0.45);
transform: translateY(-1px);
}
.screen-btn-ghost {
padding: 9px 14px;
border-radius: 999px;
border: 1px solid rgba(165, 190, 255, 0.24);
color: rgba(225, 238, 255, 0.82);
font-size: 12px;
text-decoration: none;
transition: all 0.25s ease;
}
.screen-btn-ghost:hover {
border-color: rgba(195, 175, 255, 0.65);
color: #ffffff;
background: rgba(145, 130, 255, 0.14);
}
.holo-controls {
display: flex;
align-items: center;
gap: 12px;
margin-top: 16px;
}
.holo-nav-btn {
width: 28px;
height: 28px;
border-radius: 50%;
border: 1px solid rgba(145, 175, 255, 0.22);
background: rgba(12, 18, 34, 0.65);
color: rgba(230, 244, 255, 0.8);
font-size: 16px;
line-height: 1;
cursor: pointer;
transition: all 0.2s ease;
}
.holo-nav-btn:hover {
border-color: rgba(175, 155, 255, 0.7);
color: #ffffff;
}
.holo-dots {
display: flex;
align-items: center;
gap: 6px;
}
.holo-dot {
width: 6px;
height: 6px;
padding: 0;
border-radius: 999px;
border: none;
background: rgba(165, 185, 255, 0.26);
cursor: pointer;
transition: all 0.3s ease;
}
.holo-dot.is-active {
width: 18px;
background: linear-gradient(90deg, #00f2fe, #b48eff);
box-shadow: 0 0 10px rgba(120, 195, 255, 0.6);
}
@keyframes holoScan {
0% { transform: translateY(-100%); }
100% { transform: translateY(320%); }
}
.projector-boot-enter-active {
transition: opacity 1.6s ease 0.7s, transform 1.6s cubic-bezier(0.22, 1, 0.36, 1) 0.7s;
}
.projector-boot-enter-from {
opacity: 0;
transform: translateY(-50px) scale(0.8);
}
/* Мягкий кинематографичный crossfade с лёгким расфокусом при смене слайдов */
.holo-slide-enter-active {
    transition:
        opacity 0.95s cubic-bezier(0.22, 1, 0.36, 1),
        transform 0.95s cubic-bezier(0.22, 1, 0.36, 1),
        filter 0.85s ease;
}

.holo-slide-leave-active {
    transition:
        opacity 0.65s cubic-bezier(0.4, 0, 0.2, 1),
        transform 0.65s cubic-bezier(0.4, 0, 0.2, 1),
        filter 0.6s ease;
}

.holo-slide-enter-from {
    opacity: 0;
    transform: scale(0.975);
    filter: blur(6px);
}

.holo-slide-leave-to {
    opacity: 0;
    transform: scale(1.015);
    filter: blur(6px);
}

@media (max-width: 900px) {
.floating-prompts-layer {
display: none;
}
}


</style>