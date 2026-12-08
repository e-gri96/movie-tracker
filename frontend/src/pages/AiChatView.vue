<template>
    <div class="ai-room-page" @mousemove="handleMouseMove" @wheel.prevent="handleWheel">
        <CosmicBackground />

        <!-- ЦЕНТРАЛЬНАЯ ГОЛОГРАФИЧЕСКАЯ СФЕРА ИИ -->
        <AiCoreSphere
            ref="coreSphereRef"
            :is-thinking="isAiLoading"
            :text-energy="textEnergy"
            :core-offset="coreOffset"
            :core-rotation="coreRotation"
        />

        <!-- СВЯЗУЮЩИЕ НИТИ МЕЖДУ ВЫБРАННЫМИ ЖАНРАМИ -->
        <svg class="genre-quantum-net" width="100%" height="100%">
            <defs>
                <linearGradient id="quantum-line-gradient" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stop-color="rgba(0, 242, 254, 0.2)" />
                    <stop offset="20%" stop-color="rgba(120, 160, 255, 0.45)">
                        <animate attributeName="offset" values="0; 0.7; 1" dur="4s" repeatCount="indefinite" />
                    </stop>
                    <stop offset="50%" stop-color="#e8d8ff">
                        <animate attributeName="offset" values="0.1; 0.8; 1" dur="4s" repeatCount="indefinite" />
                    </stop>
                    <stop offset="80%" stop-color="rgba(165, 105, 255, 0.45)">
                        <animate attributeName="offset" values="0.3; 0.9; 1" dur="4s" repeatCount="indefinite" />
                    </stop>
                    <stop offset="100%" stop-color="rgba(165, 105, 255, 0.2)" />
                </linearGradient>
            </defs>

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
                { 'is-scrolling': isScrolling }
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
                        v-for="(movie, mIdx) in node.recommendations"
                        :key="`${movie.title ?? 'movie'}-${movie.year ?? 'year'}-${mIdx}`"
                        type="button"
                        class="movie-recommendation"
                        :class="{ 'movie-recommendation--saved': isMovieSaved(movie) }"
                        :style="{ '--recommendation-delay': `${mIdx * 90}ms` }"
                        draggable="true"
                        @dragstart="onMovieDragStart($event, movie)"
                        @dragend="onMovieDragEnd"
                        @click="handleRecommendationClick(movie)"
                    >
                        <span class="movie-recommendation__title">
                            {{ normalizeRecommendationTitle(movie) || movie.title || movie.title_ru || 'Фильм' }}
                        </span>
                        <span v-if="movie.year" class="movie-recommendation__year">{{ movie.year }}</span>
                    </button>
                </div>
            </div>
            <div class="node-anchor" />
        </div>

        <!-- ОБЛАКА ИНТЕРАКТИВНЫХ СФЕР: СЛЕВА ЖАНРЫ, СПРАВА ГОДЫ, СТРАНЫ И ФОРМАТЫ -->
        <div
            v-for="(nodeItem, index) in genreNodes"
            :key="nodeItem.id"
            class="genre-bubble"
            :class="[
                `bubble-type-${nodeItem.category}`,
                {
                    'genre-dragging': draggedGenreIndex === index,
                    'genre-group-dragging': hasMovedDuringDrag && currentDragIds.some(id => id.toString() === nodeItem.id.toString()),
                    'genre-selected': selectedGenreIds.includes(nodeItem.id)
                }
            ]"
            :style="{
                left: '50%',
                top: '50%',
                transform: `translate3d(calc(-50% + ${nodeItem.x}px), calc(-50% + ${nodeItem.y}px), 0) scale(${nodeItem.scale})`,
                opacity: nodeItem.opacity,
                zIndex: draggedGenreIndex === index ? 99 : 4
            }"
            @mousedown="startGenreDrag($event, index)"
        >
            <div class="genre-glass">
                <span class="hud-ring-1" />
                <span class="hud-ring-2" />
            </div>

            <span class="genre-text">{{ nodeItem.name }}</span>
            <div class="genre-pulse-glow" />
        </div>

        <!-- СИСТЕМНАЯ СТРОКА ВВОДА -->
        <div class="ai-terminal-input-zone">
            <form @submit.prevent="handleSendMessage" class="ai-input-wrapper">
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
import { ref, onMounted, onUnmounted, nextTick } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { chatApi, type DbChatMessage } from '@/api/chatApi';
import { sendChatMessage, fetchGenresList, type ChatMessage, type RecommendedMovie } from '@/services/aiService';
import { useAuth } from '@/composables/useAuth';
import { useGenreCloud } from '@/composables/useGenreCloud';
import AiCoreSphere from '@/components/AiCoreSphere.vue';
import FloatingMovieListButton from '@/components/FloatingMovieListButton.vue';
import CosmicBackground from '@/components/CosmicBackground.vue';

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

const route = useRoute();
const router = useRouter();
const { user } = useAuth();

const userMessage = ref('');
const isAiLoading = ref(false);
const aiError = ref('');
const chatHistory = ref<ChatMessage[]>([]);
const savedRecommendationKeys = ref<string[]>([]);
const activeNodes = ref<LiveNode[]>([]);
const nodeRefs = ref<HTMLElement[]>([]);
const movieLibraryButtonRef = ref<{ addMovie: (movie: RecommendedMovie) => Promise<void> } | null>(null);
const coreSphereRef = ref<InstanceType<typeof AiCoreSphere> | null>(null);

const coreOffset = ref({ x: 0, y: 0 });
const coreRotation = ref({ x: 0, y: 0 });
const textEnergy = ref(0);
const pendingGenreNames = ref<string[]>([]);

const currentSessionId = ref<string | null>(null);
const CHAT_SESSION_STORAGE_KEY = 'movie-tracker-chat-session-id';

const {
    genreNodes,
    selectedGenreIds,
    draggedGenreIndex,
    hasMovedDuringDrag,
    currentDragIds,
    selectedLinesCoordinates,
    mapGenresToCloud,
    startGenreDrag,
    getSelectedGenreNames,
    clearSelectedGenres,
    cleanupGenreDrag,
} = useGenreCloud({
    isAiLoading,
    textEnergy,
    onDropToCore: ({ prompt, genreNames }) => {
        pendingGenreNames.value = genreNames;
        userMessage.value = prompt;
        handleSendMessage();
    },
});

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

const getRecommendationKey = (movie: RecommendedMovie) =>
    `${normalizeRecommendationTitle(movie) || movie.title || movie.title_ru || 'Фильм'}-${movie.year ?? 'unknown'}`;

const isMovieSaved = (movie: RecommendedMovie) =>
    savedRecommendationKeys.value.includes(getRecommendationKey(movie));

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
const onMovieDragStart = (event: DragEvent, movie: RecommendedMovie) => {
if (!event.dataTransfer) return;
const normalizedMovie = normalizeRecommendationMovie(movie);
const title = normalizedMovie.title || normalizedMovie.title_ru || 'Фильм';
event.dataTransfer.setData('application/json', JSON.stringify(normalizedMovie));
event.dataTransfer.setData('text/plain', title);
event.dataTransfer.effectAllowed = 'move';
const ghost = document.createElement('div');
    ghost.textContent = `+ ${title}`;
Object.assign(ghost.style, {
position: 'fixed',
top: '-1000px',
left: '-1000px',
padding: '8px 14px',
borderRadius: '999px',
background: 'linear-gradient(135deg, rgba(14, 24, 48, 0.95), rgba(32, 18, 58, 0.95))',
border: '1px solid rgba(155, 185, 255, 0.75)',
boxShadow: '0 0 20px rgba(0, 242, 254, 0.45)',
color: '#ffffff',
fontSize: '11px',
fontWeight: '700',
letterSpacing: '0.05em',
textTransform: 'uppercase',
whiteSpace: 'nowrap',
pointerEvents: 'none',
zIndex: '9999',
});
document.body.appendChild(ghost);
event.dataTransfer.setDragImage(ghost, ghost.offsetWidth / 2, ghost.offsetHeight / 2);
requestAnimationFrame(() => {
if (ghost.parentNode) ghost.parentNode.removeChild(ghost);
});
};
const onMovieDragEnd = (event: DragEvent) => {
event.dataTransfer?.clearData();
};
// ============================================================
// Скролл и позиционирование парящих нод сообщений
// ============================================================
const scrollOffset = ref(0);
const isScrolling = ref(false);
let scrollEndTimer: number | undefined;
const handleWheel = (event: WheelEvent) => {
let delta = event.deltaY;
if (event.deltaMode === 1) delta *= 16;
else if (event.deltaMode === 2) delta *= window.innerHeight;
scrollOffset.value -= delta * 0.6;
updateNodesPositions();
isScrolling.value = true;
if (scrollEndTimer) window.clearTimeout(scrollEndTimer);
scrollEndTimer = window.setTimeout(() => { isScrolling.value = false; }, 150);
};
const generateNodeCoordinates = (role: 'user' | 'assistant') => {
const innerWidth = window.innerWidth;
const innerHeight = window.innerHeight;
const xOffset = Math.min(240, innerWidth * 0.18);
return {
x: role === 'user' ? -xOffset : xOffset,
y: (innerHeight - 190) - innerHeight / 2,
z: 0,
scale: 0.7,
opacity: 0,
};
};
const updateNodesPositions = () => {
const gap = 24;
const innerHeight = window.innerHeight;
const innerWidth = window.innerWidth;
const xOffset = Math.min(240, innerWidth * 0.18);
const bottomBase = innerHeight - 190;
const nodeHeights = activeNodes.value.map((_, i) => nodeRefs.value[i]?.offsetHeight ?? 90);
let totalChainHeight = 0;
nodeHeights.forEach((h, i) => {
totalChainHeight += h;
if (i < activeNodes.value.length - 1) totalChainHeight += gap;
});
const topMargin = innerHeight * 0.15;
const maxScroll = Math.max(0, totalChainHeight - bottomBase + topMargin);
scrollOffset.value = Math.max(0, Math.min(maxScroll, scrollOffset.value));
let currentY = bottomBase + scrollOffset.value;
for (let i = activeNodes.value.length - 1; i >= 0; i--) {
const node = activeNodes.value[i];
if (!node) continue;
const h = nodeHeights[i] ?? 90;
const yPosition = currentY - h;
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
const nodeCenterY = yPosition + h / 2;
const distanceToCore = Math.abs(nodeCenterY - innerHeight / 2);
if (distanceToCore < 180) {
const coreProgress = (180 - distanceToCore) / 180;
opacity = Math.min(opacity, Math.max(0.85, 1 - coreProgress * 0.15));
scale = Math.min(scale, Math.max(0.9, 1 - coreProgress * 0.1));
z = Math.min(z, -coreProgress * 80);
}
node.x = node.role === 'user' ? -xOffset : xOffset;
node.y = yPosition + h / 2 - innerHeight / 2;
node.z = z;
node.scale = scale;
node.opacity = opacity;
currentY = yPosition - gap;
}
};
// ============================================================
// Сессии, история и отправка сообщений с передачей жанров
// ============================================================
const hydrateChatHistory = async (sessionId: string | number | null) => {
if (!sessionId) return;
const savedMessages: DbChatMessage[] = await chatApi.getHistory(sessionId).catch(() => []);
if (!savedMessages.length) return;
savedMessages.forEach((msg) => {
const role: 'user' | 'assistant' = msg.role === 'user' ? 'user' : 'assistant';
chatHistory.value.push({ role, content: msg.content });
const coords = generateNodeCoordinates(role);
activeNodes.value.push({
role,
content: msg.content,
recommendations: Array.isArray(msg.metaMovies) ? (msg.metaMovies as RecommendedMovie[]) : [],
...coords,
});
});
await nextTick();
setTimeout(() => updateNodesPositions(), 100);
};
const initChatSession = async () => {
try {
const storedSessionId = localStorage.getItem(CHAT_SESSION_STORAGE_KEY);
if (storedSessionId) {
currentSessionId.value = storedSessionId;
await hydrateChatHistory(storedSessionId);
return;
}
const userId = Number(user.value?.users_id) || 1;
const sessionData = await chatApi.createSession({
userId,
title: 'Сессия ИИ ' + new Date().toLocaleDateString(),
});
currentSessionId.value = String(sessionData.id);
localStorage.setItem(CHAT_SESSION_STORAGE_KEY, currentSessionId.value);
await hydrateChatHistory(currentSessionId.value);
} catch (err) {
console.error('Ошибка при инициализации истории чата:', err);
aiError.value = 'Не удалось синхронизировать облако истории';
}
};
const handleSendMessage = async () => {
coreSphereRef.value?.setDeform(0, 0);
if (!userMessage.value.trim() || isAiLoading.value) return;
const currentText = userMessage.value;
const snapshotGenreNames = pendingGenreNames.value.length > 0
? [...pendingGenreNames.value]
: getSelectedGenreNames();
pendingGenreNames.value = [];
clearSelectedGenres();
aiError.value = '';
isAiLoading.value = true;
userMessage.value = '';
textEnergy.value = 0;
coreOffset.value = { x: 0, y: 0 };
coreRotation.value = { x: 0, y: 0 };
nodeRefs.value = [];
activeNodes.value.push({
role: 'user',
content: currentText,
...generateNodeCoordinates('user'),
});
await nextTick();
setTimeout(() => updateNodesPositions(), 50);
if (currentSessionId.value) {
await chatApi.saveMessage({
sessionId: currentSessionId.value,
role: 'user',
content: currentText,
genreIds: snapshotGenreNames,
}).catch(err => console.error('Ошибка сохранения сообщения юзера:', err));
}
try {
const aiResponse = await sendChatMessage(
currentText,
chatHistory.value,
() => {},
{
sessionId: currentSessionId.value,
genres: snapshotGenreNames,
}
);
const aiReply = aiResponse.text;
const recommendedMovies = Array.isArray(aiResponse.savedMovies) ? aiResponse.savedMovies : [];
chatHistory.value.push({ role: 'user', content: currentText });
chatHistory.value.push({ role: 'assistant', content: aiReply });
activeNodes.value.push({
role: 'assistant',
content: aiReply,
recommendations: recommendedMovies,
...generateNodeCoordinates('assistant'),
});
await nextTick();
setTimeout(() => updateNodesPositions(), 50);
if (currentSessionId.value) {
await chatApi.saveMessage({
sessionId: currentSessionId.value,
role: 'assistant',
content: aiReply,
movies: recommendedMovies,
}).catch(err => console.error('Ошибка сохранения сообщения ИИ:', err));
}
} catch (err: any) {
aiError.value = err.message || 'Сбой канала связи с ИИ';
activeNodes.value.pop();
} finally {
isAiLoading.value = false;
}
};
const handleMouseMove = (event: MouseEvent) => {
if (isAiLoading.value) return;
const deltaX = (event.clientX / window.innerWidth) - 0.5;
const deltaY = (event.clientY / window.innerHeight) - 0.5;
coreOffset.value = { x: deltaX * 30, y: deltaY * 30 };
coreRotation.value = { x: -deltaY * 25, y: deltaX * 25 };
coreSphereRef.value?.setDeform(deltaX * 20, deltaY * 20);
};
const handleTypingResponse = () => {
textEnergy.value = Math.min(userMessage.value.length / 90, 1);
};
const handleResize = () => updateNodesPositions();
onMounted(async () => {
window.addEventListener('resize', handleResize);
try {
const genresData = await fetchGenresList();
mapGenresToCloud(genresData);
await initChatSession();
const initialPrompt = route.query.prompt;
if (typeof initialPrompt === 'string' && initialPrompt.trim()) {
userMessage.value = initialPrompt;
router.replace({ query: {} });
await handleSendMessage();
}
} catch (err: any) {
console.error(err);
aiError.value = 'Не удалось синхронизировать облако жанров';
}
});
onUnmounted(() => {
window.removeEventListener('resize', handleResize);
if (scrollEndTimer) window.clearTimeout(scrollEndTimer);
cleanupGenreDrag();
});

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
    position: relative;
    overflow: hidden;
    font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
    background: transparent;
}

/* ============================================================
   ПАРЯЩИЕ НОДЫ-ГОЛОГРАММЫ (СООБЩЕНИЯ)
   ============================================================ */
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

.ai-node:active {
    cursor: grabbing;
}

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

.ai-node.is-dragging {
    z-index: 100;
}

.ai-node.is-dragging .node-glass {
    transform: scale(1.05);
    box-shadow: 0 25px 50px rgba(0, 0, 0, 0.6), 0 0 30px rgba(0, 242, 254, 0.3);
}

.node-glass {
    padding: 16px 20px;
    backdrop-filter: blur(16px);
    -webkit-backdrop-filter: blur(16px);
    border-radius: 16px;
    transition: all 0.4s cubic-bezier(0.16, 1, 0.3, 1);
    box-shadow: 0 15px 35px rgba(4, 6, 16, 0.55);
}

.node-user .node-glass {
    border: 1px solid rgba(165, 115, 255, 0.16);
    border-left: 3px solid rgba(175, 125, 255, 0.55);
    background: linear-gradient(135deg, rgba(18, 16, 34, 0.72), rgba(10, 12, 24, 0.82));
    text-align: left;
}

.node-user:hover .node-glass {
    border-color: rgba(185, 140, 255, 0.42);
    border-left-color: #c59bff;
    box-shadow: 0 15px 35px rgba(4, 6, 16, 0.6), 0 0 24px rgba(155, 95, 255, 0.14);
}

.node-assistant .node-glass {
    border: 1px solid rgba(100, 195, 255, 0.16);
    border-left: 3px solid rgba(0, 242, 254, 0.65);
    background: linear-gradient(135deg, rgba(10, 20, 38, 0.74), rgba(16, 14, 34, 0.82));
    text-align: left;
}

.node-assistant:hover .node-glass {
    border-color: rgba(120, 200, 255, 0.45);
    border-left-color: #00f2fe;
    box-shadow: 0 15px 35px rgba(4, 6, 16, 0.6), 0 0 28px rgba(80, 160, 255, 0.16);
}

.node-tag {
    font-size: 9px;
    font-weight: 700;
    letter-spacing: 1.5px;
    display: block;
    margin-bottom: 8px;
}

.node-user .node-tag {
    color: rgba(195, 165, 255, 0.5);
}

.node-assistant .node-tag {
    color: rgba(110, 225, 255, 0.7);
}

.node-content {
    color: #e2eaf0;
    font-size: 13.5px;
    line-height: 1.5;
    margin: 0 0 12px;
    word-break: break-word;
}

/* ============================================================
   КАРТОЧКИ РЕКОМЕНДОВАННЫХ ФИЛЬМОВ В ОТВЕТЕ ИИ
   ============================================================ */
.movie-recommendations {
    display: flex;
    flex-wrap: wrap;
    gap: 8px;
    margin-top: 10px;
    padding-top: 8px;
    border-top: 1px solid rgba(140, 165, 255, 0.1);
}

.movie-recommendation {
    position: relative;
    display: inline-flex;
    align-items: center;
    justify-content: center;
    gap: 8px;
    padding: 7px 12px;
    border: 1px solid rgba(120, 180, 255, 0.22);
    border-radius: 999px;
    background: linear-gradient(135deg, rgba(16, 24, 46, 0.75), rgba(22, 16, 42, 0.88));
    color: #edf6ff;
    box-shadow: inset 0 0 12px rgba(150, 120, 255, 0.06);
    cursor: pointer;
    transition: transform 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
    overflow: hidden;
    opacity: 0;
    transform: translateY(8px) scale(0.96);
    animation: recommendationReveal 0.55s ease forwards;
    animation-delay: var(--recommendation-delay, 0ms);
    max-width: 100%;
}

.movie-recommendation:hover {
    transform: translateY(-1px);
    border-color: rgba(165, 130, 255, 0.65);
    box-shadow: 0 0 18px rgba(120, 150, 255, 0.24), inset 0 0 16px rgba(0, 242, 254, 0.08);
}

.movie-recommendation__year {
    font-size: 10px;
    color: #9be8ff;
    font-weight: 700;
    letter-spacing: 0.08em;
    flex-shrink: 0;
}

.movie-recommendation::before {
    content: '';
    position: absolute;
    inset: 0;
    background: linear-gradient(120deg, transparent 20%, rgba(255, 255, 255, 0.22) 50%, transparent 80%);
    transform: translateX(-110%);
    transition: transform 0.6s ease;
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

.movie-recommendation--saved {
    border-color: rgba(110, 240, 215, 0.85);
    background: linear-gradient(135deg, rgba(16, 36, 46, 0.9), rgba(20, 18, 42, 0.95));
    box-shadow: 0 0 18px rgba(110, 240, 215, 0.25), inset 0 0 16px rgba(130, 140, 255, 0.12);
    animation: recommendationSavedPulse 0.9s ease;
}

.movie-recommendation--saved .movie-recommendation__year {
    color: #8cf5e0;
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
    background: linear-gradient(135deg, rgba(10, 15, 28, 0.78), rgba(16, 12, 30, 0.82));
    backdrop-filter: blur(14px);
    -webkit-backdrop-filter: blur(14px);
    border: 1px solid rgba(120, 175, 255, 0.18);
    border-radius: 30px;
    padding: 6px 6px 6px 20px;
    align-items: center;
    box-shadow: 0 10px 30px rgba(4, 6, 18, 0.6), inset 0 0 16px rgba(140, 100, 255, 0.04);
    transition: all 0.4s ease;
}

.ai-input-wrapper:focus-within {
    border-color: rgba(145, 140, 255, 0.55);
    box-shadow: 0 10px 30px rgba(4, 6, 18, 0.65), 0 0 24px rgba(110, 145, 255, 0.18);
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

.ai-terminal-input::placeholder {
    color: rgba(255, 255, 255, 0.25);
}

.ai-send-btn {
    width: 40px;
    height: 40px;
    border-radius: 50%;
    background: linear-gradient(135deg, rgba(0, 242, 254, 0.22), rgba(150, 95, 255, 0.25));
    border: 1px solid rgba(145, 175, 255, 0.35);
    color: #d8f4ff;
    cursor: pointer;
    display: flex;
    align-items: center;
    justify-content: center;
    transition: all 0.3s ease;
}

.ai-send-btn:hover:not(:disabled) {
    background: linear-gradient(135deg, rgba(0, 242, 254, 0.35), rgba(165, 105, 255, 0.4));
    border-color: rgba(200, 225, 255, 0.75);
    box-shadow: 0 0 18px rgba(135, 130, 255, 0.45);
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

/* ============================================================
   ИНТЕРАКТИВНЫЕ СФЕРЫ (ЖАНРЫ, ГОДЫ, СТРАНЫ, ФОРМАТЫ)
   ============================================================ */
.genre-quantum-net {
    position: absolute;
    inset: 0;
    pointer-events: none;
    z-index: 3;
}

.quantum-net-line {
    stroke-linecap: round;
    filter: drop-shadow(0 0 3px rgba(110, 210, 255, 0.8)) drop-shadow(0 0 8px rgba(160, 105, 255, 0.45));
    opacity: 0.9;
}

.genre-bubble {
    position: absolute;
    width: 120px;
    height: 120px;
    display: flex;
    align-items: center;
    justify-content: center;
    user-select: none;
    -webkit-user-select: none;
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

.genre-glass {
    position: absolute;
    width: 54px;
    height: 54px;
    border-radius: 50%;
    background: transparent !important;
    border: 1px solid transparent !important;
    box-shadow: none !important;
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 2;
    transform-style: preserve-3d;
    transition: all 0.4s cubic-bezier(0.16, 1, 0.3, 1);
    animation: netSphereFloat 6s ease-in-out infinite alternate;
}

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
    border: 1px solid rgba(125, 180, 255, 0.24);
    background: conic-gradient(from var(--photon-angle), transparent 76%, #e6d8ff 90%, #00f2fe 96%, transparent 100%);
    -webkit-mask: linear-gradient(#fff 0 0) padding-box, linear-gradient(#fff 0 0);
    -webkit-mask-composite: destination-out;
    mask-composite: exclude;
    padding: 1px;
    box-shadow: 0 0 12px rgba(115, 145, 255, 0.16);
    transition: width 0.4s cubic-bezier(0.16, 1, 0.3, 1),
                height 0.4s cubic-bezier(0.16, 1, 0.3, 1),
                transform 0.5s cubic-bezier(0.16, 1, 0.3, 1),
                border-color 0.4s ease,
                box-shadow 0.4s ease;
}

.genre-glass::before { transform: rotateX(68deg) rotateY(-30deg); animation: runPhotonNormal 9s linear infinite; }
.genre-glass::after  { transform: rotateX(62deg) rotateY(35deg);  animation: runPhotonReverse 7s linear infinite; }
.hud-ring-1          { transform: rotateX(15deg) rotateY(75deg);  animation: runPhotonNormal 11s linear infinite; }
.hud-ring-2          { transform: rotateX(75deg) rotateY(0deg);   animation: runPhotonReverse 14s linear infinite; }
.genre-text {
position: absolute;
left: 50%;
top: 50%;
transform: translate(-50%, -50%);
color: rgba(235, 245, 255, 0.9);
font-size: 8.5px;
font-weight: 700;
letter-spacing: 1.5px;
text-align: center;
text-transform: uppercase;
white-space: nowrap;
text-shadow: 0 0 6px rgba(110, 195, 255, 0.45), 0 0 12px rgba(155, 105, 255, 0.25);
z-index: 3;
transition: color 0.3s ease, text-shadow 0.3s ease, transform 0.4s cubic-bezier(0.16, 1, 0.3, 1);
}
.genre-pulse-glow {
position: absolute;
inset: -15px;
background: transparent;
filter: blur(14px);
z-index: 1;
pointer-events: none;
transition: background 0.4s cubic-bezier(0.25, 0.8, 0.25, 1), filter 0.4s ease;
}
/* Hover и Drag состояния сфер */
.genre-bubble:hover .genre-glass {
animation: spinEntireSphere 8s linear infinite;
}
.genre-bubble:hover .genre-glass::before,
.genre-bubble:hover .genre-glass::after,
.genre-bubble:hover .hud-ring-1,
.genre-bubble:hover .hud-ring-2 {
width: 136px;
height: 136px;
border-color: rgba(155, 165, 255, 0.45);
background: conic-gradient(from var(--photon-angle), transparent 48%, #ffffff 82%, #b589ff 91%, #00f2fe 97%, transparent 100%);
-webkit-mask: linear-gradient(#fff 0 0) padding-box, linear-gradient(#fff 0 0);
-webkit-mask-composite: destination-out;
mask-composite: exclude;
padding: 1px;
box-shadow: 0 0 24px rgba(130, 140, 255, 0.45);
}
.genre-bubble:hover .genre-glass::before { animation: runPhotonNormal 3.5s linear infinite; }
.genre-bubble:hover .genre-glass::after  { animation: runPhotonReverse 2.5s linear infinite; }
.genre-bubble:hover .hud-ring-1          { animation: runPhotonNormal 4.5s linear infinite; }
.genre-bubble:hover .hud-ring-2          { animation: runPhotonReverse 5.5s linear infinite; }
.genre-bubble:hover .genre-text {
color: #ffffff;
transform: translate(-50%, -50%) scale(1.15);
text-shadow: 0 0 12px #8ce8ff, 0 0 24px rgba(165, 110, 255, 0.8);
}
.genre-bubble:hover .genre-pulse-glow {
background: radial-gradient(circle at center, rgba(110, 175, 255, 0.28) 0%, rgba(165, 100, 255, 0.14) 50%, transparent 75%);
filter: blur(11px) brightness(1.15);
}
.genre-dragging,
.genre-group-dragging {
animation-play-state: paused !important;
transition: none !important;
will-change: transform, opacity;
}
.genre-dragging .genre-glass {
animation-play-state: paused !important;
transform: scale(0.92) !important;
}
.genre-dragging .genre-text {
transform: translate(-50%, -50%) scale(1.15) !important;
transition: none !important;
}
.genre-dragging *,
.genre-dragging ~ .genre-selected {
pointer-events: none !important;
}
/* Выбранные сферы */
.genre-selected {
transition: transform 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275) !important;
}
.genre-selected .genre-glass::before,
.genre-selected .genre-glass::after,
.genre-selected .hud-ring-1,
.genre-selected .hud-ring-2 {
border-color: #9ed8ff !important;
box-shadow: 0 0 14px rgba(0, 242, 254, 0.75),
0 0 28px rgba(160, 105, 255, 0.65),
inset 0 0 14px rgba(120, 180, 255, 0.5) !important;
filter: brightness(1.25);
}
.genre-selected .genre-text {
color: #ffffff !important;
font-weight: 800;
text-shadow: 0 0 8px #8beeff, 0 0 18px rgba(165, 110, 255, 0.9) !important;
}
.genre-selected .genre-pulse-glow {
background: radial-gradient(circle at center, rgba(100, 190, 255, 0.42) 0%, rgba(160, 100, 255, 0.2) 52%, transparent 75%) !important;
filter: blur(12px) brightness(1.3);
opacity: 1 !important;
}
/* Цветовые акценты по категориям сфер */
.bubble-type-year .genre-glass::before,
.bubble-type-year .genre-glass::after,
.bubble-type-year .hud-ring-1,
.bubble-type-year .hud-ring-2,
.bubble-type-country .genre-glass::before,
.bubble-type-country .genre-glass::after,
.bubble-type-country .hud-ring-1,
.bubble-type-country .hud-ring-2 {
border-color: rgba(175, 130, 255, 0.28);
background: conic-gradient(from var(--photon-angle), transparent 76%, #ffffff 90%, #b482ff 96%, transparent 100%);
box-shadow: 0 0 12px rgba(155, 100, 255, 0.18);
}
.bubble-type-year .genre-text,
.bubble-type-country .genre-text {
text-shadow: 0 0 6px rgba(175, 125, 255, 0.55), 0 0 12px rgba(110, 195, 255, 0.25);
}
.bubble-type-format .genre-glass::before,
.bubble-type-format .genre-glass::after,
.bubble-type-format .hud-ring-1,
.bubble-type-format .hud-ring-2 {
border-color: rgba(110, 245, 220, 0.3);
background: conic-gradient(from var(--photon-angle), transparent 76%, #ffffff 90%, #6ef5dc 96%, transparent 100%);
box-shadow: 0 0 12px rgba(110, 245, 220, 0.18);
}
/* ============================================================
KEYFRAMES
============================================================ */
@keyframes recommendationSavedPulse {
0%   { transform: scale(1); box-shadow: 0 0 0 rgba(105, 255, 212, 0); }
35%  { transform: scale(1.04); box-shadow: 0 0 22px rgba(105, 255, 212, 0.42); }
100% { transform: scale(1); box-shadow: 0 0 0 rgba(105, 255, 212, 0); }
}
@keyframes recommendationReveal {
0%   { opacity: 0; transform: translateY(8px) scale(0.96); }
100% { opacity: 1; transform: translateY(0) scale(1); }
}
@keyframes spinEntireSphere {
0%   { transform: scale(0.92) rotateX(0deg) rotateY(0deg) rotateZ(0deg); }
100% { transform: scale(0.92) rotateX(360deg) rotateY(180deg) rotateZ(360deg); }
}
@keyframes runPhotonNormal {
0%   { --photon-angle: 0deg; }
100% { --photon-angle: 360deg; }
}
@keyframes runPhotonReverse {
0%   { --photon-angle: 360deg; }
100% { --photon-angle: 0deg; }
}
@keyframes netSphereFloat {
0%   { transform: translateY(0px); }
50%  { transform: translateY(-6px); }
100% { transform: translateY(2px); }
}

</style>