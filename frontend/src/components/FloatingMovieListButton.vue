<template>
  <div
    v-if="isVisible"
    ref="containerRef"
    class="movie-list-floating-button"
    @dragover.prevent="handleDragOver"
    @dragleave="handleDragLeave"
    @drop.prevent="handleDrop"
  >
    <button
      type="button"
      class="movie-list-trigger"
      :class="{
        'is-drag-ready': isGlobalMovieDragging && !isDragOver,
        'is-drag-over': isDragOver,
      }"
      :aria-label="title"
      @click="togglePanel"
    >
      <span class="movie-list-trigger__icon">
        <img v-if="iconSrc" :src="iconSrc" :alt="title" />
        <svg v-else viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <path d="M6 4h12" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>
          <path d="M6 4v7M18 4v7" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M4.5 11h15v2h-15z" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
          <path d="M4.5 13l15 8.5M19.5 13l-15 8.5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </span>
    </button>

    <Transition name="movie-list-panel">
      <aside v-if="isOpen" class="movie-list-panel" @wheel.stop @click="activeStatusKey = null">
        <div class="movie-list-panel__header">
          <div>
            <p class="movie-list-panel__eyebrow">Личная библиотека</p>
            <h3>{{ title }}</h3>
          </div>

          <div class="movie-list-panel__header-actions">
            <!-- Кнопка переключения показа просмотренных фильмов -->
            <button
              type="button"
              class="movie-list-panel__filter-btn"
              :class="{ 'is-active': showWatched }"
              :title="showWatched ? 'Скрыть просмотренные' : 'Показать просмотренные'"
              @click.stop="showWatched = !showWatched"
            >
              <svg v-if="showWatched" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                <path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Z" />
                <circle cx="12" cy="12" r="3" />
              </svg>
              <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8">
                <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
                <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
                <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
                <line x1="2" y1="2" x2="22" y2="22" />
              </svg>
            </button>

            <button type="button" class="movie-list-panel__close" @click.stop="closePanel" aria-label="Закрыть список">
              ×
            </button>
          </div>
        </div>

        <div v-if="loading" class="movie-list-panel__state">Загрузка фильмов…</div>
        <div v-else-if="error" class="movie-list-panel__state movie-list-panel__state--error">{{ error }}</div>

        <ul v-else-if="visibleMovies.length" class="movie-list-panel__list">
          <li
            v-for="movie in visibleMovies"
            :key="getMovieKey(movie)"
            class="movie-list-panel__item"
          >
            <img v-if="movie.poster" :src="movie.poster" :alt="movie.title" class="movie-list-panel__poster" />

            <div class="movie-list-panel__details">
              <div class="movie-list-panel__meta">
                <span class="movie-list-panel__title">{{ movie.title }}</span>
                <span v-if="movie.year" class="movie-list-panel__year">{{ movie.year }}</span>
              </div>
              <p v-if="movie.genres && movie.genres.length" class="movie-list-panel__genres">
                {{ movie.genres.join(', ') }}
              </p>
            </div>

            <!-- Правый блок: кликабельная цветная иконка статуса + выпадающий выбор -->
            <div class="status-control" @click.stop>
              <button
                type="button"
                class="status-icon-btn"
                :class="`status--${normalizeStatus(movie.status)}`"
                :title="`Статус: ${getStatusLabel(movie.status)} (нажмите, чтобы изменить)`"
                @click="toggleStatusMenu(movie)"
              >
                <!-- planned: зачёркнутый глаз -->
                <svg v-if="normalizeStatus(movie.status) === 'planned'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                  <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
                  <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
                  <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
                  <line x1="2" y1="2" x2="22" y2="22" />
                </svg>

                <!-- watching: смотрю (Play) -->
                <svg v-else-if="normalizeStatus(movie.status) === 'watching'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                  <polygon points="6 4 20 12 6 20 6 4" />
                </svg>

                <!-- watched: просмотрен (Галочка) -->
                <svg v-else-if="normalizeStatus(movie.status) === 'watched'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
                  <polyline points="20 6 9 17 4 12" />
                </svg>

                <!-- dropped: брошен (Пауза/Крест) -->
                <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                  <circle cx="12" cy="12" r="9" />
                  <line x1="9" y1="9" x2="15" y2="15" />
                  <line x1="15" y1="9" x2="9" y2="15" />
                </svg>
              </button>

              <!-- Всплывающая панель выбора нового статуса иконками -->
              <Transition name="status-popover">
                <div v-if="activeStatusKey === getMovieKey(movie)" class="status-popover">
                  <button
                    v-for="opt in STATUS_OPTIONS"
                    :key="opt.value"
                    type="button"
                    class="status-popover__option"
                    :class="[
                      `status--${opt.value}`,
                      { 'is-current': normalizeStatus(movie.status) === opt.value }
                    ]"
                    :title="opt.label"
                    @click="selectStatus(movie, opt.value)"
                  >
                    <svg v-if="opt.value === 'planned'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                      <path d="M9.88 9.88a3 3 0 1 0 4.24 4.24" />
                      <path d="M10.73 5.08A10.43 10.43 0 0 1 12 5c7 0 10 7 10 7a13.16 13.16 0 0 1-1.67 2.68" />
                      <path d="M6.61 6.61A13.526 13.526 0 0 0 2 12s3 7 10 7a9.74 9.74 0 0 0 5.39-1.61" />
                      <line x1="2" y1="2" x2="22" y2="22" />
                    </svg>
                    <svg v-else-if="opt.value === 'watching'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                      <polygon points="6 4 20 12 6 20 6 4" />
                    </svg>
                    <svg v-else-if="opt.value === 'watched'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                    <svg v-else viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round">
                      <circle cx="12" cy="12" r="9" />
                      <line x1="9" y1="9" x2="15" y2="15" />
                      <line x1="15" y1="9" x2="9" y2="15" />
                    </svg>
                  </button>
                </div>
              </Transition>
            </div>
          </li>
        </ul>

        <div v-else class="movie-list-panel__state">
          {{ movies.length ? 'Все фильмы просмотрены. Нажмите на глаз сверху, чтобы показать их.' : 'У вас пока нет фильмов в библиотеке.' }}
        </div>
      </aside>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { moviesApi, type UserMovie } from '@/api/moviesApi';
import { useAuth } from '@/composables/useAuth';

const props = withDefaults(
  defineProps<{
    title?: string;
    visible?: boolean;
    showOnRoutes?: string[];
    iconSrc?: string;
  }>(),
  {
    title: 'Мои фильмы',
    visible: true,
    showOnRoutes: () => ['/ai-chat'],
    iconSrc: '',
  },
);

type WatchStatus = 'planned' | 'watching' | 'watched' | 'abandoned';

const STATUS_OPTIONS: Array<{ value: WatchStatus; label: string }> = [
  { value: 'planned', label: 'Запланирован' },
  { value: 'watching', label: 'Смотрю' },
  { value: 'watched', label: 'Просмотрен' },
  { value: 'abandoned', label: 'Брошен' },
];

const route = useRoute();
const { user } = useAuth();
const isOpen = ref(false);
const loading = ref(false);
const error = ref('');
const movies = ref<UserMovie[]>([]);

const containerRef = ref<HTMLElement | null>(null);

const handleOutsideClick = (event: MouseEvent) => {
  if (!isOpen.value) return;
  const target = event.target as Node | null;
  if (containerRef.value && target && !containerRef.value.contains(target)) {
    closePanel();
  }
};

// По умолчанию просмотренные фильмы скрыты
const showWatched = ref(false);
const activeStatusKey = ref<string | null>(null);

const isDragOver = ref(false);
const isGlobalMovieDragging = ref(false);

type RecommendedMovieInput = Partial<UserMovie> & {
  movies_id?: string;
  title?: string;
  title_ru?: string;
  year?: number | string | null;
};

const normalizeStatus = (raw?: string | null): WatchStatus => {
  const s = String(raw || 'planned').trim().toLowerCase();
  if (s === 'watched' || s === 'просмотрен' || s === 'просмотрено') return 'watched';
  if (s === 'watching' || s === 'смотрю') return 'watching';
  if (s === 'abandoned' || s === 'dropped' || s === 'брошен' || s === 'брошено') return 'abandoned';
  return 'planned';
};
const getStatusLabel = (raw?: string | null) => {
const norm = normalizeStatus(raw);
return STATUS_OPTIONS.find((o) => o.value === norm)?.label || 'Запланирован';
};
const getMovieKey = (movie: UserMovie) =>
  `${(movie as any).movies_id ?? movie.title}-${movie.year ?? 'unknown'}`;

// Фильтруем список: скрываем watched, если не включён показ просмотренных
const visibleMovies = computed(() => {
if (showWatched.value) return movies.value;
return movies.value.filter((m) => normalizeStatus(m.status) !== 'watched');
});
const toggleStatusMenu = (movie: UserMovie) => {
const key = getMovieKey(movie);
activeStatusKey.value = activeStatusKey.value === key ? null : key;
};
const selectStatus = async (movie: UserMovie, nextStatus: WatchStatus) => {
  activeStatusKey.value = null;

  const prevStatus = movie.status;
  movie.status = nextStatus;

  const movieId = (movie as any).movies_id;
  if (!user.value?.users_id || !movieId) return;

  try {
    await moviesApi.updateStatus({
      movies_id: movieId,
      users_id: user.value.users_id,
      status: nextStatus,
    });
  } catch (err) {
    movie.status = prevStatus;
    error.value = err instanceof Error ? err.message : 'Не удалось обновить статус фильма';
  }
};

const handleGlobalDragStart = (event: DragEvent) => {
if (event.dataTransfer?.types.includes('application/json')) {
isGlobalMovieDragging.value = true;
}
};
const handleGlobalDragEnd = () => {
isGlobalMovieDragging.value = false;
isDragOver.value = false;
};
const handleDragOver = (event: DragEvent) => {
if (event.dataTransfer) {
event.dataTransfer.dropEffect = 'move';
}
isDragOver.value = true;
};
const handleDragLeave = (event: DragEvent) => {
const currentTarget = event.currentTarget as HTMLElement | null;
const related = event.relatedTarget as Node | null;
if (currentTarget && related && currentTarget.contains(related)) return;
isDragOver.value = false;
};
onMounted(() => {
window.addEventListener('dragstart', handleGlobalDragStart);
window.addEventListener('dragend', handleGlobalDragEnd);
window.addEventListener('drop', handleGlobalDragEnd);
document.addEventListener('click', handleOutsideClick);
});
onUnmounted(() => {
window.removeEventListener('dragstart', handleGlobalDragStart);
window.removeEventListener('dragend', handleGlobalDragEnd);
window.removeEventListener('drop', handleGlobalDragEnd);
document.removeEventListener('click', handleOutsideClick);
});
const loadMovies = async () => {
if (!user.value?.login) {
movies.value = [];
return;
}
loading.value = true;
error.value = '';
try {
const response = await moviesApi.getUserMovies();
movies.value = Array.isArray(response) ? response : [];
} catch (err) {
error.value = err instanceof Error ? err.message : 'Не удалось загрузить список фильмов';
movies.value = [];
} finally {
loading.value = false;
}
};
const addMovie = async (movie: RecommendedMovieInput) => {
if (!user.value?.users_id) {
error.value = 'Авторизуйтесь, чтобы добавить фильм в библиотеку';
isOpen.value = true;
return;
}
if (!movie.movies_id) {
error.value = 'Не найден movies_id — фильм не был сохранён ИИ';
isOpen.value = true;
return;
}
try {
await moviesApi.addToWatchHistory({
movies_id: movie.movies_id,
users_id: user.value.users_id,
status: 'planned',
});
await loadMovies();
isOpen.value = true;
} catch (err) {
error.value = err instanceof Error ? err.message : 'Не удалось добавить фильм';
isOpen.value = true;
}
};
const handleDrop = async (event: DragEvent) => {
isDragOver.value = false;
isGlobalMovieDragging.value = false;
const rawMovie = event.dataTransfer?.getData('application/json');
if (!rawMovie) return;
try {
const movie = JSON.parse(rawMovie) as RecommendedMovieInput;
await addMovie(movie);
} catch {
// noop
}
};
const isVisible = computed(() => {
if (!props.visible) return false;
if (!props.showOnRoutes.length) return true;
return props.showOnRoutes.includes(route.path);
});
const closePanel = () => {
isOpen.value = false;
activeStatusKey.value = null;
};
const togglePanel = async () => {
if (!user.value?.login) {
error.value = 'Авторизуйтесь, чтобы открыть список фильмов';
isOpen.value = true;
return;
}
isOpen.value = !isOpen.value;
activeStatusKey.value = null;
if (!isOpen.value || movies.value.length > 0) return;
await loadMovies();
};
watch(() => route.path, () => { closePanel(); });
watch(
() => user.value?.login,
async (login) => {
if (!login) { movies.value = []; return; }
await loadMovies();
},
{ immediate: true },
);
defineExpose({ addMovie });

</script>

<style scoped>
.movie-list-floating-button {
position: fixed;
right: 40px;
bottom: 40px;
z-index: 1100;
}
.movie-list-trigger {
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
color: rgba(235, 246, 255, 0.9);
box-shadow: 0 8px 26px rgba(4, 6, 18, 0.55), inset 0 0 14px rgba(145, 105, 255, 0.12);
transition: transform 0.28s cubic-bezier(0.22, 1, 0.36, 1), border-color 0.25s ease, box-shadow 0.25s ease, background 0.25s ease;
animation: movieListSoftBreath 8s cubic-bezier(0.25, 1, 0.5, 1) infinite alternate;
}
.movie-list-trigger:hover {
transform: translateY(-2px) scale(1.04);
border-color: rgba(175, 155, 255, 0.68);
box-shadow: 0 0 32px rgba(125, 145, 255, 0.35), inset 0 0 16px rgba(0, 242, 254, 0.14);
background: linear-gradient(135deg, rgba(16, 26, 48, 0.92), rgba(28, 18, 52, 0.92));
}
.movie-list-trigger.is-drag-ready {
animation: none;
transform: scale(1.12);
border-color: rgba(145, 195, 255, 0.78);
box-shadow:
0 0 28px rgba(0, 242, 254, 0.35),
0 0 52px rgba(155, 100, 255, 0.32),
inset 0 0 18px rgba(0, 242, 254, 0.2);
}
.movie-list-trigger.is-drag-over {
animation: none;
transform: scale(1.26);
border-color: #ffffff;
background: linear-gradient(135deg, rgba(0, 242, 254, 0.32), rgba(165, 105, 255, 0.38));
box-shadow:
0 0 36px rgba(0, 242, 254, 0.65),
0 0 65px rgba(165, 105, 255, 0.5),
inset 0 0 22px rgba(255, 255, 255, 0.35);
color: #ffffff;
}
.movie-list-trigger:active {
transform: scale(0.96);
}
.movie-list-trigger__icon {
width: 28px;
height: 28px;
display: inline-flex;
align-items: center;
justify-content: center;
}
.movie-list-trigger__icon img {
width: 24px;
height: 24px;
object-fit: contain;
display: block;
opacity: 1;
filter: brightness(0) invert(1) drop-shadow(0 0 4px rgba(255, 255, 255, 0.45));
}
.movie-list-trigger__icon svg {
width: 26px;
height: 26px;
opacity: 0.9;
}
.movie-list-panel {
position: absolute;
right: 0;
bottom: 82px;
width: min(375px, calc(100vw - 32px));
max-height: min(460px, 68vh);
display: flex;
flex-direction: column;
background: linear-gradient(145deg, rgba(11, 17, 34, 0.8), rgba(18, 13, 34, 0.88));
border: 1px solid rgba(135, 175, 255, 0.18);
border-radius: 18px;
box-shadow: 0 20px 45px rgba(4, 6, 18, 0.65), inset 0 0 24px rgba(140, 105, 255, 0.06);
backdrop-filter: blur(18px);
-webkit-backdrop-filter: blur(18px);
color: #edf6ff;
overflow: hidden;
font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}
.movie-list-panel__header {
display: flex;
align-items: center;
justify-content: space-between;
gap: 16px;
padding: 14px 16px 10px;
border-bottom: 1px solid rgba(140, 170, 255, 0.1);
background: transparent;
flex-shrink: 0;
}
.movie-list-panel__header-actions {
display: flex;
align-items: center;
gap: 6px;
}
.movie-list-panel__filter-btn {
width: 28px;
height: 28px;
border-radius: 50%;
border: 1px solid rgba(135, 175, 255, 0.18);
background: rgba(255, 255, 255, 0.03);
color: rgba(210, 230, 255, 0.55);
display: inline-flex;
align-items: center;
justify-content: center;
cursor: pointer;
transition: all 0.2s ease;
}
.movie-list-panel__filter-btn svg {
width: 14px;
height: 14px;
}
.movie-list-panel__filter-btn:hover {
color: #ffffff;
border-color: rgba(165, 145, 255, 0.55);
}
.movie-list-panel__filter-btn.is-active {
color: #74d4ff;
border-color: rgba(116, 212, 255, 0.55);
background: rgba(116, 212, 255, 0.12);
box-shadow: 0 0 12px rgba(116, 212, 255, 0.2);
}
.movie-list-panel__list::-webkit-scrollbar {
width: 5px;
}
.movie-list-panel__list::-webkit-scrollbar-track {
background: transparent;
}
.movie-list-panel__list::-webkit-scrollbar-thumb {
background: linear-gradient(180deg, rgba(0, 242, 254, 0.45), rgba(165, 105, 255, 0.45));
border-radius: 999px;
}
.movie-list-panel__list::-webkit-scrollbar-thumb:hover {
background: rgba(0, 242, 254, 0.65);
}
.movie-list-panel__eyebrow {
margin: 0 0 4px;
font-size: 9px;
letter-spacing: 0.14em;
color: #a996ff;
text-transform: uppercase;
}
.movie-list-panel__list {
list-style: none;
margin: 0;
padding: 0;
flex: 1;
min-height: 0;
overflow-y: auto;
overscroll-behavior: contain;
scrollbar-width: thin;
scrollbar-color: rgba(145, 135, 255, 0.4) transparent;
}
.movie-list-panel__header h3 {
margin: 0;
font-size: 0.96rem;
font-weight: 600;
letter-spacing: 0.03em;
color: rgba(237, 248, 255, 0.9);
}
.movie-list-panel__close {
border: none;
background: transparent;
width: 28px;
height: 28px;
border-radius: 50%;
color: rgba(255, 255, 255, 0.35);
font-size: 1.4rem;
line-height: 1;
cursor: pointer;
}
.movie-list-panel__close:hover {
color: rgba(255, 255, 255, 0.9);
}
.movie-list-panel__state {
padding: 18px 16px;
color: rgba(224, 232, 240, 0.72);
font-size: 0.88rem;
line-height: 1.45;
letter-spacing: 0.01em;
}
.movie-list-panel__state--error {
color: #ff9aa8;
}
.movie-list-panel__item {
position: relative;
display: flex;
gap: 12px;
align-items: center;
padding: 10px 14px 10px 16px;
border-bottom: 1px solid rgba(140, 170, 255, 0.07);
background: transparent;
transition: background 0.2s ease;
}
.movie-list-panel__item:hover {
background: rgba(135, 155, 255, 0.06);
}
.movie-list-panel__year {
color: #96e6ff;
font-size: 0.74rem;
white-space: nowrap;
}
.movie-list-panel__poster {
width: 48px;
height: 68px;
object-fit: cover;
border-radius: 8px;
background: rgba(255, 255, 255, 0.03);
flex-shrink: 0;
}
.movie-list-panel__details {
flex: 1;
min-width: 0;
}
.movie-list-panel__meta {
display: flex;
align-items: baseline;
gap: 7px;
flex-wrap: wrap;
}
.movie-list-panel__title {
font-weight: 600;
font-size: 0.88rem;
line-height: 1.3;
overflow-wrap: anywhere;
color: rgba(237, 248, 255, 0.96);
}
.movie-list-panel__genres {
margin: 4px 0 0;
font-size: 0.72rem;
line-height: 1.35;
color: rgba(224, 232, 240, 0.55);
}
/* ============================================================
ИКОНКА СТАТУСА СПРАВА И ВЫПАДАЮЩИЙ ВЫБОР
============================================================ */
.status-control {
position: relative;
flex-shrink: 0;
display: flex;
align-items: center;
}
.status-icon-btn,
.status-popover__option {
width: 30px;
height: 30px;
border-radius: 50%;
border: 1px solid transparent;
display: inline-flex;
align-items: center;
justify-content: center;
cursor: pointer;
transition: transform 0.2s ease, background 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease;
}
.status-icon-btn svg,
.status-popover__option svg {
width: 15px;
height: 15px;
}
.status-icon-btn:hover,
.status-popover__option:hover {
transform: scale(1.1);
}
/* Цветовые акценты для каждого статуса */
.status--planned {
color: #74d4ff;
background: rgba(116, 212, 255, 0.12);
border-color: rgba(116, 212, 255, 0.35);
box-shadow: 0 0 12px rgba(116, 212, 255, 0.14);
}
.status--watching {
color: #c099ff;
background: rgba(192, 153, 255, 0.14);
border-color: rgba(192, 153, 255, 0.4);
box-shadow: 0 0 12px rgba(192, 153, 255, 0.18);
}
.status--watched {
color: #6ee7b7;
background: rgba(110, 231, 183, 0.14);
border-color: rgba(110, 231, 183, 0.4);
box-shadow: 0 0 12px rgba(110, 231, 183, 0.18);
}
.status--abandoned {
  color: #fda4af;
  background: rgba(253, 164, 175, 0.12);
  border-color: rgba(253, 164, 175, 0.35);
  box-shadow: 0 0 12px rgba(253, 164, 175, 0.14);
}
.status-popover {
position: absolute;
right: 36px;
top: 50%;
transform: translateY(-50%);
display: flex;
align-items: center;
gap: 6px;
padding: 5px 7px;
border-radius: 999px;
background: rgba(12, 16, 32, 0.96);
border: 1px solid rgba(155, 175, 255, 0.28);
box-shadow: 0 8px 24px rgba(0, 0, 0, 0.65), 0 0 16px rgba(130, 120, 255, 0.2);
z-index: 10;
}
.status-popover__option.is-current {
box-shadow: 0 0 14px currentColor;
border-color: currentColor;
}
.status-popover-enter-active,
.status-popover-leave-active {
transition: opacity 0.16s ease, transform 0.16s ease;
}
.status-popover-enter-from,
.status-popover-leave-to {
opacity: 0;
transform: translateY(-50%) translateX(6px) scale(0.95);
}
@keyframes movieListSoftBreath {
0% {
box-shadow: 0 6px 22px rgba(4, 6, 18, 0.5), 0 0 18px rgba(0, 242, 254, 0.08);
border-color: rgba(120, 180, 255, 0.22);
}
100% {
box-shadow: 0 8px 28px rgba(4, 6, 18, 0.6), 0 0 28px rgba(155, 100, 255, 0.2);
border-color: rgba(170, 135, 255, 0.45);
}
}
.movie-list-panel-enter-active,
.movie-list-panel-leave-active {
transition: opacity 0.18s ease, transform 0.18s ease;
}
.movie-list-panel-enter-from,
.movie-list-panel-leave-to {
opacity: 0;
transform: translateY(10px) scale(0.98);
}
.movie-list-panel-enter-to,
.movie-list-panel-leave-from {
opacity: 1;
transform: translateY(0) scale(1);
}

</style>
