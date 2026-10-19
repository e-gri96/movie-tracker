<template>
  <div v-if="isVisible" class="movie-list-floating-button">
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
    iconSrc: new URL('../assets/movie-list-icon.png', import.meta.url).href,
  },
);

const route = useRoute();
const { user } = useAuth();
const isOpen = ref(false);
const loading = ref(false);
const error = ref('');
const movies = ref<UserMovie[]>([]);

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

  loading.value = true;
  error.value = '';

  try {
    const response = await moviesApi.getUserMovies();
    const result = Array.isArray(response) ? response : [];
    movies.value = result;
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Не удалось загрузить список фильмов';
    error.value = message;
    movies.value = [];
  } finally {
    loading.value = false;
  }
};

watch(
  () => route.path,
  () => {
    closePanel();
  },
);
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
  border: 1px solid rgba(148, 237, 255, 0.18);
  border-radius: 50%;
  background: rgba(8, 14, 19, 0.34);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  box-shadow:
    0 0 0 1px rgba(148, 237, 255, 0.05),
    0 0 18px rgba(0, 242, 254, 0.06);
  color: rgba(240, 252, 253, 0.92);
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  transition: transform 0.2s ease, border-color 0.2s ease, box-shadow 0.2s ease, background 0.2s ease;
}

.movie-list-trigger:hover {
  transform: translateY(-2px) scale(1.03);
  border-color: rgba(0, 242, 254, 0.28);
  background: rgba(10, 18, 22, 0.46);
  box-shadow:
    0 0 0 1px rgba(148, 237, 255, 0.08),
    0 0 22px rgba(0, 242, 254, 0.12);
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
  opacity: 0.94;
  filter: drop-shadow(0 0 5px rgba(0, 242, 254, 0.4));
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
  background: rgba(7, 11, 16, 0.72);
  border: 1px solid rgba(148, 237, 255, 0.12);
  border-radius: 18px;
  box-shadow: 0 20px 38px rgba(0, 0, 0, 0.28), 0 0 22px rgba(0, 242, 254, 0.08);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  color: #edf9ff;
  overflow: hidden;
}

.movie-list-panel__header {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 16px;
  padding: 16px 18px 12px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.08);
  background: rgba(9, 17, 24, 0.8);
}

.movie-list-panel__eyebrow {
  margin: 0 0 4px;
  font-size: 10px;
  letter-spacing: 0.14em;
  color: rgba(156, 210, 224, 0.8);
  text-transform: uppercase;
}

.movie-list-panel__header h3 {
  margin: 0;
  font-size: 1rem;
  font-weight: 700;
}

.movie-list-panel__close {
  border: none;
  background: rgba(255, 255, 255, 0.06);
  width: 30px;
  height: 30px;
  border-radius: 50%;
  color: #fff;
  font-size: 1.5rem;
  cursor: pointer;
}

.movie-list-panel__state {
  padding: 24px 18px;
  color: rgba(220, 238, 255, 0.8);
  font-size: 0.92rem;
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
  align-items: flex-start;
  padding: 12px 16px;
  border-bottom: 1px solid rgba(255, 255, 255, 0.05);
}

.movie-list-panel__poster {
  width: 54px;
  height: 78px;
  object-fit: cover;
  border-radius: 10px;
  background: rgba(255, 255, 255, 0.04);
  flex-shrink: 0;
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
  line-height: 1.35;
  overflow-wrap: anywhere;
}

.movie-list-panel__year {
  color: rgba(130, 191, 217, 0.9);
  font-size: 0.76rem;
  white-space: nowrap;
}

.movie-list-panel__genres,
.movie-list-panel__status {
  margin: 6px 0 0;
  font-size: 0.74rem;
  line-height: 1.45;
  color: rgba(213, 225, 247, 0.78);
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
