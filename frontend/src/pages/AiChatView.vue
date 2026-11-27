<template>
    <!-- Добавили слушатель движения мыши @mousemove -->
    <div class="ai-room-page" @mousemove="handleMouseMove" @wheel.prevent="handleWheel">
        <canvas ref="bgCanvasRef" class="ambient-bg-canvas" />

        <!-- ЦЕНТРАЛЬНАЯ ГОЛОГРАФИЧЕСКАЯ СФЕРА ИИ (БЕЗ ТЕКСТА) -->
        <div 
            ref="coreRef" 
            class="ai-core-container"
            :style="{
                transform: `translate(calc(-50% + ${coreOffset.x}px), calc(-50% + ${coreOffset.y}px)) rotateX(${coreRotation.x}deg) rotateY(${coreRotation.y}deg)`
            }"
        >
            <div class="ai-core-orbit">
                <div 
                    class="ai-core" 
                    :class="{ 'is-thinking': isAiLoading }"
                    :style="{ '--text-energy': textEnergy }"
                >
                    <canvas ref="coreCanvasRef" class="ai-core-canvas" width="280" height="280" />
                </div>
            </div>
        </div>

        <!-- СВЯЗУЮЩИЕ НИТИ МЕЖДУ ВЫБРАННЫМИ ЖАНРАМИ -->
        <svg class="genre-quantum-net" width="100%" height="100%">
            <defs>
                <!-- Плавный градиент, где точки цвета будут непрерывно скользить -->
                <linearGradient id="quantum-line-gradient" x1="0%" y1="0%" x2="100%" y2="0%">
                    <!-- Фоновый полупрозрачный неон по краям -->
                    <stop offset="0%" stop-color="rgba(0, 242, 254, 0.15)" />
                    
                    <!-- Светленькое ядро импульса с мягким шлейфом, которое будет двигаться -->
                    <stop offset="20%" stop-color="rgba(0, 242, 254, 0.4)">
                        <animate attributeName="offset" values="0; 0.7; 1" dur="4s" repeatCount="indefinite" />
                    </stop>
                    <stop offset="50%" stop-color="#ffffff"> <!-- Самая светлая точка пульса -->
                        <animate attributeName="offset" values="0.1; 0.8; 1" dur="4s" repeatCount="indefinite" />
                    </stop>
                    <stop offset="80%" stop-color="rgba(0, 242, 254, 0.4)">
                        <animate attributeName="offset" values="0.3; 0.9; 1" dur="4s" repeatCount="indefinite" />
                    </stop>

                    <stop offset="100%" stop-color="rgba(0, 242, 254, 0.15)" />
                </linearGradient>
            </defs>
            
            <!-- Тонкая, абсолютно статичная лазерная линия -->
            <line 
                v-for="(line, idx) in selectedLinesCoordinates" 
                :key="idx"
                :x1="line.x1" 
                :y1="line.y1" 
                :x2="line.x2" 
                :y2="line.y2"
                stroke="url(#quantum-line-gradient)"
                stroke-width="1.2"
                class="quantum-net-line"
            />
        </svg>


        <!-- ПРОСТРАНСТВО ПАРЯЩИХ НОД -->
        <div 
            v-for="(node, index) in activeNodes" 
            :key="index"
            ref="nodeRefs"
            class="ai-node"
            :class="[
                node.role === 'user' ? 'node-user' : 'node-assistant',
                { 'is-dragging': draggedNodeIndex === index, 'is-scrolling': isScrolling }
            ]"
            :style="{ 
                transform: `translate3d(calc(-50% + ${node.x}px), calc(-50% + ${node.y}px), ${node.z}px) scale(${node.scale})`,
                opacity: node.opacity,
                cursor: 'default'
            }"
        >
            <div class="node-glass">
                <span class="node-tag">{{ node.role === 'user' ? 'YOU' : 'AI_ASSISTANT' }}</span>
                <p class="node-content">{{ node.content }}</p>

                <div v-if="node.role === 'assistant' && node.recommendations?.length" class="movie-recommendations">
                    <button
                        v-for="(movie, index) in node.recommendations"
                        :key="`${movie.title ?? 'movie'}-${movie.year ?? 'year'}`"
                        type="button"
                        class="movie-recommendation"
                        :class="{ 'movie-recommendation--saved': isMovieSaved(movie) }"
                        :style="{ '--recommendation-delay': `${index * 90}ms` }"
                        draggable="true"
                        @dragstart="onMovieDragStart($event, movie)"
                        @dragend="onMovieDragEnd"
                        @click="handleRecommendationClick(movie)"
                    >
                        <span class="movie-recommendation__title">{{ normalizeRecommendationTitle(movie) || movie.title || movie.title_ru || 'Фильм' }}</span>
                        <span v-if="movie.year" class="movie-recommendation__year">{{ movie.year }}</span>
                    </button>
                </div>
            </div>
            <div class="node-anchor" />
        </div>


        <!-- ОБЛАКО ИНТЕРАКТИВНЫХ СФЕР-ЖАНРОВ (ТЕКСТ ВЫНЕСЕН НАРУЖУ) -->
        <div 
            v-for="(genre, index) in genreNodes" 
            :key="genre.id"
            class="genre-bubble"
            :class="{ 
                'genre-dragging': draggedGenreIndex === index,
                'genre-selected': selectedGenreIds.includes(genre.id) /* <-- УБРАЛИ .value */
            }"
            :style="{
                left: `calc(50% + ${genre.x}px)`,
                top: `calc(50% + ${genre.y}px)`,
                transform: `translate(-50%, -50%) scale(${genre.scale})`,
                opacity: genre.opacity,
                zIndex: draggedGenreIndex === index ? 99 : 4
            }"
            @mousedown="startGenreDrag($event, index)"
        >
            <!-- Этот блок крутится в 3D вместе со всеми нитями -->
            <div class="genre-glass">
                <span class="hud-ring-1" />
                <span class="hud-ring-2" />
            </div>

            <!-- ИСПРАВЛЕНО: Текст вынесен наружу, он больше никогда не будет вращаться! -->
            <span class="genre-text">{{ genre.name }}</span>
            
            <div class="genre-pulse-glow" />
        </div>



        <!-- СИСТЕМНАЯ СТРОКА ВВОДА -->
        <div class="ai-terminal-input-zone">
            <form @submit.prevent="handleSendMessage" class="ai-input-wrapper">
                <!-- Добавили метод @input="handleTypingResponse" для отслеживания набора -->
                <input 
                    v-model="userMessage"
                    type="text" 
                    placeholder="Запросить данные у ассистента..." 
                    class="ai-terminal-input"
                    :disabled="isAiLoading"
                    @input="handleTypingResponse"
                    required
                />
                <button type="submit" class="ai-send-btn" :disabled="isAiLoading || !userMessage.trim()">
                    <svg class="send-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <line x1="22" y1="2" x2="11" y2="13" />
                        <polygon points="22 2 15 22 11 13 2 9 22 2" />
                    </svg>
                </button>
            </form>
            <p v-if="aiError" class="ai-terminal-error">{{ aiError }}</p>
        </div>

        <FloatingMovieListButton ref="movieLibraryButtonRef" :show-on-routes="['/ai-chat']" />
    </div>
</template>



<script setup lang="ts">
import { ref, onMounted, onUnmounted, nextTick, computed } from 'vue';
import { chatApi } from '@/api/chatApi';
import FloatingMovieListButton from '@/components/FloatingMovieListButton.vue';
import { sendChatMessage, fetchGenresList, type ChatMessage, type RecommendedMovie } from '../services/aiService';
import { moviesApi } from '@/api/moviesApi';
import { useAuth } from '@/composables/useAuth';


const userMessage = ref('');
const isAiLoading = ref(false);
const aiError = ref('');
const chatHistory = ref<ChatMessage[]>([]);
const aiThinkingText = ref('');
const savedRecommendationKeys = ref<string[]>([]);

const normalizeRecommendationTitle = (movie: Partial<RecommendedMovie>) => {
    const raw = String(movie.title_ru || movie.title || '').trim();
    if (!raw) return '';

    const cleaned = raw
        .replace(/^(?:фильм|рекомендую|советую|посмотри|посмотрите|подборка)\s*[:\-]?\s*/i, '')
        .replace(/\s*[-–—:]\s*(?:это|подходит|для|если|когда|чтобы|лучше|советую|рекомендую|мне понравится|очень).*$/i, '')
        .replace(/\s*\|\s*.*$/, '')
        .replace(/\s+\((?:год|мелодрама|драма|комедия|триллер|ужасы|приключения|фантастика|криминал)\)$/i, '')
        .replace(/\s+/g, ' ')
        .trim();

    return cleaned || raw;
};

const normalizeRecommendationMovie = (movie: Partial<RecommendedMovie>) => ({
    ...movie,
    title_ru: normalizeRecommendationTitle(movie),
    title: normalizeRecommendationTitle(movie),
    comment: movie.comment || 'Рекомендация добавлена автоматически из ответа ИИ.',
});

const currentSessionId = ref<string | null>(null);
const CHAT_SESSION_STORAGE_KEY = 'movie-tracker-chat-session-id';

const getStoredSessionId = () => localStorage.getItem(CHAT_SESSION_STORAGE_KEY);
const setStoredSessionId = (sessionId: string | number | null) => {
    if (!sessionId) {
        localStorage.removeItem(CHAT_SESSION_STORAGE_KEY);
        return;
    }

    localStorage.setItem(CHAT_SESSION_STORAGE_KEY, String(sessionId));
};

const hydrateChatHistory = async (sessionId: string | number | null) => {
    if (!sessionId) return;

    const savedMessages: DbChatMessage[] = await fetchChatHistory(sessionId);

    if (!savedMessages || savedMessages.length === 0) {
        return;
    }

    const restoredMessages: ChatMessage[] = [];

    savedMessages.forEach((msg) => {
        const role: 'user' | 'assistant' = msg.role === 'user' ? 'user' : 'assistant';
        const normalizedMessage = { role, content: msg.content };
        restoredMessages.push(normalizedMessage);
        chatHistory.value.push(normalizedMessage);

        const index = activeNodes.value.length;
        const coords = generateNodeCoordinates(role, index);

        activeNodes.value.push({
            role,
            content: msg.content,
            recommendations: Array.isArray(msg.metaMovies) ? msg.metaMovies : [],
            x: coords.x,
            y: coords.y,
            z: coords.z,
            scale: coords.scale,
            opacity: coords.opacity,
        });
    });

    if (restoredMessages.length > 0) {
        await nextTick();
        setTimeout(() => updateNodesPositions(), 100);
    }
};

// Состояние для перетаскивания
const draggedNodeIndex = ref<number | null>(null);
const dragOffset = ref({ x: 0, y: 0 });
const isDragging = ref(false);

// Состояние скролла и перспективы
const scrollOffset = ref(0);

const isScrolling = ref(false);
let scrollEndTimer: number | undefined;

const handleWheel = (event: WheelEvent) => {
    // Нормализуем deltaY: пиксели / строки / страницы
    let delta = event.deltaY;
    if (event.deltaMode === 1) delta *= 16;
    else if (event.deltaMode === 2) delta *= window.innerHeight;

    // Стандартный чат:
    //   колесо вверх (deltaY < 0) → смотрим историю (ноды двигаются вниз)
    //   колесо вниз  (deltaY > 0) → возвращаемся к последним (ноды двигаются вверх)
    scrollOffset.value -= delta * 0.6;
    updateNodesPositions();

    // На время серии wheel-событий включаем «быструю» интерполяцию
    isScrolling.value = true;
    if (scrollEndTimer) window.clearTimeout(scrollEndTimer);
    scrollEndTimer = window.setTimeout(() => { isScrolling.value = false; }, 150);
};

interface SonarWave { id: number; }
const sonarWaves = ref<SonarWave[]>([]);
let waveIdCounter = 0;

interface LiveNode {
    role: 'user' | 'assistant';
    content: string;
    recommendations?: RecommendedMovie[];
    x: number;
    y: number;
    z: number;
    scale: number;
    opacity: number;
}
const activeNodes = ref<LiveNode[]>([]);
const { user } = useAuth();
const movieLibraryButtonRef = ref<{ addMovie: (movie: RecommendedMovie) => Promise<void> } | null>(null);

const coreRef = ref<HTMLElement | null>(null);
const nodeRefs = ref<HTMLElement[]>([]);

const coreCanvasRef = ref<HTMLCanvasElement | null>(null);

    const bgCanvasRef = ref<HTMLCanvasElement | null>(null);
let bgAnimationFrameId: number | null = null;
const mouseBgPos = { x: -9999, y: -9999 };

const startBgCanvasAnimation = () => {
    const canvas = bgCanvasRef.value;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const resizeBg = () => {
        canvas.width = window.innerWidth;
        canvas.height = window.innerHeight;
    };
    resizeBg();
    window.addEventListener('resize', resizeBg);

    // Создаём 45 живых частиц с разной глубиной, цветом и скоростью
    const particles = Array.from({ length: 45 }, (_, i) => {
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

        // 1. Два плавно дрейфующих световых пятна (глубокая космическая дымка)
        const neb1X = w * 0.22 + Math.sin(t * 0.7) * (w * 0.08);
        const neb1Y = h * 0.28 + Math.cos(t * 0.5) * (h * 0.08);
        const grad1 = ctx.createRadialGradient(neb1X, neb1Y, 0, neb1X, neb1Y, w * 0.42);
        grad1.addColorStop(0, 'rgba(0, 210, 255, 0.075)');
        grad1.addColorStop(0.5, 'rgba(30, 80, 180, 0.03)');
        grad1.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = grad1;
        ctx.fillRect(0, 0, w, h);

        const neb2X = w * 0.78 + Math.cos(t * 0.6) * (w * 0.09);
        const neb2Y = h * 0.72 + Math.sin(t * 0.8) * (h * 0.08);
        const grad2 = ctx.createRadialGradient(neb2X, neb2Y, 0, neb2X, neb2Y, w * 0.45);
        grad2.addColorStop(0, 'rgba(145, 80, 255, 0.08)');
        grad2.addColorStop(0.5, 'rgba(70, 40, 160, 0.03)');
        grad2.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = grad2;
        ctx.fillRect(0, 0, w, h);

        // 2. Обновляем и рисуем живые искры + тонкие связи между близкими частицами
        for (let i = 0; i < particles.length; i++) {
            const p = particles[i]!;
            p.phase += p.twinkleSpeed;
            p.x += p.vx + Math.sin(t + p.phase) * 0.15;
            p.y += p.vy;

            // Лёгкое мягкое отталкивание/притяжение от курсора мыши
            const dxMouse = mouseBgPos.x - p.x;
            const dyMouse = mouseBgPos.y - p.y;
            const distMouse = Math.hypot(dxMouse, dyMouse);
            if (distMouse < 180 && distMouse > 1) {
                const force = (180 - distMouse) / 180;
                p.x -= (dxMouse / distMouse) * force * 0.45;
                p.y -= (dyMouse / distMouse) * force * 0.45;
            }

            // Бесшовный возврат при выходе за границы экрана
            if (p.y < -20) { p.y = h + 20; p.x = Math.random() * w; }
            if (p.x < -20) p.x = w + 20;
            if (p.x > w + 20) p.x = -20;

            const twinkle = 0.45 + 0.55 * Math.sin(p.phase);
            const alpha = p.baseAlpha * twinkle;

            // Мягкий ореол вокруг искры
            const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.radius * 4.5);
            glow.addColorStop(0, `rgba(${p.color}, ${alpha})`);
            glow.addColorStop(1, `rgba(${p.color}, 0)`);
            ctx.fillStyle = glow;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.radius * 4.5, 0, Math.PI * 2);
            ctx.fill();

            // Яркая сердцевина искры
            ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.95})`;
            ctx.beginPath();
            ctx.arc(p.x, p.y, p.radius * 0.55, 0, Math.PI * 2);
            ctx.fill();

            // Едва заметные квантовые нити между соседними искрами (нейро-атмосфера)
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

let coreAnimationFrameId: number | null = null;

const startCoreCanvasAnimation = () => {
    const canvas = coreCanvasRef.value;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const size = canvas.width;
    const cx = size / 2;
    const cy = size / 2;
    const baseRadius = 64;
    let time = 0;
    let thinkingBlend = 0; // Плавный переход 0 -> 1 при размышлении ИИ

    const ribbons = [
        { freq: 2.1, speed: 0.014, phase: 0.0, amp: 24, tilt: -0.35, color1: 'rgba(0, 242, 254, 0.0)', color2: 'rgba(0, 242, 254, 0.85)', color3: 'rgba(130, 90, 255, 0.0)' },
        { freq: 1.7, speed: -0.011, phase: 1.4, amp: 28, tilt: 0.45,  color1: 'rgba(90, 120, 255, 0.0)', color2: 'rgba(175, 85, 255, 0.8)',  color3: 'rgba(0, 242, 254, 0.0)' },
        { freq: 2.5, speed: 0.017, phase: 2.8, amp: 20, tilt: 0.15,  color1: 'rgba(0, 200, 255, 0.0)', color2: 'rgba(220, 245, 255, 0.9)', color3: 'rgba(120, 80, 255, 0.0)' },
        { freq: 1.4, speed: -0.009, phase: 4.1, amp: 26, tilt: -0.6, color1: 'rgba(140, 70, 255, 0.0)', color2: 'rgba(95, 165, 255, 0.75)', color3: 'rgba(0, 242, 254, 0.0)' },
        { freq: 2.0, speed: 0.012, phase: 5.2, amp: 22, tilt: 0.75,  color1: 'rgba(0, 242, 254, 0.0)', color2: 'rgba(190, 110, 255, 0.7)', color3: 'rgba(0, 242, 254, 0.0)' },
    ];

    const render = () => {
        // Плавно интерполируем состояние размышлений, чтобы не было резких рывков
        const targetBlend = isAiLoading.value ? 1 : 0;
        thinkingBlend += (targetBlend - thinkingBlend) * 0.05;

        const speedMultiplier = 1 + thinkingBlend * 1.45 + textEnergy.value * 0.75;
        time += speedMultiplier;

        ctx.clearRect(0, 0, size, size);

        // В режиме размышлений дыхание становится чуть глубже и ритмичнее
        const breathAmp = 2.5 + thinkingBlend * 1.8;
        const breathFreq = 0.025 + thinkingBlend * 0.02;
        const breath = Math.sin(time * breathFreq) * breathAmp;
        const R = baseRadius + breath;

        // 1. Внешнее атмосферное свечение (в стиле сине-фиолетово-бирюзовой авроры)
                // 1. Более широкое и мягкое атмосферное свечение вокруг сферы
        const glowRadius = R * (2.05 + thinkingBlend * 0.45);
        const outerGlow = ctx.createRadialGradient(cx, cy, R * 0.55, cx, cy, glowRadius);
        outerGlow.addColorStop(0, `rgba(0, 242, 254, ${0.18 + thinkingBlend * 0.14})`);
        outerGlow.addColorStop(0.4, `rgba(140, 80, 255, ${0.1 + thinkingBlend * 0.14})`);
        outerGlow.addColorStop(0.75, `rgba(80, 140, 255, ${0.03 + thinkingBlend * 0.06})`);
        outerGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
        ctx.fillStyle = outerGlow;
        ctx.beginPath();
        ctx.arc(cx, cy, glowRadius, 0, Math.PI * 2);
        ctx.fill();

        // 1.5. Широкая мягкая плазменная корона и внутренний ореол (когда ИИ думает)
        if (thinkingBlend > 0.01) {
            ctx.save();
            ctx.globalCompositeOperation = 'screen';

            // А) Широкие дымчатые протуберанцы (волновые лепестки по краю сферы)
            const coronaLayers = 14;
            for (let c = 0; c < coronaLayers; c++) {
                const normC = c / (coronaLayers - 1); // 0 -> у самого края, 1 -> внешний край дымки
                const layerAlpha = Math.pow(1 - normC, 2.1) * 0.13 * thinkingBlend;
                if (layerAlpha < 0.004) continue;

                ctx.beginPath();
                const steps = 120;
                for (let s = 0; s <= steps; s++) {
                    const angle = (s / steps) * Math.PI * 2;
                    // Увеличили амплитуду волн для более широких и плавных лепестков
                    const wave1 = Math.sin(angle * 4 + time * 0.022 + normC * 0.9) * 9.5;
                    const wave2 = Math.cos(angle * 3 - time * 0.016 - normC * 0.6) * 8;
                    const wave3 = Math.sin(angle * 7 + time * 0.03) * 3.5;
                    const bulge = Math.max(0, wave1 + wave2 + wave3) * (0.45 + normC * 1.15) * thinkingBlend;

                    // Расширили внешний вылет дымки (normC * 14 вместо 5)
                    const rPoint = R - 1 + bulge + normC * 14;
                    const px = cx + Math.cos(angle) * rPoint;
                    const py = cy + Math.sin(angle) * rPoint;

                    if (s === 0) ctx.moveTo(px, py);
                    else ctx.lineTo(px, py);
                }
                ctx.closePath();

                const coronaGrad = ctx.createLinearGradient(cx - R * 1.3, cy - R * 1.3, cx + R * 1.3, cy + R * 1.3);
                coronaGrad.addColorStop(0, `rgba(145, 195, 255, ${layerAlpha})`);
                coronaGrad.addColorStop(0.5, `rgba(155, 115, 245, ${layerAlpha * 0.9})`);
                coronaGrad.addColorStop(1, `rgba(90, 215, 245, ${layerAlpha})`);

                ctx.strokeStyle = coronaGrad;
                ctx.lineWidth = 3.2;
                ctx.stroke();
            }

            // Б) Внутреннее светящееся кольцо-ядро (чуть шире и мягче)
            const innerRingR = R * 0.5;
            for (let r = 0; r < 8; r++) {
                const normR = (r - 3.5) / 3.5;
                const ringOffset = normR * 8;
                const ringAlpha = Math.pow(1 - Math.abs(normR), 1.6) * 0.12 * thinkingBlend;

                ctx.beginPath();
                const ringSteps = 80;
                for (let s = 0; s <= ringSteps; s++) {
                    const angle = (s / ringSteps) * Math.PI * 2;
                    const ripple = Math.sin(angle * 5 - time * 0.025 + r * 0.4) * 3 * thinkingBlend;
                    const rad = innerRingR + ringOffset + ripple;
                    const px = cx + Math.cos(angle) * rad;
                    const py = cy + Math.sin(angle) * rad;

                    if (s === 0) ctx.moveTo(px, py);
                    else ctx.lineTo(px, py);
                }
                ctx.closePath();
                ctx.strokeStyle = `rgba(135, 175, 255, ${ringAlpha})`;
                ctx.lineWidth = 2.8;
                ctx.stroke();
            }

            ctx.restore();
        }



        // 2. Обрезаем внутренности строго по контуру сферы
        ctx.save();
        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, Math.PI * 2);
        ctx.clip();

        // Глубокий полупрозрачный фон внутри шара
        const innerBg = ctx.createRadialGradient(cx - R * 0.25, cy - R * 0.25, R * 0.1, cx, cy, R);
        innerBg.addColorStop(0, `rgba(25, 55, 110, ${0.35 + thinkingBlend * 0.15})`);
        innerBg.addColorStop(0.7, 'rgba(10, 15, 35, 0.55)');
        innerBg.addColorStop(1, `rgba(0, 210, 255, ${0.22 + thinkingBlend * 0.18})`);
        ctx.fillStyle = innerBg;
        ctx.fillRect(cx - R, cy - R, R * 2, R * 2);

        ctx.globalCompositeOperation = 'screen';

        // 3. Широкие полупрозрачные шёлковые ленты с растушёвкой по краям
        ribbons.forEach((ribbon, idx) => {
            ctx.save();
            ctx.translate(cx, cy);
            ctx.rotate(ribbon.tilt + Math.sin(time * 0.008 + idx) * (0.2 + thinkingBlend * 0.12));

            const layers = 22;
            for (let l = 0; l < layers; l++) {
                const normLayer = (l - (layers - 1) / 2) / ((layers - 1) / 2);
                const layerOffset = normLayer * 34;
                const edgeFade = Math.pow(1 - Math.abs(normLayer), 2.2);
                const alpha = edgeFade * (0.22 + thinkingBlend * 0.06);

                if (alpha < 0.005) continue;

                ctx.beginPath();
                for (let x = -R - 10; x <= R + 10; x += 3) {
                    const normX = x / R;
                    const sphereEnvelope = Math.cos(Math.min(Math.PI / 2, Math.abs(normX) * (Math.PI / 2)));
                    const y =
                        Math.sin(normX * ribbon.freq * Math.PI + time * ribbon.speed + ribbon.phase + normLayer * 0.65) *
                        (ribbon.amp + thinkingBlend * 3) *
                        sphereEnvelope +
                        layerOffset * sphereEnvelope;

                    if (x === -R - 10) ctx.moveTo(x, y);
                    else ctx.lineTo(x, y);
                }

                const grad = ctx.createLinearGradient(-R, 0, R, 0);
                grad.addColorStop(0, ribbon.color1);
                grad.addColorStop(0.5, ribbon.color2);
                grad.addColorStop(1, ribbon.color3);

                const isRidge = Math.abs(normLayer) < 0.08;
                ctx.strokeStyle = grad;
                ctx.globalAlpha = isRidge ? (0.42 + thinkingBlend * 0.18) : alpha;
                ctx.lineWidth = isRidge ? 1.8 : 4.8;
                ctx.stroke();
            }

            ctx.restore();
        });

        // 4. Тонкий сетчатый меридиан на заднем плане (чуть ярче во время анализа)
        ctx.globalAlpha = 0.14 + thinkingBlend * 0.14;
        ctx.strokeStyle = '#6ad7ff';
        ctx.lineWidth = 0.7;
        for (let i = -2; i <= 2; i++) {
            const rx = Math.abs(Math.sin(time * 0.006 + i * 0.5)) * R * 0.85 + 8;
            ctx.beginPath();
            ctx.ellipse(cx, cy, rx, R, 0.3, 0, Math.PI * 2);
            ctx.stroke();
        }

        ctx.restore();

        // 5. Стеклянный контур-ободок сферы (эффект Френеля)
        const rimGrad = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
        rimGrad.addColorStop(0, `rgba(160, 245, 255, ${0.55 + thinkingBlend * 0.25})`);
        rimGrad.addColorStop(0.5, `rgba(155, 95, 255, ${0.25 + thinkingBlend * 0.35})`);
        rimGrad.addColorStop(1, `rgba(0, 242, 254, ${0.65 + thinkingBlend * 0.25})`);

        ctx.beginPath();
        ctx.arc(cx, cy, R, 0, Math.PI * 2);
        ctx.strokeStyle = rimGrad;
        ctx.lineWidth = 1.4 + thinkingBlend * 0.5;
        ctx.stroke();

        coreAnimationFrameId = requestAnimationFrame(render);
    };

    render();
};


// Реактивные переменные для слежения за мышью
const coreOffset = ref({ x: 0, y: 0 });
const coreRotation = ref({ x: 0, y: 0 });

// Энергетический отклик на ввод текста (от 0 до 1)
const textEnergy = ref(0);

// Состояние для сфер-жанров
interface GenreNode {
    id: number | string; // Реальный ID из Postgres
    name: string;
    x: number;       
    y: number;       
    startX: number;  
    startY: number;  
    scale: number;   
    opacity: number; 
}

interface DbChatMessage {
    role: 'user' | 'assistant';
    content: string;
    metaGenres?: Array<number | string> | null;
    metaMovies?: RecommendedMovie[] | null;
}

const draggedGenreIndex = ref<number | null>(null);
const genreDragOffset = ref({ x: 0, y: 0 });

// Изначально пустой массив — он ждет ответа от сервера
const genreNodes = ref<GenreNode[]>([]);

const selectedGenreIds = ref<Array<number | string>>([]);
const pendingGenreNames = ref<string[]>([]);
// Временное хранилище стартовых координат каждого жанра в группе в момент mousedown
const groupStartCoords = ref<Array<{ id: number | string; x: number; y: number }>>([]);

const hasMovedDuringDrag = ref(false);


let localGenreNodes: Array<{ id: number | string; x: number; y: number }> = [];
let localGroupStartCoords: Array<{ id: number | string; x: number; y: number }> = [];

// Временная переменная, чтобы зафиксировать, что именно мы тащим в рамках ТЕКУЩЕГО сеанса drag&drop
const currentDragIds = ref<Array<number | string>>([]);


const triggerSonarWave = () => {
    const id = waveIdCounter++;
    sonarWaves.value.push({ id });

    // Ровно через 1500 мс (время анимации в CSS) удаляем кольцо из DOM
    setTimeout(() => {
        sonarWaves.value = sonarWaves.value.filter(w => w.id !== id);
    }, 1500);
};

const onMovieDragStart = (event: DragEvent, movie: RecommendedMovie) => {
    if (!event.dataTransfer) return;

    const normalizedMovie = normalizeRecommendationMovie(movie);
    event.dataTransfer.setData('application/json', JSON.stringify(normalizedMovie));
    event.dataTransfer.setData('text/plain', normalizedMovie.title || normalizedMovie.title_ru || '');
    event.dataTransfer.effectAllowed = 'copy';
};

const onMovieDragEnd = (event: DragEvent) => {
    if (event.dataTransfer) {
        event.dataTransfer.clearData();
    }
};

const getRecommendationKey = (movie: RecommendedMovie) => `${normalizeRecommendationTitle(movie) || movie.title || movie.title_ru || 'Фильм'}-${movie.year ?? 'unknown'}`;

const isMovieSaved = (movie: RecommendedMovie) => savedRecommendationKeys.value.includes(getRecommendationKey(movie));

const handleRecommendationClick = async (movie: RecommendedMovie) => {
    if (!movieLibraryButtonRef.value) return;

    const normalizedMovie = normalizeRecommendationMovie(movie);
    await movieLibraryButtonRef.value.addMovie(normalizedMovie);

    const key = getRecommendationKey(normalizedMovie);
    if (!savedRecommendationKeys.value.includes(key)) {
        savedRecommendationKeys.value = [...savedRecommendationKeys.value, key];
        setTimeout(() => {
            savedRecommendationKeys.value = savedRecommendationKeys.value.filter(item => item !== key);
        }, 1800);
    }
};

const addMovieToLibrary = async (movie: RecommendedMovie) => {
    if (!user.value?.users_id) {
        aiError.value = 'Авторизуйтесь, чтобы добавлять фильмы в библиотеку';
        return;
    }

    const normalizedMovie = {
        users_id: user.value.users_id,
        title: normalizeRecommendationTitle(movie) || movie.title || movie.title_ru || '',
        year: Number(movie.year ?? 0) || undefined,
        link: movie.link || '',
        poster: movie.poster || '',
        comment: movie.comment || 'Добавлено из рекомендаций ИИ',
        genres_name: Array.isArray(movie.genres) ? movie.genres.join(', ') : '',
    };

    if (!normalizedMovie.title) {
        return;
    }

    try {
        await moviesApi.addMovie(normalizedMovie);
        if (movieLibraryButtonRef.value) {
            await movieLibraryButtonRef.value.addMovie(normalizedMovie as any);
        }
    } catch (error: any) {
        aiError.value = error?.message || 'Не удалось добавить фильм в библиотеку';
    }
};

// ============================================================
// API работы с чатом (согласовано с бэкендом)
// ============================================================

const createChatSession = async (userId: number, title: string) => {
    return await chatApi.createSession({ userId, title });
};

const fetchChatHistory = async (sessionId: string | number | null): Promise<DbChatMessage[]> => {
    if (!sessionId) throw new Error('sessionId не задан');

    return await chatApi.getHistory(sessionId);
};

const saveChatMessageToDb = async (
    sessionId: string | number | null,
    role: 'user' | 'assistant',
    content: string,
    options?: {
        genreIds?: Array<number | string>;
        movies?: RecommendedMovie[];
    },
) => {
    if (!sessionId) throw new Error('sessionId не задан');

    return await chatApi.saveMessage({
        sessionId,
        role,
        content,
        genreIds: options?.genreIds,
        movies: options?.movies,
    });
};

const initChatSession = async () => {
    try {
        const storedSessionId = getStoredSessionId();

        if (storedSessionId) {
            currentSessionId.value = storedSessionId;
            await hydrateChatHistory(storedSessionId);
            return;
        }

        const sessionData = await createChatSession(1, 'Сессия ИИ ' + new Date().toLocaleDateString());
        currentSessionId.value = String(sessionData.id);
        setStoredSessionId(currentSessionId.value);
        await hydrateChatHistory(currentSessionId.value);
    } catch (err) {
        console.error('Ошибка при инициализации истории чата:', err);
        aiError.value = 'Не удалось синхронизировать облако истории';
    }
};

const handleResize = () => updateNodesPositions();

onMounted(async () => {
    startCoreCanvasAnimation();
    startBgCanvasAnimation();
    window.addEventListener('resize', handleResize);
    try {
        // Запрашиваем реальные жанры из базы данных
        const genresData = await fetchGenresList();
        
        mapGenresToCloud(genresData);

        await initChatSession();

    } catch (err: any) {
        console.error(err);
        aiError.value = 'Не удалось синхронизировать облако жанров';
    }
});

onUnmounted(() => {
    window.removeEventListener('resize', handleResize);
    if (scrollEndTimer) window.clearTimeout(scrollEndTimer);
    if (coreAnimationFrameId) cancelAnimationFrame(coreAnimationFrameId);
    if (bgAnimationFrameId) cancelAnimationFrame(bgAnimationFrameId);

    // Чистим абсолютно все слушатели мыши и перетаскивания
    document.removeEventListener('mousemove', onDrag);
    document.removeEventListener('mouseup', stopDrag);
    document.removeEventListener('mousemove', onGenreDrag);
    document.removeEventListener('mouseup', stopGenreDrag);
});

const generateNodeCoordinates = (role: 'user' | 'assistant', index: number) => {
    const innerWidth = window.innerWidth;
    const innerHeight = window.innerHeight;
    const xOffset = Math.min(240, innerWidth * 0.18); 
    
    return {
        // Сразу задаем нужную сторону по X
        x: role === 'user' ? -xOffset : xOffset,
        // СТАРТ СНИЗУ: у самой зоны ввода (переводим в относительные координаты от центра)
        y: (innerHeight - 190) - innerHeight / 2, 
        z: 0,
        scale: 0.7,   // Начинаем с чуть уменьшенного размера (эффект масштабирования)
        opacity: 0    // Полностью прозрачные в первый миг
    };
};

// Генератор случайных параметров для фоновой кибер-пыли
const getRandomDustStyle = (n: number) => {
    // Делим частицы на "дальние" (мелкие, тусклые) и "ближние" (чуть крупнее, мягко размытые)
    const isNear = n % 4 === 0;
    const size = isNear ? 3 + (n % 2) : 1.2 + (n % 2) * 0.6;
    const left = (n * 3.7 + (n % 5) * 4) % 100;
    const duration = isNear ? 16 + (n % 7) : 22 + (n % 10);
    const delay = -((n * 1.9) % 18);
    const driftX = ((n % 2 === 0 ? 1 : -1) * (18 + (n % 25)));

    return {
        width: `${size}px`,
        height: `${size}px`,
        left: `${left}%`,
        filter: isNear ? 'blur(1px)' : 'none',
        '--drift-x': `${driftX}px`,
        '--max-opacity': isNear ? '0.32' : '0.18',
        animationDuration: `${duration}s, ${3 + (n % 4)}s`,
        animationDelay: `${delay}s, ${-(n % 3)}s`,
    };
};

// 1. Метод слежения за мышью (плавное смещение и наклон)
// Метод слежения за мышью с расчетом 3D-наклона и магнитной деформации
const handleMouseMove = (event: MouseEvent) => {
    mouseBgPos.x = event.clientX;
mouseBgPos.y = event.clientY;
    if (isAiLoading.value) return; 

    const { clientX, clientY } = event;
    const { innerWidth, innerHeight } = window;

    // Отклонение курсора от центра экрана (от -0.5 до 0.5)
    const deltaX = (clientX / innerWidth) - 0.5;
    const deltaY = (clientY / innerHeight) - 0.5;

    // Смещение контейнера сферы
    coreOffset.value = {
        x: deltaX * 30,
        y: deltaY * 30
    };

    // Наклон в 3D
    coreRotation.value = {
        x: -deltaY * 25,
        y: deltaX * 25
    };

    // ПЕРЕДАЕМ ДЕФОРМАЦИЮ В НАШУ СФЕРУ через CSS-переменные напрямую в DOM
    if (coreRef.value) {
        // Переводим отклонение в пиксели/проценты сжатия (макс 20px)
        const deformX = deltaX * 20;
        const deformY = deltaY * 20;
        
        const coreEl = coreRef.value.querySelector('.ai-core') as HTMLElement;
        if (coreEl) {
            coreEl.style.setProperty('--deform-x', `${deformX}px`);
            coreEl.style.setProperty('--deform-y', `${deformY}px`);
        }
    }
};


const handleSendMessage = async () => {
    // Внутри начала функции handleSendMessage добавьте сброс деформации:
        if (coreRef.value) {
            const coreEl = coreRef.value.querySelector('.ai-core') as HTMLElement;
            if (coreEl) {
                coreEl.style.setProperty('--deform-x', '0px');
                coreEl.style.setProperty('--deform-y', '0px');
            }
        }

    if (!userMessage.value.trim() || isAiLoading.value) return;

    const currentText = userMessage.value;

    const snapshotGenreNames = pendingGenreNames.value.length > 0
        ? [...pendingGenreNames.value]
        : genreNodes.value
            .filter(g => selectedGenreIds.value.some(id => id.toString() === g.id.toString()))
            .map(g => g.name);

    pendingGenreNames.value = [];

    aiError.value = '';
    isAiLoading.value = true;
    userMessage.value = '';
    aiThinkingText.value = '';

    // === ИСПРАВЛЕНИЕ: Сбрасываем заряд сферы прямо здесь ===
    textEnergy.value = 0;              // Сфера возвращается к базовому размеру
    coreOffset.value = { x: 0, y: 0 };  // Сфера центрируется во время размышлений
    coreRotation.value = { x: 0, y: 0 };
    // ======================================================

    // Сбрасываем старые рефы элементов перед рендерингом новых
    nodeRefs.value = [];

    const userIndex = activeNodes.value.length;
    const userCoords = generateNodeCoordinates('user', userIndex);
    activeNodes.value.push({
        role: 'user',
        content: currentText,
        x: userCoords.x,
        y: userCoords.y,
        z: userCoords.z, 
        scale: userCoords.scale,
        opacity: userCoords.opacity
    });

    await nextTick();
    setTimeout(() => {
    updateNodesPositions();
}, 50); 

    await nextTick();
        setTimeout(() => {
            updateNodesPositions();
        }, 50); 

        if (currentSessionId.value) {
            await saveChatMessageToDb(
                currentSessionId.value,
                'user',
                currentText,
                { genreIds: snapshotGenreNames }
            ).catch(err => console.error('Ошибка сохранения сообщения юзера:', err));
        }
    selectedGenreIds.value = []; 

    try {
        sonarWaves.value = [];

        // 1. Сначала получаем ответ и фильмы от ИИ
        const aiResponse = await sendChatMessage(
            currentText, 
            chatHistory.value, 
            (chunk) => { triggerSonarWave(); }, 
            currentSessionId.value
        );
        const aiReply = aiResponse.text;
        const recommendedMovies = Array.isArray(aiResponse.savedMovies) ? aiResponse.savedMovies : [];

        // 2. Обновляем локальную историю и добавляем ноду на экран
        chatHistory.value.push({ role: 'user', content: currentText });
        chatHistory.value.push({ role: 'assistant', content: aiReply });

        const aiIndex = activeNodes.value.length;
        const aiCoords = generateNodeCoordinates('assistant', aiIndex);
        activeNodes.value.push({
            role: 'assistant',
            content: aiReply,
            recommendations: recommendedMovies,
            x: aiCoords.x,
            y: aiCoords.y,
            z: aiCoords.z, 
            scale: aiCoords.scale,
            opacity: aiCoords.opacity
        });

        await nextTick();
        setTimeout(() => {
            updateNodesPositions();
        }, 50);

        // 3. И только теперь сохраняем ответ ассистента вместе с фильмами в БД
        if (currentSessionId.value) {
            await saveChatMessageToDb(
                currentSessionId.value, 
                'assistant', 
                aiReply,
                { movies: recommendedMovies }
            ).catch(err => console.error('Ошибка сохранения сообщения ИИ:', err));
        }

    } catch (err: any) {
        aiError.value = err.message || 'Сбой канала связи с ИИ';
        activeNodes.value.pop();
    } finally {
        isAiLoading.value = false;
    }

};

// 2. Метод отклика на ввод текста
const handleTypingResponse = () => {
    const length = userMessage.value.length;
    
    textEnergy.value = Math.min(length / 90, 1);
};

// Функция начала перетаскивания
const startDrag = (event: MouseEvent, index: number) => {
    const node = activeNodes.value[index];
    if (!node) return;
    
    draggedNodeIndex.value = index;
    isDragging.value = true;
    
    // Считаем смещение от курсора до позиции ноды (в экранных координатах)
    const nodeEl = nodeRefs.value[index];
    if (nodeEl) {
        const rect = nodeEl.getBoundingClientRect();
        dragOffset.value = {
            x: event.clientX - (rect.left + rect.width / 2),
            y: event.clientY - (rect.top + rect.height / 2)
        };
    }
    
    document.addEventListener('mousemove', onDrag);
    document.addEventListener('mouseup', stopDrag);
    event.preventDefault();
};

// Функция перемещения
const onDrag = (event: MouseEvent) => {
    if (draggedNodeIndex.value === null || !isDragging.value) return;
    
    const node = activeNodes.value[draggedNodeIndex.value];
    if (!node) return;
    
    // Обновляем X и Y в 3D-координатах
    node.x = event.clientX - window.innerWidth / 2 - dragOffset.value.x;
    node.y = event.clientY - window.innerHeight / 2 - dragOffset.value.y;
};

// Функция окончания перетаскивания
const stopDrag = () => {
    draggedNodeIndex.value = null;
    isDragging.value = false;
    
    // Удаляем слушатели
    document.removeEventListener('mousemove', onDrag);
    document.removeEventListener('mouseup', stopDrag);
};

// Обновляем позиции всех нод: две колонки + фиксированный шаг + затухание сверху + обход сферы
const updateNodesPositions = () => {
    const gap = 24; 
    const innerHeight = window.innerHeight;
    const innerWidth = window.innerWidth;
    
    const xOffset = Math.min(240, innerWidth * 0.18); 
    const bottomBase = innerHeight - 190; 

    const nodeHeights = activeNodes.value.map((_, i) => {
        const el = nodeRefs.value[i];
        return el ? el.offsetHeight : 90;
    });

    let totalChainHeight = 0;
    nodeHeights.forEach((h, i) => {
        totalChainHeight += h;
        if (i < activeNodes.value.length - 1) totalChainHeight += gap;
    });

    // Не даём уехать дальше, чем до первого сообщения у верхней границы
    const topMargin = innerHeight * 0.15;
    const maxScroll = Math.max(0, totalChainHeight - bottomBase + topMargin);
    scrollOffset.value = Math.max(0, Math.min(maxScroll, scrollOffset.value));

    let currentY = bottomBase + scrollOffset.value;

    for (let i = activeNodes.value.length - 1; i >= 0; i--) {
        const node = activeNodes.value[i];
        if (!node) continue;

        const h = nodeHeights[i] ?? 90;
        const yPosition = currentY - h;

         // --- ЛОГИКА УМЕНЬШЕНИЯ И БЛЕКЛОСТИ У ВЕРХНЕГО КРАЯ ---
        const fadeZoneTop = innerHeight * 0.35; 
        
        let opacity = 1;
        let scale = 1;
        let z = 0;

        if (yPosition < fadeZoneTop) {
            const overflow = fadeZoneTop - yPosition;
            const fadeProgress = Math.min(overflow / 400, 1);

            opacity = Math.max(0.07, 1 - fadeProgress * 0.9); 
            scale = Math.max(0.75, 1 - fadeProgress * 0.25);  
            z = -fadeProgress * 150;                         
        }

        // --- ОБНОВЛЕНО: ПЛАВНЫЙ 3D-ОБХОД СФЕРЫ БЕЗ ПОТЕРИ ЧИТАЕМОСТИ ---
        const nodeCenterY = yPosition + h / 2;
        const screenCenterY = innerHeight / 2;
        const distanceToCore = Math.abs(nodeCenterY - screenCenterY);

        // Если карточка находится в зоне сферы (в радиусе 180px по вертикали)
        if (distanceToCore < 180) {
            const coreProgress = (180 - distanceToCore) / 180;
            
            // 1. Оставляем прозрачность высокой (минимум 85%), чтобы текст идеально читался
            opacity = Math.min(opacity, Math.max(0.85, 1 - coreProgress * 0.15));
            
            // 2. Слегка уменьшаем карточку (до 90% от исходного размера)
            scale = Math.min(scale, Math.max(0.9, 1 - coreProgress * 0.1));
            
            // 3. Сдвигаем ее вглубь экрана по оси Z, чтобы она визуально пролетала ПОЗАДИ сферы
            z = Math.min(z, -coreProgress * 80);
        }

        // --- ПРИМЕНЕНИЕ КООРДИНАТ ДЛЯ ДВУХ РЯДОВ ---
        if (node.role === 'user') {
            node.x = -xOffset;
        } else {
            node.x = xOffset;
        }

        node.y = yPosition + h / 2 - innerHeight / 2;
        node.z = z;
        node.scale = scale;
        node.opacity = opacity;

        currentY = yPosition - gap;
    }
};


// Автоматический расчет координат: ЗАМКНУТЫЙ КОНТУР
const selectedLinesCoordinates = computed(() => {
    if (selectedGenreIds.value.length < 2) return [];

    const lines = [];
    const halfWidth = window.innerWidth / 2;
    const halfHeight = window.innerHeight / 2;

    const orderedSelectedNodes: GenreNode[] = [];
    selectedGenreIds.value.forEach(id => {
        const foundNode = genreNodes.value.find(node => node.id?.toString() === id?.toString());
        if (foundNode) orderedSelectedNodes.push(foundNode);
    });

    // Соединяем последовательно
    for (let i = 0; i < orderedSelectedNodes.length - 1; i++) {
        const current = orderedSelectedNodes[i];
        const next = orderedSelectedNodes[i + 1];
        if (current && next) {
            lines.push({
                x1: halfWidth + current.x, y1: halfHeight + current.y,
                x2: halfWidth + next.x, y2: halfHeight + next.y
            });
        }
    }

    // ЗАМЫКАЕМ ЦЕПЬ: Соединяем самую последнюю сферу с самой первой
    if (orderedSelectedNodes.length > 2) {
        const first = orderedSelectedNodes[0];
        const last = orderedSelectedNodes[orderedSelectedNodes.length - 1];
        if (first && last) {
            lines.push({
                x1: halfWidth + last.x, y1: halfHeight + last.y,
                x2: halfWidth + first.x, y2: halfHeight + first.y
            });
        }
    }

    return lines;
});

// 1. НАЧАЛО ДРАГА
const startGenreDrag = (event: MouseEvent, index: number) => {
    if (isAiLoading.value) return; 

    const genre = genreNodes.value[index];
    if (!genre) return;
    
    draggedGenreIndex.value = index;
    hasMovedDuringDrag.value = false;

    // Считаем offset от центра
    const mouseXFromCenter = event.clientX - window.innerWidth / 2;
    const mouseYFromCenter = event.clientY - window.innerHeight / 2;
    genreDragOffset.value = {
        x: mouseXFromCenter - genre.x,
        y: mouseYFromCenter - genre.y
    };

    // Фиксируем, ЧТО именно мы сейчас будем двигать, если мышка поползет
    if (selectedGenreIds.value.includes(genre.id)) {
        // Если схватились за уже выделенный кликом элемент — тащим всю накликанную группу
        currentDragIds.value = [...selectedGenreIds.value];
    } else {
        // Если элемент не был выделен — тащим ТОЛЬКО его одного в режиме preview
        currentDragIds.value = [genre.id];
    }

    // Создаем нереактивные копии для расчетов (защита от прыжков)
    localGenreNodes = genreNodes.value.map(g => ({ id: g.id, x: g.x, y: g.y }));
    localGroupStartCoords = genreNodes.value.map(g => ({ id: g.id, x: g.x, y: g.y }));

    document.addEventListener('mousemove', onGenreDrag);
    document.addEventListener('mouseup', stopGenreDrag);
    event.preventDefault();
};

// 2. ПРОЦЕСС ДВИЖЕНИЯ МЫШИ
const onGenreDrag = (event: MouseEvent) => {
    if (draggedGenreIndex.value === null) return;
    
    const leaderGenre = localGenreNodes[draggedGenreIndex.value];
    if (!leaderGenre) return;

    const mouseXFromCenter = event.clientX - window.innerWidth / 2;
    const mouseYFromCenter = event.clientY - window.innerHeight / 2;

    const targetLeaderX = mouseXFromCenter - genreDragOffset.value.x;
    const targetLeaderY = mouseYFromCenter - genreDragOffset.value.y;

    const leaderStart = localGroupStartCoords.find(g => g.id === leaderGenre.id);
    if (!leaderStart) return;

    const moveDistance = Math.sqrt(
        Math.pow(targetLeaderX - leaderStart.x, 2) + 
        Math.pow(targetLeaderY - leaderStart.y, 2)
    );

    // Если это просто клик на месте (микро-сдвиг менее 5px) — не считаем это драгом
    if (moveDistance < 5 && !hasMovedDuringDrag.value) return;
    
    // Как только сдвинулись сильнее — включается режим честного перетаскивания
    hasMovedDuringDrag.value = true;

    const deltaX = targetLeaderX - leaderStart.x;
    const deltaY = targetLeaderY - leaderStart.y;

    let maxEnergy = 0;

    localGenreNodes.forEach((localNode, idx) => {
        const targetNode = genreNodes.value[idx];
        if (!targetNode) return;

        // Двигаем ТОЛЬКО те ID, которые определились при mousedown в currentDragIds
        if (currentDragIds.value.includes(localNode.id)) {
            const startPos = localGroupStartCoords.find(g => g.id === localNode.id);
            if (startPos) {
                localNode.x = startPos.x + deltaX;
                localNode.y = startPos.y + deltaY;
            }

            const coreTargetY = -110; 
            const distanceToCore = Math.sqrt(localNode.x * localNode.x + (localNode.y - coreTargetY) * (localNode.y - coreTargetY));

            if (distanceToCore < 150) {
                const pullProgress = (150 - distanceToCore) / 150;
                targetNode.scale = Math.max(0.6, 1 - pullProgress * 0.3); 
                targetNode.opacity = Math.max(0.4, 1 - pullProgress * 0.5); 
                maxEnergy = Math.max(maxEnergy, pullProgress * 0.7); 
            } else {
                targetNode.scale = 1.05; 
                targetNode.opacity = 1;
            }

            // Применяем изменения координат
            targetNode.x = localNode.x;
            targetNode.y = localNode.y;
        }
    });

    textEnergy.value = maxEnergy;
};

// 3. КОНЕЦ ДРАГА / КЛИК
const stopGenreDrag = () => {
    if (draggedGenreIndex.value === null) return;
    
    const leaderGenre = genreNodes.value[draggedGenreIndex.value];
    
    document.removeEventListener('mousemove', onGenreDrag);
    document.removeEventListener('mouseup', stopGenreDrag);

    // ОПРЕДЕЛЯЕМ: ЭТО БЫЛ ПРОСТО КЛИК (БЕЗ ДВИЖЕНИЯ)
    if (!hasMovedDuringDrag.value && leaderGenre) {

        const isAlreadySelected = selectedGenreIds.value.some(id => id.toString() === leaderGenre.id.toString());

        if (isAlreadySelected) {
            // Удаляем элемент, бережно сравнивая строки
            selectedGenreIds.value = selectedGenreIds.value.filter(id => id.toString() !== leaderGenre.id.toString());
        } else {
            // Добавляем чистый ID
            selectedGenreIds.value.push(leaderGenre.id);
        }
        
        // Сбрасываем временные состояния и выходим
        draggedGenreIndex.value = null;
        currentDragIds.value = [];
        localGenreNodes = [];
        localGroupStartCoords = [];
        return;
    }

    // ЕСЛИ ЭТО БЫЛО РЕАЛЬНОЕ ПЕРЕТАСКИВАНИЕ
    // Засасываем в воронку ИИ только те элементы, которые реально перетаскивались (currentDragIds)
    const draggedGenres = genreNodes.value.filter(g => currentDragIds.value.includes(g.id));
    const coreTargetY = -110;

    const distanceToCore = leaderGenre 
        ? Math.sqrt(leaderGenre.x * leaderGenre.x + (leaderGenre.y - coreTargetY) * (leaderGenre.y - coreTargetY))
        : 999;

    // Если дотащили до центральной сферы ИИ (ближе 85px)
    if (distanceToCore < 85 && draggedGenres.length > 0) {
        const genreNamesList = draggedGenres.map(g => g.name);
        const genreNames = genreNamesList.join(', ');

        draggedGenres.forEach(genre => {
            genre.scale = 0;
            genre.opacity = 0;
        });

        // Запоминаем массив строк с названиями жанров перед отправкой сообщения
        pendingGenreNames.value = genreNamesList;
        userMessage.value = `Подбери лучший фильм с жанрами: ${genreNames}`;
        handleSendMessage();
        
        selectedGenreIds.value = []; 

        setTimeout(() => {
            draggedGenres.forEach(genre => animateGenreReturn(genre));

        }, 2000);
    } else {
        // Если бросили в случайном месте — просто плавно возвращаем обратно на свои исходные орбиты
        draggedGenres.forEach(genre => animateGenreReturn(genre));
    }

    // Полная очистка стейта драга
    draggedGenreIndex.value = null;
    currentDragIds.value = [];
    localGenreNodes = [];
    localGroupStartCoords = [];
    textEnergy.value = 0;
};




// Утилита для красивого тригонометрического возврата сферы на место
const animateGenreReturn = (genre: GenreNode) => {
    genre.scale = 1;
    genre.opacity = 0.7;
    genre.x = genre.startX;
    genre.y = genre.startY;
};

const mapGenresToCloud = (genres: Array<{ id: number | string; name: string }>) => {
    const innerWidth = window.innerWidth;
    
    // СДВИГАЕМ ЕЩЕ ЧУТЬ ПРАВЕЕ: 
    // Увеличили отступ от левого края с 200 до 250 пикселей.
    const cloudCenterX = (-innerWidth / 2) + 250;
    
    // Высота остается прежней — в верхней левой части
    const cloudCenterY = -220;

    // Компактные шаги между сферами
    const stepX = 125;
    const stepY = 115;

    // Количество колонок
    const columnsCount = 3;

    genreNodes.value = genres.map((genreObj, index) => {
        const col = index % columnsCount;
        const row = Math.floor(index / columnsCount);

        // Расчет базовых координат
        let finalX = cloudCenterX + (col - (columnsCount - 1) / 2) * stepX;
        let finalY = cloudCenterY + (row - 1) * stepY;

        // Эффект Sci-Fi смещения (шахматный порядок)
        if (row % 2 === 0) {
            finalX += 35; 
        } else {
            finalX -= 20; 
        }
        
        finalY += (col % 2 === 0 ? 10 : -10);

        return {
            id: genreObj.id,
            name: genreObj.name,
            x: finalX,
            y: finalY,
            startX: finalX,
            startY: finalY,
            scale: 1,
            opacity: 0.8
        };
    });
};


</script>

<style scoped>
@property --photon-angle {
    syntax: '<angle>';
    initial-value: 0deg;
    inherits: false;
}

/* ============================================================
   ГЛАВНЫЙ ЭКРАН AI-КОМНАТЫ
   ============================================================ */
.ai-room-page {
    width: 100%;
    height: 100vh;
    background: #0d0d0d;
    position: relative;
    overflow: hidden;
    font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}

/* ============================================================
   ЦЕНТРАЛЬНАЯ ГОЛОГРАФИЧЕСКАЯ СФЕРА ИИ (РЕАЛИСТИЧНОЕ ЯДРО)
   ============================================================ */
.ai-core-container {
    position: absolute;
    top: calc(50% - 110px);
    left: 50%;
    z-index: 5;
    display: flex;
    flex-direction: column;
    align-items: center;
    gap: 20px;
    transform-style: preserve-3d;
    transition: transform 0.65s cubic-bezier(0.22, 1, 0.36, 1);
    will-change: transform;
}

.ai-core-orbit {
    width: 130px;
    height: 130px;
    display: flex;
    align-items: center;
    justify-content: center;
    transform-style: preserve-3d;
    animation: coreIdleDrift 11s ease-in-out infinite;
    will-change: transform;
}

.ai-core {
    width: 140px;
    height: 140px;
    position: relative;
    display: flex;
    align-items: center;
    justify-content: center;
    scale: calc(1 + var(--text-energy, 0) * 0.35);
    transition: scale 0.6s cubic-bezier(0.22, 1, 0.36, 1);
    z-index: 3;
}

.ai-core-canvas {
    width: 280px;
    height: 280px;
    pointer-events: none;
    display: block;
}

/* Объёмное атмосферное гало вокруг сферы */
.core-plasma-3 {
    position: absolute;
    inset: -140px;
    border-radius: 50%;
    background: radial-gradient(
        circle at center,
        rgba(0, 242, 254, 0.28) 0%,
        rgba(0, 200, 235, 0.08) 40%,
        transparent 70%
    );
    filter: blur(55px);
    mix-blend-mode: screen;
    z-index: 1;
    pointer-events: none;
    translate: calc(var(--deform-x, 0px) * 0.9) calc(var(--deform-y, 0px) * 0.9);
    animation: auraPulse 7s ease-in-out infinite alternate;
    transition: translate 0.6s cubic-bezier(0.22, 1, 0.36, 1), filter 1s ease, background 1s ease;
}

/* ============================================================
   РЕЖИМ РАЗМЫШЛЕНИЙ ИИ (ПЛАВНЫЙ ПЕРЕХОД БЕЗ СКАЧКОВ)
   ============================================================ */
.ai-core.is-thinking .core-glass-shell {
    box-shadow: none;
    background: radial-gradient(
        circle at 50% 50%,
        rgba(255, 255, 255, 0.18) 0%,
        rgba(255, 255, 255, 0.05) 48%,
        transparent 74%
    );
}

.ai-core.is-thinking .core-plasma-3 {
    filter: blur(75px) brightness(0.85);
    background: radial-gradient(
        circle at center,
        rgba(220, 245, 255, 0.2) 0%,
        rgba(255, 255, 255, 0.05) 55%,
        transparent 80%
    );
}

.ai-core.is-thinking .core-plasma-1 {
    background: radial-gradient(
        circle at 35% 35%,
        rgba(255, 255, 255, 0.24) 0%,
        rgba(220, 245, 255, 0.08) 50%,
        transparent 75%
    );
}

.ai-core.is-thinking .core-plasma-2 {
    background: radial-gradient(
        circle at 68% 62%,
        rgba(255, 255, 255, 0.18) 0%,
        rgba(255, 255, 255, 0.05) 45%,
        transparent 74%
    );
}

.ai-core.is-thinking .core-nucleus {
    animation: nucleusThinking 1.8s ease-in-out infinite alternate;
    box-shadow:
        0 0 24px rgba(255, 255, 255, 0.95),
        0 0 48px rgba(200, 245, 255, 0.45);
}


/* ============================================================
   ПАРЯЩИЕ НОДЫ-ГОЛОГРАММЫ (СООБЩЕНИЯ)
   ============================================================ */
.nodes-space {
    position: absolute;
    inset: 0;
    z-index: 3;
    perspective: 1200px;
    perspective-origin: 50% 50%;
    transform-style: preserve-3d;
}

.ai-node {
    position: absolute;
    width: 320px; 
    pointer-events: auto;
    left: 50%;
    top: 50%;
    transform-style: preserve-3d;
    transform-origin: center center;
    user-select: none;
    -webkit-user-select: none;
    will-change: transform, opacity;
    cursor: grab;
}

.ai-node:active { cursor: grabbing; }

.ai-node[style*="opacity: 0.0"], 
.ai-node[style*="opacity: 0.1"] {
    pointer-events: none;
}

.ai-node:not(.is-dragging) {
    transition: transform 0.6s cubic-bezier(0.25, 0.8, 0.25, 1), opacity 0.5s ease-out;
}

.ai-node.is-scrolling {
    transition: opacity 0.1s linear;
}

.ai-node.is-dragging { z-index: 100; }

.ai-node.is-dragging .node-glass {
    transform: scale(1.05);
    box-shadow: 0 25px 50px rgba(0, 0, 0, 0.6), 0 0 30px rgba(0, 242, 254, 0.3);
}

.node-glass {
    padding: 16px 20px;
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    border-radius: 14px;
    transition: all 0.4s cubic-bezier(0.16, 1, 0.3, 1);
    box-shadow: 0 15px 35px rgba(0, 0, 0, 0.4);
}

.node-user .node-glass {
    border: 1px solid rgba(255, 255, 255, 0.1);
    border-left: 3px solid rgba(255, 255, 255, 0.4);
    background: rgba(15, 20, 25, 0.75);
    text-align: left;
}

.node-user:hover .node-glass {
    border-color: rgba(255, 255, 255, 0.4);
    border-left-color: rgba(255, 255, 255, 0.8);
    box-shadow: 0 15px 35px rgba(0, 0, 0, 0.4), 0 0 20px rgba(255, 255, 255, 0.08);
}

.node-assistant .node-glass {
    border: 1px solid rgba(0, 242, 254, 0.12);
    border-left: 3px solid rgba(0, 242, 254, 0.6);
    background: rgba(6, 12, 18, 0.75);
    text-align: left;
}

.node-assistant:hover .node-glass {
    border-color: rgba(0, 242, 254, 0.5);
    border-left-color: #00f2fe;
    box-shadow: 0 15px 35px rgba(0, 0, 0, 0.4), 0 0 25px rgba(0, 242, 254, 0.12);
}

.node-tag {
    font-size: 9px;
    font-weight: 700;
    letter-spacing: 1.5px;
    display: block;
    margin-bottom: 8px;
}
.node-user .node-tag { color: rgba(255, 255, 255, 0.35); }
.node-assistant .node-tag { color: rgba(0, 242, 254, 0.6); }

.node-content {
    color: #e2eaf0;
    font-size: 13.5px;
    line-height: 1.5;
    margin: 0 0 12px;
    word-break: break-word;
}

.movie-recommendations {
   display: flex;
   flex-wrap: wrap;
   gap: 8px;
   margin-top: 10px;
   padding-top: 6px;
   border-top: 1px solid rgba(0, 242, 254, 0.08);
}

.movie-recommendation {
   position: relative;
   display: inline-flex;
   align-items: center;
   justify-content: center;
   gap: 8px;
   padding: 8px 12px;
   border: 1px solid rgba(0, 242, 254, 0.2);
   border-radius: 999px;
   background: linear-gradient(135deg, rgba(12, 18, 25, 0.7), rgba(10, 14, 18, 0.9));
   color: #edf9ff;
   box-shadow: 0 0 0 rgba(0, 242, 254, 0.14), inset 0 0 10px rgba(255, 255, 255, 0.02);
   cursor: pointer;
   transition: transform 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease, background 0.2s ease;
   overflow: hidden;
   opacity: 0;
   transform: translateY(8px) scale(0.96);
   animation: recommendationReveal 0.55s ease forwards;
   animation-delay: var(--recommendation-delay, 0ms);
   max-width: 100%;
}

.movie-recommendation::before {
   content: '';
   position: absolute;
   inset: 0;
   background: linear-gradient(120deg, transparent 20%, rgba(255, 255, 255, 0.22) 50%, transparent 80%);
   transform: translateX(-110%);
   transition: transform 0.6s ease;
}

.movie-recommendation:hover {
   transform: translateY(-1px);
   border-color: rgba(0, 242, 254, 0.65);
   box-shadow: 0 0 18px rgba(0, 242, 254, 0.18), inset 0 0 16px rgba(255, 255, 255, 0.05);
}

.movie-recommendation:hover::before {
   transform: translateX(110%);
}

.movie-recommendation:active {
   transform: scale(0.98);
}

.movie-recommendation__title {
   font-size: 11px;
   font-weight: 700;
   letter-spacing: 0.04em;
   text-transform: uppercase;
   white-space: nowrap;
   overflow: hidden;
   text-overflow: ellipsis;
   max-width: 100%;
}

.movie-recommendation__year {
   font-size: 10px;
   color: rgba(0, 242, 254, 0.85);
   font-weight: 700;
   letter-spacing: 0.08em;
   flex-shrink: 0;
}

.movie-recommendation--saved {
   border-color: rgba(105, 255, 212, 0.9);
   background: linear-gradient(135deg, rgba(18, 40, 36, 0.9), rgba(10, 18, 22, 0.95));
   box-shadow: 0 0 18px rgba(105, 255, 212, 0.22), inset 0 0 16px rgba(105, 255, 212, 0.08);
   animation: recommendationSavedPulse 0.9s ease;
}

.movie-recommendation--saved .movie-recommendation__year {
   color: rgba(105, 255, 212, 1);
}

@keyframes recommendationSavedPulse {
   0% {
       transform: scale(1);
       box-shadow: 0 0 0 rgba(105, 255, 212, 0);
   }
   35% {
       transform: scale(1.04);
       box-shadow: 0 0 22px rgba(105, 255, 212, 0.42);
   }
   100% {
       transform: scale(1);
       box-shadow: 0 0 0 rgba(105, 255, 212, 0);
   }
}

@keyframes recommendationReveal {
   0% {
       opacity: 0;
       transform: translateY(8px) scale(0.96);
   }
   100% {
       opacity: 1;
       transform: translateY(0) scale(1);
   }
}

/* ============================================================
   БЛОКИРОВКА ПРЫЖКОВ МАСШТАБА ПРИ ПЕРЕТАСКИВАНИИ (ДРАГЕ)
   ============================================================ */

/* Когда сфера в руке, мы полностью замораживаем её текущее состояние анимации покачивания, 
   чтобы она не прыгала вверх/вниз при клике */
.genre-dragging {
    animation-play-state: paused !important;
    transition: none !important;
}

/* Фиксируем масштаб колец во время драга */
.genre-dragging .genre-glass {
    animation-play-state: paused !important;
    transform: scale(0.92) !important;
}

/* Фиксируем масштаб текста во время драга */
.genre-dragging .genre-text {
    transform: translate(-50%, -50%) scale(1.15) !important;
    transition: none !important;
}

/* КРИТИЧЕСКИЙ ФИКС: Отключаем реакцию на мышь у всех вложенных элементов во время перетаскивания.
   Курсор больше не будет "терять" саму сферу при наведении на текст, из-за чего происходил отскок. */
.genre-dragging * {
    pointer-events: none !important;
}



/* ============================================================
   ТЕРМИНАЛЬНАЯ СТРОКА ВВОДА СООБЩЕНИЙ
   ============================================================ */
.ai-terminal-input-zone {
    position: absolute;
    bottom: 95px; 
    left: 50%;
    transform: translateX(-50%);
    width: 100%;
    max-width: 580px;
    padding: 0 20px;
    z-index: 10;
}

.ai-input-wrapper {
    display: flex;
    background: rgba(6, 9, 10, 0.7);
    backdrop-filter: blur(12px);
    -webkit-backdrop-filter: blur(12px);
    border: 1px solid rgba(0, 242, 254, 0.15);
    border-radius: 30px; 
    padding: 6px 6px 6px 20px;
    align-items: center;
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5);
    transition: all 0.4s ease;
}

.ai-input-wrapper:focus-within {
    border-color: rgba(0, 242, 254, 0.5);
    box-shadow: 0 10px 30px rgba(0, 0, 0, 0.5), 0 0 20px rgba(0, 242, 254, 0.12);
}

.ai-terminal-input {
    flex: 1;
    background: transparent;
    border: none;
    outline: none;
    color: #ffffff;
    font-size: 14px;
    padding: 10px 0;
}
.ai-terminal-input::placeholder { color: rgba(255, 255, 255, 0.25); }

.ai-send-btn {
    width: 40px;
    height: 40px;
    border-radius: 50%;
    background: linear-gradient(135deg, rgba(0, 242, 254, 0.2), rgba(6, 9, 10, 0.8));
    border: 1px solid rgba(0, 242, 254, 0.3);
    color: #00f2fe;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: all 0.3s ease;
}

.ai-send-btn:hover:not(:disabled) {
    background: rgba(0, 242, 254, 0.25);
    box-shadow: 0 0 15px rgba(0, 242, 254, 0.4);
    color: #ffffff;
}

.ai-send-btn:disabled {
    opacity: 0.3;
    cursor: not-allowed;
    border-color: rgba(255, 255, 255, 0.05);
    color: rgba(255, 255, 255, 0.2);
}

.send-icon { 
    width: 16px; 
    height: 16px; 
}

.ai-terminal-error { 
    color: #ff6b6b; 
    font-size: 12px; 
    text-align: center; 
    margin-top: 10px; 
}

/* ============================================================РАДИАЛЬНЫЕ КОЛЬЦА СОНАРА (ЭХО-ЭФФЕКТ)============================================================ */

.sonar-waves-container {
    position: absolute;
    width: 100px;
    height: 100px;
    display: flex;
    align-items: center;
    justify-content: center;
    pointer-events: none;
    z-index: 2;
}

.sonar-wave {
    position: absolute;
    width: 100%;
    height: 100%;
    border-radius: 50%;
    border: 1.5px solid rgba(0, 242, 254, 0.45);
    box-shadow: 0 0 15px rgba(0, 242, 254, 0.2), inset 0 0 10px rgba(0, 242, 254, 0.1);
    animation: sonarExpand 1.5s cubic-bezier(0.1, 0.8, 0.25, 1) forwards;
    will-change: transform, opacity, filter;
    transition: border-color 0.8s ease-in-out, box-shadow 0.8s ease-in-out;
}

.ai-core-container:has(.is-thinking) .sonar-wave {
    border-color: rgba(255, 255, 255, 0.35);
    box-shadow: 0 0 15px rgba(255, 255, 255, 0.15), inset 0 0 10px rgba(255, 255, 255, 0.05);
}
    
/* ============================================================KINETIC QUANTUM NET-SPHERE (ГЛАДКОЕ Sci-Fi СТЕКЛО)============================================================ */

.genre-bubble {
    position: absolute;
    width: 120px;
    height: 120px;
    display: flex;
    align-items: center;
    justify-content: center;
    user-select: none;
    -webkit-user-select: none;
    /* КРИТИЧЕСКИЙ ФИКС: Убираем transition для left и top, чтобы элемент не отставал и не прыгал */
    transition: transform 0.5s cubic-bezier(0.25, 0.8, 0.25, 1), opacity 0.4s ease;
}

.genre-bubble:not(.genre-dragging) {
    /* Оставляем только плавность для масштаба и прозрачности в покое */
    transition: transform 0.5s cubic-bezier(0.25, 0.8, 0.25, 1), opacity 0.4s ease;
}

.genre-bubble:nth-child(2n) { 
    animation-delay: -2s; 
    animation-duration: 7s; 
}

.genre-bubble:nth-child(3n) { 
    animation-delay: -4s; 
    animation-duration: 5s; 
}

.genre-bubble:hover { 
    cursor: grab; 
}

.genre-bubble:active { 
    cursor: grabbing; 
}

/* ЦЕНТРАЛЬНЫЙ ГЛОБУС — ПОЛНОСТЬЮ ГЛАДКОЕ КИНЕМАТОГРАФИЧНОЕ СТЕКЛО */

.genre-glass {
    position: absolute;
    width: 54px; 
    height: 54px;
    border-radius: 50%;
    background: transparent !important;
    border: 1px solid transparent !important;
    box-shadow: none !important;
    backdrop-filter: none !important;
    -webkit-backdrop-filter: none !important;
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 2;
    transform-style: preserve-3d;
    transition: all 0.4s cubic-bezier(0.16, 1, 0.3, 1);
    
    /* Теперь покачивается само стекло внутри, не затрагивая координаты Drag&Drop контейнера */
    animation: netSphereFloat 6s ease-in-out infinite alternate;
}

/* 4 НЕОНОВЫЕ ОРБИТЫ ВОКРУГ ГЛОБУСА */
.genre-glass::before,
.genre-glass::after,
.hud-ring-1,
.hud-ring-2 {
    content: '';
    position: absolute;
    width: 76px;
    height: 76px;
    border-radius: 50%;
    pointer-events: none;
    
    /* Четкая неоновая нить в покое */
    border: 1px solid rgba(0, 242, 254, 0.25);
    background: conic-gradient(from var(--photon-angle), transparent 80%, #ffffff 92%, #00f2fe 96%, transparent 100%);
    
    -webkit-mask: linear-gradient(#fff 0 0) padding-box, linear-gradient(#fff 0 0);
    -webkit-mask-composite: destination-out;
    mask-composite: exclude;
    padding: 1px; 
    box-shadow: 0 0 10px rgba(0, 242, 254, 0.15);
    
    /* Плавный переход для РАЗЛЕТА (width/height) и для ПОВОРОТА ОСЕЙ (transform) */
    transition: width 0.4s cubic-bezier(0.16, 1, 0.3, 1), 
                height 0.4s cubic-bezier(0.16, 1, 0.3, 1), 
                transform 0.5s cubic-bezier(0.16, 1, 0.3, 1), 
                border-color 0.4s ease, 
                box-shadow 0.4s ease;
}

/* Фиксированный наклон нитей в 3D пространстве */
.genre-glass::before { transform: rotateX(68deg) rotateY(-30deg); animation: runPhotonNormal 9s linear infinite; }
.genre-glass::after  { transform: rotateX(62deg) rotateY(35deg);  animation: runPhotonReverse 7s linear infinite; }
.hud-ring-1          { transform: rotateX(15deg) rotateY(75deg);  animation: runPhotonNormal 11s linear infinite; }
.hud-ring-2          { transform: rotateX(75deg) rotateY(0deg);   animation: runPhotonReverse 14s linear infinite; }

/* ТЕКСТ ПОД СФЕРОЙ */
.genre-text {
    position: absolute;
    left: 50%;
    top: 50%;
    transform: translate(-50%, -50%); 
    color: rgba(255, 255, 255, 0.9); 
    font-size: 8.5px;
    font-weight: 700;
    letter-spacing: 1.5px;
    text-align: center;
    text-transform: uppercase;
    white-space: nowrap;
    text-shadow: 0 0 4px rgba(0, 242, 254, 0.5), 0 0 8px rgba(0, 242, 254, 0.2);
    z-index: 3;
    transition: color 0.3s ease, text-shadow 0.3s ease, transform 0.4s cubic-bezier(0.16, 1, 0.3, 1);
}

.genre-text::after { display: none; }

/* ============================================================
   ХОВЕР-ЭФФЕКТ: СТРОГИЙ ВЗРЫВ ОРБИТ + ГИРОСКОП ОСЕЙ
   ============================================================ */
.genre-bubble:hover .genre-glass {
    background: transparent !important;
    border-color: transparent !important;
    box-shadow: none !important;
    backdrop-filter: none !important;
    -webkit-backdrop-filter: none !important;
    
    /* Запускаем непрерывное вращение всей конструкции вокруг своей оси */
    animation: spinEntireSphere 8s linear infinite;
}
    
.genre-bubble:hover .genre-glass::before,
.genre-bubble:hover .genre-glass::after,
.genre-bubble:hover .hud-ring-1,
.genre-bubble:hover .hud-ring-2 {
    /* Кольца хлестко разлетаются вширь */
    width: 136px;
    height: 136px;
    border-color: rgba(0, 242, 254, 0.45);
    
    /* ВЕРНУЛИ: Те самые сочные Sci-Fi фотоны с красивыми неоновыми хвостами */
    background: conic-gradient(from var(--photon-angle), transparent 50%, #ffffff 85%, #00f2fe 95%, transparent 100%);
    
    /* Возвращаем маску, чтобы линии оставались утонченными нитями */
    -webkit-mask: linear-gradient(#fff 0 0) padding-box, linear-gradient(#fff 0 0);
    -webkit-mask-composite: destination-out;
    mask-composite: exclude;
    padding: 1px; 
    
    box-shadow: 0 0 25px rgba(0, 242, 254, 0.55);
}

/* Изменяем наклоны каждой нити в 3D (Эффект гироскопа) + Разгоняем фотоны */
.genre-bubble:hover .genre-glass::before { animation: runPhotonNormal 3.5s linear infinite; }
.genre-bubble:hover .genre-glass::after  { animation: runPhotonReverse 2.5s linear infinite; }
.genre-bubble:hover .hud-ring-1          { animation: runPhotonNormal 4.5s linear infinite; }
.genre-bubble:hover .hud-ring-2          { animation: runPhotonReverse 5.5s linear infinite; }

/* ВСПЫШКА ТЕКСТА В ЦЕНТРЕ ВЗРЫВА (Исправлены прыжки) */
.genre-bubble:hover .genre-text {
    color: #ffffff;
    transform: translate(-50%, -50%) scale(1.15); 
    text-shadow: 0 0 12px #00f2fe, 0 0 25px rgba(0, 242, 254, 0.8);
}

/* ============================================================
    НОВЫЕ КИНЕТИЧЕСКИЕ АНИМАЦИИ ВРАЩЕНИЯ 3D-ОСЕЙ ПРИ ХОВЕРЕ
   ============================================================ */
@keyframes spinEntireSphere {
    0% { 
        transform: scale(0.92) rotateX(0deg) rotateY(0deg) rotateZ(0deg); 
    }
    100% { 
        /* Плавно прокручиваем капсулу по всем осям, заставляя вложенные 3D-кольца 
           эффектно и непрерывно кувыркаться в пространстве */
        transform: scale(0.92) rotateX(360deg) rotateY(180deg) rotateZ(360deg); 
    }
}


/* ============================================================
   ПЛАЗМЕННАЯ АУРА (ПОЛНАЯ ТЕМНОТА В ПОКОЕ + ВСПЫШКА ПРИ HOVER)
   ============================================================ */
.genre-pulse-glow {
    position: absolute;
    top: -15px;
    left: -15px;
    right: -15px;
    bottom: -15px;
    background: transparent;
    filter: blur(14px);
    z-index: 1;
    pointer-events: none;
    animation: none;
    transition: background 0.4s cubic-bezier(0.25, 0.8, 0.25, 1),
                filter 0.4s ease;
}

.genre-bubble:hover .genre-pulse-glow {
    background: radial-gradient(circle at center, rgba(0, 242, 254, 0.35) 0%, rgba(255, 235, 160, 0.1) 48%, transparent 75%);
    filter: blur(10px) brightness(1.2);
    animation: liquidEnergy 4s ease-in-out infinite alternate,
               deepGlowPulse 2.5s ease-in-out infinite alternate;
}


.ambient-bg-canvas {
    position: absolute;
    inset: 0;
    width: 100%;
    height: 100%;
    z-index: 1;
    pointer-events: none;
}

.nebula-1 {
    width: 48vw;
    height: 48vw;
    top: -12%;
    left: -8%;
    background: radial-gradient(circle, rgba(0, 242, 254, 0.14) 0%, rgba(40, 90, 200, 0.05) 55%, transparent 75%);
    animation: nebulaFloat1 26s ease-in-out infinite alternate;
}

.nebula-2 {
    width: 52vw;
    height: 52vw;
    bottom: -15%;
    right: -10%;
    background: radial-gradient(circle, rgba(145, 85, 255, 0.14) 0%, rgba(0, 180, 230, 0.04) 55%, transparent 75%);
    animation: nebulaFloat2 32s ease-in-out infinite alternate;
}

.dust-cyan {
    background: #80f8ff;
    box-shadow: 0 0 8px rgba(0, 242, 254, 0.6);
}

.dust-violet {
    background: #c59bff;
    box-shadow: 0 0 8px rgba(165, 105, 255, 0.55);
}

@keyframes riseWithDrift {
    0% {
        transform: translate3d(0, 0, 0) scale(0.8);
    }
    50% {
        transform: translate3d(var(--drift-x, 20px), -55vh, 0) scale(1.05);
    }
    100% {
        transform: translate3d(calc(var(--drift-x, 20px) * -0.5), -110vh, 0) scale(0.7);
    }
}

@keyframes particleTwinkle {
    0% {
        opacity: 0.04;
    }
    100% {
        opacity: var(--max-opacity, 0.25);
    }
}

@keyframes nebulaFloat1 {
    0%   { transform: translate3d(0, 0, 0) scale(1); }
    100% { transform: translate3d(8vw, 6vh, 0) scale(1.12); }
}

@keyframes nebulaFloat2 {
    0%   { transform: translate3d(0, 0, 0) scale(1.05); }
    100% { transform: translate3d(-9vw, -7vh, 0) scale(0.95); }
}

.ai-room-page:has(.is-thinking) .line-assistant {
    stroke: rgba(0, 242, 254, 0.9);
    filter: drop-shadow(0 0 8px #00f2fe);
    animation: laserPulseFast 0.6s linear infinite;
}


/* ============================================================
    АКТУАЛЬНЫЕ БЕСШОВНЫЕ АНИМАЦИИ
   ============================================================ */
@keyframes runPhotonNormal {
    0% { --photon-angle: 0deg; }
    100% { --photon-angle: 360deg; }
}

@keyframes runPhotonReverse {
    0% { --photon-angle: 360deg; }
    100% { --photon-angle: 0deg; }
}

@keyframes netSphereFloat {
    0% { transform: translateY(0px); }
    50% { transform: translateY(-6px); }
    100% { transform: translateY(2px); }
}

@keyframes sonarExpand {
    0% { transform: scale(0.6); opacity: 0.9; filter: blur(0px); }
    50% { opacity: 0.4; filter: blur(2px); }
    100% { transform: scale(4.5); opacity: 0; filter: blur(12px); }
}

@keyframes coreDeepFloat {
    0% { transform: translate3d(-4px, 10px, 0) rotate(-1.5deg); }
    50% { transform: translate3d(5px, -3px, 0) rotate(1deg); }
    100% { transform: translate3d(-2px, -12px, 0) rotate(2deg); }
}

@keyframes nucleusBreathe {
    0% { transform: scale(0.96); opacity: 0.92; }
    100% { transform: scale(1.04); opacity: 1; }
}

@keyframes nucleusThinking {
    0% { transform: scale(0.88); opacity: 0.78; }
    100% { transform: scale(1.08); opacity: 1; }
}

@keyframes liquidMorph1 {
    0%   { border-radius: 44% 56% 42% 58% / 56% 44% 56% 44%; }
    50%  { border-radius: 56% 44% 58% 42% / 44% 56% 44% 56%; }
    100% { border-radius: 48% 52% 45% 55% / 52% 48% 54% 46%; }
}

@keyframes liquidMorph2 {
    0%   { border-radius: 55% 45% 60% 40% / 46% 56% 44% 54%; }
    50%  { border-radius: 42% 58% 46% 54% / 58% 42% 55% 45%; }
    100% { border-radius: 52% 48% 54% 46% / 48% 52% 46% 54%; }
}


@keyframes liquidEnergy {
    0% { border-radius: 42% 58% 70% 30% / 45% 45% 55% 55%; }
    33% { border-radius: 70% 30% 52% 48% / 60% 40% 60% 40%; }
    66% { border-radius: 50% 50% 34% 66% / 40% 60% 40% 60%; }
    100% { border-radius: 42% 58% 70% 30% / 45% 45% 55% 55%; }
}

@keyframes deepGlowPulse {
    0% { box-shadow: 0 0 30px rgba(0, 242, 254, 0.15), 0 0 60px rgba(0, 242, 254, 0.05); }
    100% { box-shadow: 0 0 50px rgba(0, 242, 254, 0.35), 0 0 100px rgba(0, 242, 254, 0.15), inset 0 0 15px rgba(255, 255, 255, 0.05); }
}

@keyframes coreThinkingPulse {
    0% { transform: scale(0.93); filter: saturate(1.2); }
    100% { transform: scale(1.05); filter: saturate(1.5); }
}

@keyframes auraPulse {
    0% { opacity: 0.3; }
    100% { opacity: 0.8; }
}

@keyframes liquidRotate { 100% { transform: rotate(360deg); } }
@keyframes liquidRotateRev { 100% { transform: rotate(-360deg); } }

@keyframes laserPulseFast {
    0% { stroke-dashoffset: 0; }
    100% { stroke-dashoffset: -12; }
}

/* Плавная левитация по траектории "восьмёрки" с 3D-покачиванием */
@keyframes coreIdleDrift {
    0%   { transform: translate3d(0px, 0px, 0px) rotateX(0deg) rotateY(0deg) rotateZ(0deg); }
    25%  { transform: translate3d(7px, -9px, 8px) rotateX(4deg) rotateY(5deg) rotateZ(1.5deg); }
    50%  { transform: translate3d(0px, -14px, 0px) rotateX(0deg) rotateY(0deg) rotateZ(0deg); }
    75%  { transform: translate3d(-7px, -6px, -6px) rotateX(-3deg) rotateY(-5deg) rotateZ(-1.5deg); }
    100% { transform: translate3d(0px, 0px, 0px) rotateX(0deg) rotateY(0deg) rotateZ(0deg); }
}

/* Глубокий вдох и выдох всей сферы */
@keyframes coreBodyBreath {
    0%   { transform: scale(0.95); }
    45%  { transform: scale(1.06); }
    100% { transform: scale(0.97); }
}

/* Едва заметная текучесть стеклянной оболочки (эффект капли в невесомости) */
@keyframes shellFluidDrop {
    0%   { border-radius: 50% 50% 50% 50% / 50% 50% 50% 50%; }
    33%  { border-radius: 48% 52% 51% 49% / 52% 49% 51% 48%; }
    66%  { border-radius: 52% 48% 49% 51% / 48% 52% 49% 51%; }
    100% { border-radius: 49% 51% 52% 48% / 51% 48% 52% 49%; }
}

/* Спокойное дыхание внутреннего ядра в такт сфере */
@keyframes nucleusHeartbeat {
    0%   { transform: scale(0.92); opacity: 0.86; filter: brightness(0.95); }
    45%  { transform: scale(1.1);  opacity: 1;    filter: brightness(1.15); }
    100% { transform: scale(0.94); opacity: 0.88; filter: brightness(0.96); }
}


/* ============================================================
    АКЦЕНТИРОВАННАЯ ПОДСВЕТКА ВЫБРАННЫХ СФЕР
   ============================================================ */

/* Усиливаем свечение и разлет HUD-колец у выбранных сфер */
.genre-selected .genre-glass::before,
.genre-selected .genre-glass::after,
.genre-selected .hud-ring-1,
.genre-selected .hud-ring-2 {
    border-color: #00f2fe !important;
    /* Создаем плотный, многослойный неоновый взрыв энергии вокруг кольца */
    box-shadow: 0 0 15px #00f2fe, 
                0 0 30px rgba(0, 242, 254, 0.8), 
                inset 0 0 15px rgba(0, 242, 254, 0.6) !important;
    filter: brightness(1.3);
}

/* Делаем текст выбранного жанра максимально ярким и читаемым */
.genre-selected .genre-text {
    color: #ffffff !important;
    font-weight: 800; /* Делаем шрифт чуть жирнее для акцента */
    /* Эффект каления текста */
    text-shadow: 0 0 8px #00f2fe, 
                 0 0 18px #00f2fe, 
                 0 0 35px rgba(0, 242, 254, 0.9) !important;
}

/* ДОБАВЛЯЕМ: Активируем фоновую плазменную ауру для выбранного элемента, 
   чтобы он мягко подсвечивал пространство под собой */
.genre-selected .genre-pulse-glow {
    background: radial-gradient(circle at center, rgba(0, 242, 254, 0.5) 0%, rgba(0, 242, 254, 0.15) 50%, transparent 75%) !important;
    filter: blur(12px) brightness(1.4);
    opacity: 1 !important;
}

/* ДОБАВЛЯЕМ: Слегка увеличиваем выбранную сферу в покое, чтобы визуально выделить её масштаб */
.genre-selected {
    transition: transform 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275) !important; /* Плавный пружинящий эффект при клике */
}


/* Эффект легкого притяжения к друг другу — когда группа тащится, мы также отключаем pointer-events у соседей */
.genre-dragging ~ .genre-selected {
    pointer-events: none;
}

/* ============================================================
   КВАНТОВАЯ СЕТЬ (ФИКСИРОВАННАЯ ЛИНИЯ + ПЛАВНЫЙ СВЕТОВОЙ ШЛЕЙФ)
   ============================================================ */
.genre-quantum-net {
    position: absolute;
    inset: 0;
    pointer-events: none;
    z-index: 3;
}

.quantum-net-line {
    stroke-linecap: round;
    /* Убрали все CSS-анимации, stroke-dashoffset и свойства штрихов */
    
    /* Мягкое неоновое каление вдоль всей линии */
    filter: drop-shadow(0 0 3px #00f2fe) drop-shadow(0 0 7px rgba(0, 242, 254, 0.4));
    opacity: 0.9;
}


</style>