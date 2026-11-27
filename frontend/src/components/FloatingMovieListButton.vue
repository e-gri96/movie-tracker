<template>
  <div v-if="isVisible" class="movie-list-floating-button" @dragover.prevent @drop="handleDrop">
    <button
      type="button"
      class="movie-list-trigger"
      :aria-label="title"
      @click="togglePanel"
    >
      <span class="movie-list-trigger__icon">
        <img v-if="iconSrc" :src="iconSrc" :alt="title" />
        <svg v-else viewBox="0 0 24 24" aria-hidden="true" focusable="false">
          <!-- Перекладина холста-спинки (толще остального — именно она "делает" стульчика) -->
          <path d="M6 4h12"
                fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/>
          <!-- Боковые стойки спинки -->
          <path d="M6 4v7M18 4v7"
                fill="none" stroke="currentColor" stroke-width="1.7"
                stroke-linecap="round" stroke-linejoin="round"/>
          <!-- Сиденье -->
          <path d="M4.5 11h15v2h-15z"
                fill="none" stroke="currentColor" stroke-width="1.7"
                stroke-linecap="round" stroke-linejoin="round"/>
          <!-- Складные Х-ножки -->
          <path d="M4.5 13l15 8.5M19.5 13l-15 8.5"
                fill="none" stroke="currentColor" stroke-width="1.7"
                stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </span>
    </button>

    <Transition name="movie-list-panel">
      <aside v-if="isOpen" class="movie-list-panel" @wheel.stop>
        <div class="movie-list-panel__header">
          <div>
            <p class="movie-list-panel__eyebrow">Личная библиотека</p>
            <h3>{{ title }}</h3>
          </div>
          <button type="button" class="movie-list-panel__close" @click.stop="closePanel" aria-label="Закрыть список">
            ×
          </button>
        </div>

        <div v-if="loading" class="movie-list-panel__state">Загрузка фильмов…</div>
        <div v-else-if="error" class="movie-list-panel__state movie-list-panel__state--error">{{ error }}</div>
        <ul v-else-if="movies.length" class="movie-list-panel__list">
          <li v-for="movie in movies" :key="`${movie.title}-${movie.year ?? 'unknown'}`" class="movie-list-panel__item">
            <img v-if="movie.poster" :src="movie.poster" :alt="movie.title" class="movie-list-panel__poster" />
            <div class="movie-list-panel__details">
              <div class="movie-list-panel__meta">
                <span class="movie-list-panel__title">{{ movie.title }}</span>
                <span v-if="movie.year" class="movie-list-panel__year">{{ movie.year }}</span>
              </div>
              <p v-if="movie.genres && movie.genres.length" class="movie-list-panel__genres">{{ movie.genres.join(', ') }}</p>
              <p v-if="movie.status" class="movie-list-panel__status">{{ movie.status }}</p>
            </div>
          </li>
        </ul>
        <div v-else class="movie-list-panel__state">У вас пока нет фильмов в библиотеке.</div>
      </aside>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue';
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

const route = useRoute();
const { user } = useAuth();
const isOpen = ref(false);
const loading = ref(false);
const error = ref('');
const movies = ref<UserMovie[]>([]);

type RecommendedMovieInput = Partial<UserMovie> & {
  movies_id?: number;
  title?: string;
  title_ru?: string;
  year?: number | string | null;
};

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

// Личная библиотека: фильм уже в movies (movies_id пришёл от ИИ),
// мы создаём только запись в watch_history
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

const closePanel = () => { isOpen.value = false; };

const togglePanel = async () => {
  if (!user.value?.login) {
    error.value = 'Авторизуйтесь, чтобы открыть список фильмов';
    isOpen.value = true;
    return;
  }
  isOpen.value = !isOpen.value;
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
  transition: transform 0.25s ease, border-color 0.25s ease, box-shadow 0.25s ease, background 0.25s ease;
  animation: movieListSoftBreath 8s cubic-bezier(0.25, 1, 0.5, 1) infinite alternate;
}

.movie-list-trigger:hover {
  transform: translateY(-2px) scale(1.04);
  border-color: rgba(175, 155, 255, 0.68);
  box-shadow: 0 0 32px rgba(125, 145, 255, 0.35), inset 0 0 16px rgba(0, 242, 254, 0.14);
  background: linear-gradient(135deg, rgba(16, 26, 48, 0.92), rgba(28, 18, 52, 0.92));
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
  width: min(360px, calc(100vw - 32px));
  max-height: min(460px, 68vh);
  display: flex;
  flex-direction: column;
  background: linear-gradient(145deg, rgba(11, 17, 34, 0.76), rgba(18, 13, 34, 0.84));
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
  color: rgba(255, 255, 255, 0.32);
  font-size: 1.4rem;
  cursor: pointer;
}

.movie-list-panel__close:hover {
  color: rgba(255, 255, 255, 0.9);
}

.movie-list-panel__state {
  padding: 18px 16px;
  color: rgba(224, 232, 240, 0.72);
  font-size: 0.9rem;
  letter-spacing: 0.01em;
}

.movie-list-panel__state--error {
  color: #ff9aa8;
}

.movie-list-panel__item {
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 10px 16px;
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

.movie-list-panel__poster {
  width: 52px;
  height: 72px;
  object-fit: cover;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.03);
  flex-shrink: 0;
  box-shadow: none;
}

.movie-list-panel__details {
  flex: 1;
  min-width: 0;
}

.movie-list-panel__meta {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.movie-list-panel__title {
  font-weight: 600;
  line-height: 1.3;
  overflow-wrap: anywhere;
  color: rgba(237, 248, 255, 0.96);
}

.movie-list-panel__genres,
.movie-list-panel__status {
  margin: 5px 0 0;
  font-size: 0.72rem;
  line-height: 1.4;
  color: rgba(224, 232, 240, 0.58);
}

@keyframes movieListSoftBreath {
  0% {
    box-shadow: 0 0 20px rgba(0, 242, 254, 0.03), 0 0 40px rgba(0, 242, 254, 0.01);
    border-color: rgba(0, 242, 254, 0.15);
  }
  100% {
    box-shadow: 0 0 35px rgba(0, 242, 254, 0.1), 0 0 70px rgba(0, 242, 254, 0.04);
    border-color: rgba(0, 242, 254, 0.3);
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
