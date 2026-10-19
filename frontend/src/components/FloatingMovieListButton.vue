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
          <path d="M5 6.75A2.75 2.75 0 0 1 7.75 4h8.5A2.75 2.75 0 0 1 19 6.75v10.5A2.75 2.75 0 0 1 16.25 20h-8.5A2.75 2.75 0 0 1 5 17.25V6.75Zm2.75-.75a.75.75 0 0 0-.75.75v10.5c0 .41.34.75.75.75h8.5a.75.75 0 0 0 .75-.75V6.75a.75.75 0 0 0-.75-.75h-8.5Zm1.5 2.5h5.5M8.25 12h7.5M8.25 15h4.5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/>
        </svg>
      </span>
    </button>

    <Transition name="movie-list-panel">
      <aside v-if="isOpen" class="movie-list-panel">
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
    iconSrc: new URL('../assets/movie-list-ticket-icon.svg', import.meta.url).href,
  },
);

const route = useRoute();
const { user } = useAuth();
const isOpen = ref(false);
const loading = ref(false);
const error = ref('');
const movies = ref<UserMovie[]>([]);

const normalizeMoviePayload = (movie: Partial<UserMovie> & {
  title?: string;
  title_ru?: string;
  year?: number | string | null;
  genres_name?: string | null;
  genres?: string[] | string | null;
  users_id?: number | string | null;
  link?: string | null;
  poster?: string | null;
  comment?: string | null;
}) => ({
  users_id: user.value?.users_id,
  title: movie.title || movie.title_ru || 'Без названия',
  year: Number(movie.year ?? 0) || undefined,
  link: movie.link || '',
  poster: movie.poster || '',
  comment: movie.comment || 'Добавлено из рекомендаций ИИ',
  genres_name: Array.isArray(movie.genres)
    ? movie.genres.join(', ')
    : typeof movie.genres === 'string'
      ? movie.genres
      : movie.genres_name || '',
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
    const message = err instanceof Error ? err.message : 'Не удалось загрузить список фильмов';
    error.value = message;
    movies.value = [];
  } finally {
    loading.value = false;
  }
};

const addMovie = async (movie: Partial<UserMovie> & { title?: string; title_ru?: string; year?: number | string | null; genres?: string[] | string | null; genres_name?: string | null; users_id?: number | string | null; }) => {
  if (!user.value?.users_id) {
    error.value = 'Авторизуйтесь, чтобы добавить фильм в библиотеку';
    isOpen.value = true;
    return;
  }

  const payload = normalizeMoviePayload(movie);

  if (!payload.title || payload.title === 'Без названия') {
    return;
  }

  try {
    await moviesApi.addMovie(payload);
    await loadMovies();
    isOpen.value = true;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Не удалось добавить фильм в библиотеку';
    error.value = message;
    isOpen.value = true;
  }
};

const handleDrop = async (event: DragEvent) => {
  const rawMovie = event.dataTransfer?.getData('application/json');
  const rawTitle = event.dataTransfer?.getData('text/plain');

  if (!rawMovie && !rawTitle) return;

  try {
    if (rawMovie) {
      const movie = JSON.parse(rawMovie);
      await addMovie(movie);
      return;
    }

    if (rawTitle) {
      await addMovie({ title: rawTitle.trim() });
    }
  } catch {
    // noop
  }
};

const isVisible = computed(() => {
  if (!props.visible) {
    return false;
  }

  if (!props.showOnRoutes.length) {
    return true;
  }

  return props.showOnRoutes.includes(route.path);
});

const closePanel = () => {
  isOpen.value = false;
};

const togglePanel = async () => {
  if (!user.value?.login) {
    error.value = 'Авторизуйтесь, чтобы открыть список фильмов';
    isOpen.value = true;
    return;
  }

  isOpen.value = !isOpen.value;

  if (!isOpen.value || movies.value.length > 0) {
    return;
  }

  await loadMovies();
};

watch(
  () => route.path,
  () => {
    closePanel();
  },
);

watch(
  () => user.value?.login,
  async (login) => {
    if (!login) {
      movies.value = [];
      return;
    }

    await loadMovies();
  },
  { immediate: true },
);

defineExpose({
  addMovie,
});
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
  background: rgba(6, 9, 10, 0.85);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border: 1.5px solid rgba(0, 242, 254, 0.2);
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  color: rgba(240, 252, 253, 0.85);
  transition: transform 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease, background 0.2s ease;
  animation: movieListSoftBreath 8s cubic-bezier(0.25, 1, 0.5, 1) infinite alternate;
}

.movie-list-trigger:hover {
  transform: translateY(-2px) scale(1.04);
  border-color: rgba(240, 252, 253, 0.6);
  box-shadow: 0 0 35px rgba(0, 242, 254, 0.3), inset 0 0 15px rgba(255, 255, 255, 0.08);
  background: rgba(6, 9, 10, 0.9);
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
  background: rgba(12, 16, 20, 0.46);
  border: 1px solid rgba(0, 242, 254, 0.08);
  border-radius: 16px;
  box-shadow: none;
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  color: #edf9ff;
  overflow: hidden;
  font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}

.movie-list-panel__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 14px 16px 10px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.04);
  background: transparent;
}

.movie-list-panel__eyebrow {
  margin: 0 0 4px;
  font-size: 9px;
  letter-spacing: 0.14em;
  color: rgba(0, 242, 254, 0.68);
  text-transform: uppercase;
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

.movie-list-panel__list {
  list-style: none;
  margin: 0;
  padding: 0;
  max-height: 380px;
  overflow-y: auto;
}

.movie-list-panel__item {
  display: flex;
  gap: 12px;
  align-items: center;
  padding: 10px 16px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.03);
  background: transparent;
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

.movie-list-panel__year {
  color: rgba(0, 242, 254, 0.7);
  font-size: 0.74rem;
  white-space: nowrap;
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
