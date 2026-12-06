<template>
  <div class="oracle-centerpiece" :class="{ 'has-result': Boolean(movie), 'is-spinning': isSpinning }">
    <!-- БОЛЬШОЙ ЖИВОЙ 3D-ШАР НА CANVAS -->
    <button
      type="button"
      class="oracle-sphere-btn"
      :disabled="isSpinning"
      :title="movie ? 'Нажмите, чтобы предсказать другой фильм' : 'Нажмите на шар предсказаний ИИ'"
      @click="triggerOracle"
    >
      <span class="oracle-ambient-glow" />
      <canvas ref="orbCanvasRef" class="oracle-canvas" width="480" height="480" />

      <!-- Состояние покоя: парящая надпись по центру сферы -->
      <div v-if="!movie && !isSpinning" class="oracle-center-prompt">
        <span class="oracle-prompt-eyebrow">NEURAL ORACLE</span>
        <span class="oracle-prompt-main">AI ШАР</span>
      </div>

      <!-- Состояние поиска -->
      <div v-else-if="isSpinning" class="oracle-center-prompt is-searching">
        <span class="oracle-prompt-eyebrow">СКАНИРУЮ АРХИВЫ</span>
        <span class="oracle-prompt-main">ПОИСК...</span>
      </div>

      <!-- Постер выпавшего фильма внутри сферы -->
      <Transition name="oracle-reveal">
        <div v-if="movie && !isSpinning && movie.poster" :key="movie.title" class="oracle-poster-core">
          <img :src="movie.poster" :alt="movie.title" class="oracle-core-img" />
          <div class="oracle-core-vignette" />
        </div>
      </Transition>
    </button>

    <!-- ПОДПИСЬ В ПОКОЕ -->
    <span v-if="!movie" class="oracle-caption">
      {{ isSpinning ? 'Подбираю идеальный фильм...' : 'Нажмите на сферу для предсказания фильма' }}
    </span>

    <!-- ЭЛЕГАНТНАЯ ПАНЕЛЬ РЕЗУЛЬТАТА ПОД СФЕРОЙ (КОГДА ФИЛЬМ ВЫПАЛ) -->
    <Transition name="oracle-card">
      <div v-if="movie && !isSpinning" class="oracle-result-card">
        <div class="details-top">
          <span class="details-badge">ПРЕДСКАЗАНИЕ ИИ</span>
          <button type="button" class="details-close" aria-label="Сбросить" @click="movie = null">×</button>
        </div>

        <h3 class="details-title">
          {{ movie.title }}
          <span v-if="movie.year" class="details-year">· {{ movie.year }}</span>
        </h3>

        <p v-if="formattedGenres" class="details-genres">{{ formattedGenres }}</p>
        <p v-if="movie.comment" class="details-comment">{{ movie.comment }}</p>

        <div class="details-actions">
          <button
            type="button"
            class="details-btn-save"
            :disabled="isSaved || isSaving"
            @click="saveToLibrary"
          >
            {{ isSaved ? '✓ В библиотеке' : isSaving ? 'Сохранение...' : '+ В библиотеку' }}
          </button>

          <button type="button" class="details-btn-reroll" @click="triggerOracle">
            Ещё раз
          </button>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue';
import { moviesApi, type CatalogMovie, type UserMovie  } from '@/api/moviesApi';
import { useAuth } from '@/composables/useAuth';

type OracleMovie = CatalogMovie & {
  isAiRandom?: boolean;
};

const emit = defineEmits<{
  (e: 'movie-picked', movie: OracleMovie): void;
}>();

const { user } = useAuth();

const orbCanvasRef = ref<HTMLCanvasElement | null>(null);
let rafId: number | null = null;

const movie = ref<OracleMovie | null>(null);
const isSpinning = ref(false);
const isSaving = ref(false);
const savedTitles = ref<string[]>([]);


const formattedGenres = computed(() => {
  const raw = movie.value?.genres;
  if (Array.isArray(raw)) return raw.join(' · ');
  if (typeof raw === 'string') {
    try {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed.join(' · ');
    } catch {
      return raw;
    }
  }
  return '';
});

const userMovies = ref<UserMovie[]>([]);

const loadUserLibrary = async () => {
  if (!user.value?.users_id) {
    userMovies.value = [];
    return;
  }
  try {
    const list = await moviesApi.getUserMovies();
    if (Array.isArray(list)) {
      userMovies.value = list;
    }
  } catch {
    // ignore
  }
};

// Проверяем наличие выпавшего фильма в личной библиотеке СТРОГО ПО НАИМЕНОВАНИЮ
const isSaved = computed(() => {
  if (!movie.value) return false;

  const targetTitle = String(movie.value.title || '').trim().toLowerCase();
  if (!targetTitle) return false;

  if (savedTitles.value.includes(targetTitle)) {
    return true;
  }

  return userMovies.value.some(
    (item) => String(item.title || '').trim().toLowerCase() === targetTitle
  );
});

const saveToLibrary = async () => {
  if (!user.value?.users_id || !movie.value || isSaved.value) return;
  isSaving.value = true;

  try {
    let targetMovieId = movie.value.movies_id;

    // Страховка: если movies_id не пришёл, прогоняем через addMovie (внутри проверка по названию в общей БД)
    if (!targetMovieId) {
      const created = await moviesApi.addMovie({
        users_id: user.value.users_id,
        title: movie.value.title,
        year: movie.value.year,
        link: movie.value.link || null,
        comment: movie.value.comment || null,
        poster: movie.value.poster || null,
        genres: Array.isArray(movie.value.genres) ? movie.value.genres : [],
      });
      targetMovieId = created?.movies_id;
    }

    if (targetMovieId) {
      await moviesApi.addToWatchHistory({
        movies_id: targetMovieId,
        users_id: user.value.users_id,
        status: 'planned',
      });
    }

    savedTitles.value.push(String(movie.value.title || '').trim().toLowerCase());
    await loadUserLibrary();
  } finally {
    isSaving.value = false;
  }
};


const startOrbRender = () => {
  const canvas = orbCanvasRef.value;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  const cx = w / 2;
  const cy = h / 2;
  const radius = 176;

  let t = 0;
  let speedMult = 1;

  const render = () => {
    const targetSpeed = isSpinning.value ? 5.5 : 1;
    speedMult += (targetSpeed - speedMult) * 0.08;
    t += 0.014 * speedMult;

    ctx.clearRect(0, 0, w, h);

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.clip();

    // 1. Глубокая космическая основа сферы
    const baseGrad = ctx.createRadialGradient(cx - 48, cy - 52, 16, cx, cy, radius);
    baseGrad.addColorStop(0, 'rgba(38, 66, 128, 0.88)');
    baseGrad.addColorStop(0.55, 'rgba(16, 22, 52, 0.94)');
    baseGrad.addColorStop(1, 'rgba(7, 9, 22, 0.98)');
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, w, h);

    // 2. Шёлковые световые потоки внутри сферы
    ctx.globalCompositeOperation = 'screen';

    for (let layer = 0; layer < 5; layer++) {
      const phase = t + layer * 1.35;
      const orbX = cx + Math.cos(phase * 0.9) * (48 + layer * 8);
      const orbY = cy + Math.sin(phase * 1.15) * (44 + layer * 6);
      const blobR = 110 + Math.sin(phase * 1.4) * 20;

      const ribbonGrad = ctx.createRadialGradient(orbX, orbY, 4, orbX, orbY, blobR);
      if (layer % 2 === 0) {
        ribbonGrad.addColorStop(0, 'rgba(0, 242, 254, 0.34)');
        ribbonGrad.addColorStop(0.55, 'rgba(65, 145, 255, 0.14)');
        ribbonGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      } else {
        ribbonGrad.addColorStop(0, 'rgba(175, 110, 255, 0.36)');
        ribbonGrad.addColorStop(0.55, 'rgba(115, 65, 220, 0.14)');
        ribbonGrad.addColorStop(1, 'rgba(0, 0, 0, 0)');
      }

      ctx.fillStyle = ribbonGrad;
      ctx.beginPath();
      ctx.arc(orbX, orbY, blobR, 0, Math.PI * 2);
      ctx.fill();
    }

    // 3. Тонкие светящиеся волновые нити внутри стекла
    for (let s = 0; s < 4; s++) {
      ctx.beginPath();
      for (let x = cx - radius; x <= cx + radius; x += 5) {
        const normX = (x - cx) / radius;
        const envelope = Math.cos(normX * (Math.PI / 2));
        const y =
          cy +
          Math.sin(normX * 3.4 + t * 1.6 + s * 1.8) * 38 * envelope +
          Math.cos(normX * 2 - t + s) * 16 * envelope;
        if (x === cx - radius) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      ctx.strokeStyle =
        s === 0
          ? 'rgba(155, 245, 255, 0.28)'
          : s === 1
            ? 'rgba(195, 145, 255, 0.26)'
            : 'rgba(255, 255, 255, 0.14)';
      ctx.lineWidth = 1.8;
      ctx.stroke();
    }

    // 4. Мягкий внутренний световой ободок (Rim Light)
    const rimGrad = ctx.createRadialGradient(cx, cy, radius * 0.68, cx, cy, radius);
    rimGrad.addColorStop(0, 'rgba(0, 0, 0, 0)');
    rimGrad.addColorStop(0.75, 'rgba(130, 195, 255, 0.14)');
    rimGrad.addColorStop(1, 'rgba(205, 235, 255, 0.45)');
    ctx.fillStyle = rimGrad;
    ctx.fillRect(0, 0, w, h);

    ctx.restore();

    // 5. Тонкая внешняя световая кромка
    ctx.strokeStyle = 'rgba(180, 215, 255, 0.36)';
    ctx.lineWidth = 1.6;
    ctx.beginPath();
    ctx.arc(cx, cy, radius, 0, Math.PI * 2);
    ctx.stroke();

    rafId = requestAnimationFrame(render);
  };

  render();
};

const triggerOracle = async () => {
  if (isSpinning.value) return;
  isSpinning.value = true;

  try {
    const aiMovie = await moviesApi.getRandomAiMovie();

    // Нормализуем поля: если пришёл undefined — подставляем null
    const pickedMovie: OracleMovie = {
      ...aiMovie,
      movies_id: aiMovie.movies_id ?? '',
      poster: aiMovie.poster ?? null,
      link: aiMovie.link ?? null,
      comment: aiMovie.comment ?? null,
      genres: Array.isArray(aiMovie.genres) ? aiMovie.genres : [],
      isAiRandom: true,
    };

    movie.value = pickedMovie;
    // Передаем pickedMovie, у него гарантированно тип OracleMovie (не null)
    emit('movie-picked', pickedMovie);
  } catch {
    try {
      const all = await moviesApi.getAllMovies();
      if (Array.isArray(all) && all.length > 0) {
        const pick = all[Math.floor(Math.random() * all.length)]!;
        
        const fallbackMovie: OracleMovie = {
          ...pick,
          poster: pick.poster ?? null,
          link: pick.link ?? null,
          comment: pick.comment ?? null,
          isAiRandom: true,
        };

        movie.value = fallbackMovie;
        // Передаем fallbackMovie (гарантированно не null)
        emit('movie-picked', fallbackMovie);
      }
    } catch {
      // ignore
    }
  } finally {
    isSpinning.value = false;
  }
};

onMounted(async () => {
  startOrbRender();
  await loadUserLibrary();
});

onUnmounted(() => {
  if (rafId) cancelAnimationFrame(rafId);
});
</script>

<style scoped>
.oracle-centerpiece {
  position: relative;
  width: 240px;
  height: 240px;
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 6;
}

.oracle-caption {
  position: absolute;
  top: calc(100% + 16px);
  left: 50%;
  transform: translateX(-50%);
  white-space: nowrap;
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: rgba(205, 228, 255, 0.72);
  text-shadow: 0 0 12px rgba(120, 175, 255, 0.35);
  pointer-events: none;
}

/* Карточка результата абсолютно привязана ПОД сферой — сама сфера стоит неподвижно */
.oracle-result-card {
  position: absolute;
  top: calc(100% + 16px);
  left: 50%;
  transform: translateX(-50%);
  width: min(440px, 86vw);
  padding: 16px 20px;
  border-radius: 20px;
  background: linear-gradient(145deg, rgba(12, 18, 38, 0.86), rgba(22, 14, 42, 0.92));
  backdrop-filter: blur(20px);
  -webkit-backdrop-filter: blur(20px);
  border: 1px solid rgba(165, 195, 255, 0.34);
  box-shadow:
    0 20px 50px rgba(0, 0, 0, 0.78),
    0 0 32px rgba(0, 242, 254, 0.16),
    0 0 48px rgba(165, 105, 255, 0.18);
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 7px;
  z-index: 15;
}

.oracle-card-enter-active,
.oracle-card-leave-active {
  transition: opacity 0.35s ease, transform 0.35s cubic-bezier(0.22, 1, 0.36, 1);
}
.oracle-card-enter-from,
.oracle-card-leave-to {
  opacity: 0;
  transform: translateX(-50%) translateY(-8px) scale(0.96);
}


.oracle-sphere-btn {
  position: relative;
  width: 240px;
  height: 240px;
  border-radius: 50%;
  padding: 0;
  border: none;
  background: transparent;
  cursor: pointer;
  display: flex;
  align-items: center;
  justify-content: center;
  transition: transform 0.4s cubic-bezier(0.22, 1, 0.36, 1);
  animation: oracleFloat 6s ease-in-out infinite alternate;
}

.oracle-sphere-btn:hover:not(:disabled) {
  transform: scale(1.04) translateY(-4px);
}

.oracle-ambient-glow {
  position: absolute;
  inset: -24px;
  border-radius: 50%;
  background: radial-gradient(circle, rgba(0, 242, 254, 0.24), rgba(165, 105, 255, 0.22), transparent 72%);
  filter: blur(22px);
  pointer-events: none;
  transition: opacity 0.35s ease;
}

.oracle-sphere-btn:hover .oracle-ambient-glow {
opacity: 1.35;
}
.oracle-canvas {
width: 240px;
height: 240px;
display: block;
pointer-events: none;
}
/* Центральная надпись в состоянии покоя / поиска */
.oracle-center-prompt {
position: absolute;
inset: 0;
display: flex;
flex-direction: column;
align-items: center;
justify-content: center;
gap: 4px;
text-align: center;
pointer-events: none;
}
.oracle-prompt-eyebrow {
font-size: 9px;
font-weight: 700;
letter-spacing: 0.22em;
color: #9beeff;
opacity: 0.85;
}
.oracle-prompt-main {
font-size: 16px;
font-weight: 700;
letter-spacing: 0.18em;
color: #ffffff;
text-shadow: 0 0 18px rgba(0, 242, 254, 0.75), 0 0 32px rgba(165, 105, 255, 0.55);
}
/* Постер выпавшего фильма в центре большой сферы */
.oracle-poster-core {
position: absolute;
width: 146px;
height: 146px;
border-radius: 50%;
overflow: hidden;
border: 1.5px solid rgba(205, 235, 255, 0.6);
box-shadow: 0 0 32px rgba(0, 242, 254, 0.45), 0 0 54px rgba(165, 105, 255, 0.38);
pointer-events: none;
}
.oracle-core-img {
width: 100%;
height: 100%;
object-fit: cover;
display: block;
}
.oracle-core-vignette {
position: absolute;
inset: 0;
border-radius: 50%;
box-shadow: inset 0 0 22px rgba(8, 12, 28, 0.72);
}
.oracle-caption {
font-size: 11px;
font-weight: 600;
letter-spacing: 0.16em;
text-transform: uppercase;
color: rgba(205, 228, 255, 0.72);
text-shadow: 0 0 12px rgba(120, 175, 255, 0.35);
}
/* ============================================================
ЭЛЕГАНТНАЯ КАРТОЧКА РЕЗУЛЬТАТА ПОД ЦЕНТРАЛЬНОЙ СФЕРОЙ
============================================================ */
.details-top {
width: 100%;
display: flex;
align-items: center;
justify-content: space-between;
}
.details-badge {
font-size: 9.5px;
font-weight: 700;
letter-spacing: 0.18em;
color: #9beeff;
}
.details-close {
width: 24px;
height: 24px;
border-radius: 50%;
border: none;
background: rgba(255, 255, 255, 0.06);
color: rgba(235, 245, 255, 0.7);
font-size: 16px;
line-height: 1;
cursor: pointer;
transition: all 0.2s ease;
}
.details-close:hover {
background: rgba(255, 255, 255, 0.16);
color: #ffffff;
}
.details-title {
margin: 0;
font-size: 1.15rem;
font-weight: 700;
line-height: 1.28;
color: #ffffff;
}
.details-year {
font-weight: 500;
color: #cbb6ff;
font-size: 0.95rem;
}
.details-genres {
margin: 0;
font-size: 0.76rem;
color: #9beeff;
}
.details-comment {
margin: 2px 0 4px;
font-size: 0.82rem;
line-height: 1.48;
color: rgba(226, 238, 252, 0.82);
display: -webkit-box;
-webkit-line-clamp: 3;
-webkit-box-orient: vertical;
overflow: hidden;
}
.details-actions {
display: flex;
align-items: center;
justify-content: center;
gap: 10px;
margin-top: 4px;
}
.details-btn-save {
padding: 8px 18px;
border-radius: 999px;
background: linear-gradient(135deg, rgba(0, 242, 254, 0.24), rgba(155, 95, 255, 0.32));
border: 1px solid rgba(185, 210, 255, 0.45);
color: #ffffff;
font-size: 11.5px;
font-weight: 600;
cursor: pointer;
transition: all 0.2s ease;
}
.details-btn-save:hover:not(:disabled) {
border-color: #ffffff;
box-shadow: 0 0 18px rgba(0, 242, 254, 0.35);
}
.details-btn-save:disabled {
opacity: 0.78;
cursor: default;
border-color: rgba(110, 231, 183, 0.45);
color: #9ef5d2;
}
.details-btn-reroll {
padding: 8px 16px;
border-radius: 999px;
border: 1px solid rgba(165, 190, 255, 0.28);
background: rgba(255, 255, 255, 0.05);
color: rgba(235, 245, 255, 0.9);
font-size: 11.5px;
font-weight: 600;
cursor: pointer;
transition: all 0.2s ease;
}
.details-btn-reroll:hover {
border-color: #ffffff;
color: #ffffff;
}
@keyframes oracleFloat {
0% { transform: translateY(-5px); }
100% { transform: translateY(6px); }
}
.oracle-reveal-enter-active {
transition: opacity 0.65s ease, transform 0.65s cubic-bezier(0.22, 1, 0.36, 1), filter 0.65s ease;
}
.oracle-reveal-enter-from {
opacity: 0;
transform: scale(0.7);
filter: blur(8px);
}
.oracle-card-enter-active,
.oracle-card-leave-active {
transition: opacity 0.35s ease, transform 0.35s cubic-bezier(0.22, 1, 0.36, 1);
}
.oracle-card-enter-from,
.oracle-card-leave-to {
opacity: 0;
transform: translateY(-10px) scale(0.96);
}

</style>