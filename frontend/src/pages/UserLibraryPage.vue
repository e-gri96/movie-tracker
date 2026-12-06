<template>
  <div class="library-page">
    <div class="library-container">
      <!-- ШАПКА БИБЛИОТЕКИ -->
      <header class="library-header">
        <div>
          <span class="hud-eyebrow">PERSONAL ARCHIVE // COLLECTION MATRIX</span>
          <h1 class="library-title">Моя библиотека фильмов</h1>
        </div>

        <div class="header-controls">
          <div class="search-box">
            <input
              v-model="searchQuery"
              type="text"
              placeholder="Поиск по названию или жанру..."
              class="hud-search-input"
            />
          </div>

          <router-link to="/profile" class="back-profile-btn">
            <span>← Профиль</span>
          </router-link>
        </div>
      </header>

      <!-- ФИЛЬТРЫ ПО СТАТУСАМ -->
      <div class="status-tabs-bar">
        <button
          v-for="tab in statusTabs"
          :key="tab.value"
          type="button"
          class="status-tab-btn"
          :class="{ 'is-active': activeFilter === tab.value }"
          @click="activeFilter = tab.value"
        >
          {{ tab.label }}
          <span class="tab-count">{{ getTabCount(tab.value) }}</span>
        </button>
      </div>

      <!-- СПИСОК ФИЛЬМОВ -->
      <div v-if="loadingMovies" class="empty-library">Сканирование личного архива...</div>

      <div v-else-if="filteredMovies.length === 0" class="empty-library">
        В этом разделе пока нет фильмов. Добавьте их через AI-чат или шар предсказаний на главной.
      </div>

      <div v-else class="movies-grid">
        <article v-for="movie in filteredMovies" :key="movie.movies_id" class="movie-card">
          <div class="movie-card-main">
            <img v-if="movie.poster" :src="movie.poster" :alt="movie.title" class="movie-poster" />
            <div v-else class="movie-poster is-empty">🎬</div>

            <div class="movie-info">
              <div class="movie-title-row">
                <h3 class="movie-title">{{ movie.title }}</h3>
                <span class="movie-year">{{ movie.year || '—' }}</span>
              </div>

              <div v-if="movie.genres?.length" class="movie-genres">
                <span v-for="g in movie.genres.slice(0, 3)" :key="g" class="genre-chip">{{ g }}</span>
              </div>

              <div class="status-select-wrap">
                <label class="mini-lbl">Статус:</label>
                <div class="status-select-box">
                  <select
                    :value="movie.status || 'planned'"
                    class="status-select"
                    @change="handleStatusChange(movie, ($event.target as HTMLSelectElement).value)"
                  >
                    <option value="planned">В планах</option>
                    <option value="watching">Смотрю</option>
                    <option value="watched">Просмотрено</option>
                    <option value="abandoned">Брошено</option>
                  </select>
                </div>
              </div>

            </div>
          </div>

          <div class="movie-card-actions">
            <button
              type="button"
              class="card-action-btn"
              :class="{ 'is-rated': isMovieRated(movie.movies_id) }"
              @click="openRatingModal(movie)"
            >
              {{ isMovieRated(movie.movies_id) ? '★ Оценено' : '☆ Оценить' }}
            </button>
            <button
              type="button"
              class="card-action-btn is-recommend"
              :class="{ 'is-recommended': movie.is_recommended }"
              @click="openRecommendModal(movie)"
            >
              {{ movie.is_recommended ? '✦ В рекомендациях' : '✦ Советовать в ленту' }}
            </button>
            <a
              v-if="movie.link"
              :href="movie.link"
              target="_blank"
              rel="noopener noreferrer"
              class="card-action-link"
              title="Открыть источник"
            >
              ↗
            </a>
          </div>
        </article>
      </div>
    </div>

    <!-- МОДАЛКА 1: 6-КРИТЕРИАЛЬНАЯ ОЦЕНКА ФИЛЬМА -->
    <Transition name="fade">
      <div v-if="ratingModalMovie" class="hud-modal-overlay" @click.self="ratingModalMovie = null">
        <div class="hud-modal">
          <button class="modal-close-btn" @click="ratingModalMovie = null">✕</button>
          <span class="panel-kicker">NEURAL EVALUATION</span>
          <h3 class="modal-head-title">Оценить «{{ ratingModalMovie.title }}»</h3>

          <form class="hud-form" @submit.prevent="submitRating">
            <div class="sliders-grid">
              <div v-for="crit in ratingCriteria" :key="crit.key" class="slider-item">
                <div class="slider-top">
                  <span>{{ crit.label }}</span>
                  <strong class="slider-val">{{ ratingForm[crit.key] }} / 10</strong>
                </div>
                <input
                  v-model.number="ratingForm[crit.key]"
                  type="range"
                  min="1"
                  max="10"
                  step="1"
                  class="neon-range"
                />
              </div>
            </div>

            <div class="form-row">
              <label class="field-label">Впечатление от просмотра</label>
              <textarea
                v-model="ratingForm.comment"
                rows="2"
                placeholder="Короткая рецензия..."
                class="hud-input hud-textarea"
              />
            </div>

            <button type="submit" class="btn-neon-primary" :disabled="submittingModal">
              {{ submittingModal ? 'Отправка...' : 'Сохранить оценку' }}
            </button>
          </form>
        </div>
      </div>
    </Transition>

    <!-- МОДАЛКА 2: СОВЕТОВАТЬ К ПРОСМОТРУ -->
    <Transition name="fade">
      <div v-if="recommendModalMovie" class="hud-modal-overlay" @click.self="recommendModalMovie = null">
        <div class="hud-modal">
          <button class="modal-close-btn" @click="recommendModalMovie = null">✕</button>
          <span class="panel-kicker">COMMUNITY BROADCAST</span>
          <h3 class="modal-head-title">Советовать «{{ recommendModalMovie.title }}»</h3>
          <p class="modal-desc">
            Фильм появится в левой панели «Советуют посмотреть» на главной странице вместе с вашим комментарием.
          </p>

          <form class="hud-form" @submit.prevent="submitRecommendation">
            <div class="form-row">
              <label class="field-label">Почему стоит посмотреть? *</label>
              <textarea
                v-model="recommendComment"
                rows="3"
                placeholder="Напишите, чем цепляет этот фильм..."
                class="hud-input hud-textarea"
                required
              />
            </div>

            <div class="modal-btn-row">
              <button type="submit" class="btn-neon-primary" :disabled="submittingModal">
                {{ submittingModal ? 'Публикация...' : 'Опубликовать совет' }}
              </button>
              <button
                type="button"
                class="btn-neon-ghost"
                :disabled="submittingModal"
                @click="removeRecommendation"
              >
                Снять с рекомендации
              </button>
            </div>
          </form>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, reactive, ref } from 'vue';
import { useAuth } from '@/composables/useAuth';
import { moviesApi, type UserMovie } from '@/api/moviesApi';

type MovieId = string // или просто string, если везде точно строки

type LibraryMovie = Omit<UserMovie, 'movies_id'> & {
  movies_id: string;
  is_recommended?: boolean;
  recommend_comment?: string | null;
};

const { user } = useAuth();

const userMovies = ref<LibraryMovie[]>([]);
const loadingMovies = ref(false);
const searchQuery = ref('');
const activeFilter = ref<'all' | 'planned' | 'watching' | 'watched' | 'abandoned'>('all');

const statusTabs = [
  { value: 'all', label: 'Все' },
  { value: 'planned', label: 'В планах' },
  { value: 'watching', label: 'Смотрю' },
  { value: 'watched', label: 'Просмотрено' },
  { value: 'abandoned', label: 'Брошено' },
] as const;

const ratedMovieIds = ref<MovieId[]>([]);

const isMovieRated = (movieId: MovieId) => ratedMovieIds.value.includes(movieId);

// Сортировка только для страницы личной библиотеки: сначала непросмотренные, затем остальные
const filteredMovies = computed(() => {
  const q = searchQuery.value.trim().toLowerCase();

  const list = userMovies.value.filter((movie) => {
    const statusOk = activeFilter.value === 'all' || (movie.status || 'planned') === activeFilter.value;
    if (!statusOk) return false;
    if (!q) return true;

    const titleMatch = String(movie.title || '').toLowerCase().includes(q);
    const genreMatch = (movie.genres || []).some((g) => String(g).toLowerCase().includes(q));
    return titleMatch || genreMatch;
  });

  return [...list].sort((a, b) => {
    const aWatched = (a.status || 'planned') === 'watched' ? 1 : 0;
    const bWatched = (b.status || 'planned') === 'watched' ? 1 : 0;
    return aWatched - bWatched;
  });
});

const getTabCount = (tab: string) => {
  if (tab === 'all') return userMovies.value.length;
  return userMovies.value.filter((m) => (m.status || 'planned') === tab).length;
};

const loadMovies = async () => {
  loadingMovies.value = true;
  try {
    const [moviesRes, ratingsRes] = await Promise.allSettled([
      moviesApi.getUserMovies(),
      moviesApi.getUserRatings(),
    ]);

    if (moviesRes.status === 'fulfilled' && Array.isArray(moviesRes.value)) {
      userMovies.value = moviesRes.value as LibraryMovie[];
    }

    if (ratingsRes.status === 'fulfilled' && Array.isArray(ratingsRes.value)) {
      ratedMovieIds.value = ratingsRes.value.map((r) => String(r.movies_id));
    }
  } finally {
    loadingMovies.value = false;
  }
};


const handleStatusChange = async (movie: LibraryMovie, newStatus: string) => {
  if (!user.value?.users_id) return;
  const oldStatus = movie.status;
  movie.status = newStatus;
  try {
    await moviesApi.updateStatus({
      movies_id: movie.movies_id,
      users_id: user.value.users_id,
      status: newStatus,
    });
  } catch {
    movie.status = oldStatus;
  }
};

// Модалка оценок
const ratingModalMovie = ref<LibraryMovie | null>(null);
const submittingModal = ref(false);
const ratingCriteria = [
  { key: 'screenplay', label: 'Сценарий' },
  { key: 'directing', label: 'Режиссура' },
  { key: 'acting', label: 'Актёрская игра' },
  { key: 'atmosphere', label: 'Атмосфера' },
  { key: 'sound', label: 'Звук и музыка' },
  { key: 'emotional_impact', label: 'Эмоциональный отклик' },
] as const;

const ratingForm = reactive({
  screenplay: 8,
  directing: 8,
  acting: 8,
  atmosphere: 8,
  sound: 8,
  emotional_impact: 8,
  comment: '',
});

const openRatingModal = (movie: LibraryMovie) => {
  ratingModalMovie.value = movie;
  ratingForm.comment = '';
};

const submitRating = async () => {
  if (!ratingModalMovie.value || !user.value?.users_id) return;
  submittingModal.value = true;
  try {
    await moviesApi.addRatings({
      movies_id: ratingModalMovie.value.movies_id,
      users_id: user.value.users_id,
      ...ratingForm,
    });
    if (!ratedMovieIds.value.includes(ratingModalMovie.value.movies_id)) ratedMovieIds.value.push(ratingModalMovie.value.movies_id)
    ratingModalMovie.value = null;
  } finally {
    submittingModal.value = false;
  }
};

// Модалка «Советовать к просмотру»
const recommendModalMovie = ref<LibraryMovie | null>(null);
const recommendComment = ref('');

const openRecommendModal = (movie: LibraryMovie) => {
  recommendModalMovie.value = movie;
  recommendComment.value = movie.recommend_comment || ''; // подставляем текущий текст, если есть
};

const submitRecommendation = async () => {
  if (!recommendModalMovie.value) return;
  submittingModal.value = true;
  try {
    await moviesApi.setRecommendation(recommendModalMovie.value.movies_id, {
      is_recommended: true,
      recommend_comment: recommendComment.value,
    });
    recommendModalMovie.value.is_recommended = true;
    recommendModalMovie.value.recommend_comment = recommendComment.value;
    recommendModalMovie.value = null;
  } finally {
    submittingModal.value = false;
  }
};

const removeRecommendation = async () => {
  if (!recommendModalMovie.value) return;
  submittingModal.value = true;
  try {
    await moviesApi.setRecommendation(recommendModalMovie.value.movies_id, {
      is_recommended: false,
      recommend_comment: null,
    });
    recommendModalMovie.value.is_recommended = false;
    recommendModalMovie.value.recommend_comment = null;
    recommendModalMovie.value = null;
  } finally {
    submittingModal.value = false;
  }
};

onMounted(() => {
  moviesApi.getUserRatings()
  loadMovies()
  });
</script>

<style scoped>
.library-page {
  min-height: 100vh;
  padding: 42px 36px 110px 124px;
  color: #eef6ff;
  font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}

.library-container {
  max-width: 1240px;
  margin: 0 auto;
  display: flex;
  flex-direction: column;
  gap: 22px;
}

.library-header {
  display: flex;
  align-items: flex-end;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 16px;
}

.hud-eyebrow,
.panel-kicker {
  display: block;
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: 0.16em;
  color: #9beeff;
  text-transform: uppercase;
  margin-bottom: 4px;
}

.library-title {
  margin: 0;
  font-size: 1.9rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  background: linear-gradient(90deg, #dff6ff 0%, #ffffff 50%, #cbb6ff 100%);
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
}

.header-controls {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}

.hud-search-input {
  width: 260px;
  padding: 10px 16px;
  border-radius: 999px;
  background: rgba(10, 16, 32, 0.75);
  backdrop-filter: blur(14px);
  border: 1px solid rgba(145, 185, 255, 0.28);
  color: #eef6ff;
  font-size: 13px;
  outline: none;
  transition: border-color 0.25s ease, box-shadow 0.25s ease;
}

.hud-search-input:focus {
  border-color: #00f2fe;
  box-shadow: 0 0 16px rgba(0, 242, 254, 0.22);
}

.back-profile-btn {
  padding: 10px 18px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(165, 190, 255, 0.3);
  color: #e6f2ff;
  font-size: 12.5px;
  font-weight: 600;
  text-decoration: none;
  transition: all 0.2s ease;
}

.back-profile-btn:hover {
  border-color: #ffffff;
  color: #ffffff;
}

.status-tabs-bar {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}

.status-tab-btn {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 8px 16px;
  border-radius: 999px;
  background: rgba(10, 16, 32, 0.68);
  backdrop-filter: blur(12px);
  border: 1px solid rgba(145, 180, 255, 0.22);
  color: rgba(220, 234, 252, 0.78);
  font-size: 12.5px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.status-tab-btn.is-active {
  border-color: #00f2fe;
  background: linear-gradient(135deg, rgba(0, 242, 254, 0.22), rgba(155, 95, 255, 0.28));
  color: #ffffff;
  box-shadow: 0 0 18px rgba(0, 242, 254, 0.2);
}

.tab-count {
  font-size: 11px;
  color: #9beeff;
}

.empty-library {
  padding: 56px 20px;
  border-radius: 20px;
  background: linear-gradient(145deg, rgba(12, 18, 34, 0.65), rgba(20, 14, 38, 0.74));
  border: 1px solid rgba(145, 185, 255, 0.2);
  text-align: center;
  color: rgba(215, 228, 248, 0.68);
  font-size: 0.95rem;
}

.movies-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(320px, 1fr));
  gap: 18px;
}

.movie-card {
  padding: 16px;
  border-radius: 18px;
  background: linear-gradient(145deg, rgba(12, 18, 34, 0.75), rgba(20, 14, 38, 0.82));
  backdrop-filter: blur(16px);
  border: 1px solid rgba(145, 185, 255, 0.22);
  box-shadow: 0 14px 34px rgba(4, 6, 18, 0.55);
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  gap: 14px;
  transition: border-color 0.25s ease, transform 0.25s ease;
}

.movie-card:hover {
  border-color: rgba(175, 165, 255, 0.55);
  transform: translateY(-2px);
}

.movie-card-main {
  display: flex;
  gap: 14px;
}

.movie-poster {
  width: 68px;
  height: 98px;
  border-radius: 9px;
  object-fit: cover;
  flex-shrink: 0;
  border: 1px solid rgba(185, 215, 255, 0.3);
}

.movie-poster.is-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.05);
  font-size: 24px;
}

.movie-info {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.movie-title-row {
  display: flex;
  align-items: baseline;
  justify-content: space-between;
  gap: 8px;
}

.movie-title {
  margin: 0;
  font-size: 0.98rem;
  font-weight: 700;
  color: #ffffff;
}

.movie-year {
  font-size: 0.78rem;
  color: #cbb6ff;
  flex-shrink: 0;
}

.movie-genres {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
}

.genre-chip {
  padding: 2px 8px;
  border-radius: 999px;
  font-size: 9.5px;
  background: rgba(255, 255, 255, 0.07);
  color: #d6e8ff;
}

.status-select-wrap {
  display: flex;
  align-items: center;
  gap: 8px;
  margin-top: auto;
}

.mini-lbl {
  font-size: 11px;
  color: rgba(210, 226, 248, 0.6);
}

.status-select {
  padding: 4px 10px;
  border-radius: 8px;
  background: rgba(16, 24, 48, 0.92);
  border: 1px solid rgba(145, 185, 255, 0.3);
  color: #9beeff;
  font-size: 11.5px;
  outline: none;
  cursor: pointer;
}

.movie-card-actions {
  display: flex;
  align-items: center;
  gap: 8px;
  padding-top: 10px;
  border-top: 1px solid rgba(145, 185, 255, 0.14);
}

.card-action-btn {
  flex: 1;
  padding: 7px 10px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(155, 195, 255, 0.25);
  color: #e6f2ff;
  font-size: 11px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
}

.card-action-btn:hover {
  border-color: #00f2fe;
  color: #ffffff;
}

.card-action-btn.is-recommend:hover {
  border-color: #c49bff;
  background: rgba(165, 105, 255, 0.18);
}

.card-action-link {
  width: 30px;
  height: 30px;
  border-radius: 50%;
  border: 1px solid rgba(155, 195, 255, 0.25);
  color: #9beeff;
  display: flex;
  align-items: center;
  justify-content: center;
  text-decoration: none;
  font-size: 13px;
  flex-shrink: 0;
  transition: all 0.2s ease;
}

.card-action-link:hover {
  border-color: #ffffff;
  color: #ffffff;
}

/* МОДАЛКИ */
.hud-modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(5, 7, 16, 0.8);
  backdrop-filter: blur(10px);
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.hud-modal {
  position: relative;
  width: 100%;
  max-width: 460px;
  padding: 28px;
  border-radius: 20px;
  background: linear-gradient(145deg, rgba(13, 20, 42, 0.94), rgba(24, 15, 46, 0.96));
  border: 1px solid rgba(165, 190, 255, 0.35);
  box-shadow: 0 24px 60px rgba(0, 0, 0, 0.85);
}

.modal-close-btn {
  position: absolute;
  top: 14px;
  right: 16px;
  background: none;
  border: none;
  color: rgba(255, 255, 255, 0.5);
  font-size: 18px;
  cursor: pointer;
}

.modal-head-title {
  margin: 0 0 12px;
  font-size: 1.2rem;
  color: #ffffff;
}

.modal-desc {
  margin: 0 0 14px;
  font-size: 0.82rem;
  line-height: 1.45;
  color: rgba(220, 234, 252, 0.75);
}

.hud-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.form-row {
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.field-label {
  font-size: 11px;
  color: rgba(210, 226, 248, 0.72);
}

.hud-input {
  width: 100%;
  box-sizing: border-box;
  padding: 10px 14px;
  background: rgba(8, 12, 24, 0.68);
  border: 1px solid rgba(135, 175, 255, 0.2);
  border-radius: 10px;
  color: #edf6ff;
  font-size: 13px;
  outline: none;
}

.hud-textarea {
  resize: vertical;
  font-family: inherit;
}

.sliders-grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
}

.slider-item {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.slider-top {
  display: flex;
  justify-content: space-between;
  font-size: 11.5px;
  color: rgba(226, 238, 255, 0.85);
}

.slider-val {
  color: #00f2fe;
}

.neon-range {
  accent-color: #00f2fe;
  cursor: pointer;
}

.modal-btn-row {
  display: flex;
  gap: 10px;
}

.btn-neon-primary {
  padding: 10px 20px;
  border-radius: 999px;
  background: linear-gradient(135deg, rgba(0, 242, 254, 0.25), rgba(155, 95, 255, 0.34));
  border: 1px solid rgba(185, 210, 255, 0.5);
  color: #ffffff;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
}

.btn-neon-ghost {
  padding: 10px 18px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(165, 190, 255, 0.3);
  color: #e6f2ff;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
}

@media (max-width: 960px) {
  .library-page {
    padding: 28px 20px 100px;
  }
}


.status-select-box {
  position: relative;
  display: inline-flex;
  align-items: center;
}

.status-select-box::after {
  content: '▾';
  position: absolute;
  right: 7px;
  font-size: 10px;
  color: #9beeff;
  pointer-events: none;
}

.status-select {
  appearance: none;
  -webkit-appearance: none;
  padding: 4px 19px 4px 8px;
  border-radius: 8px;
  background: rgba(16, 24, 48, 0.9);
  border: 1px solid rgba(145, 185, 255, 0.3);
  color: #9beeff;
  font-size: 11.5px;
  outline: none;
  cursor: pointer;
}

.card-action-btn.is-rated {
  border-color: rgba(110, 231, 183, 0.55);
  background: linear-gradient(135deg, rgba(0, 242, 254, 0.14), rgba(110, 231, 183, 0.16));
  color: #8cf5d2;
  box-shadow: 0 0 14px rgba(110, 231, 183, 0.2);
}

.card-action-btn.is-recommended {
  border-color: rgba(196, 155, 255, 0.65);
  background: linear-gradient(135deg, rgba(155, 95, 255, 0.22), rgba(196, 155, 255, 0.25));
  color: #e2ccff;
  box-shadow: 0 0 14px rgba(165, 105, 255, 0.25);
}

</style>
