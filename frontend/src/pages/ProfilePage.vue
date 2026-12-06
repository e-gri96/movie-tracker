<template>
  <div class="profile-page">
    <div class="profile-layout">
      <!-- ЛЕВАЯ КОЛОНКА: СФЕРА ИИ + КОМПАКТНЫЙ ЧАТ ОБСУЖДЕНИЯ ФИЛЬМОВ -->
      <aside class="ai-discuss-sidebar">
        <div class="oracle-sphere-box">
          <div class="sphere-stage">
            <canvas ref="sphereCanvasRef" class="profile-core-canvas" width="260" height="260" />
          </div>

          <div class="sphere-caption">
            <div class="sphere-caption-top">
              <span class="hud-eyebrow">CINEMA CRITIC AI // DIALOGUE MODE</span>
              <button
                v-if="chatMessages.length > 1"
                type="button"
                class="chat-clear-btn"
                @click="clearDiscussionHistory"
              >
                Очистить
              </button>
            </div>
            <h2 class="sphere-title">Киноклуб с нейросетью</h2>
            <p class="sphere-sub">
              Обсудите сюжет, скрытые смыслы, концовку или персонажей любого фильма
            </p>
          </div>
        </div>

        <div class="mini-chat-card">
          <div ref="chatScrollRef" class="mini-chat-messages">
            <div
              v-for="(msg, idx) in chatMessages"
              :key="idx"
              class="chat-bubble"
              :class="msg.role === 'user' ? 'is-user' : 'is-ai'"
            >
              <span class="bubble-author">
                {{ msg.role === 'user' ? (profileForm.display_name || user?.login || 'Вы') : 'AI-Киновед' }}
              </span>
              <p class="bubble-text">{{ msg.content }}</p>
            </div>

            <div v-if="isAiReplying" class="chat-bubble is-ai is-typing">
              <span class="bubble-author">AI-Киновед</span>
              <p class="bubble-text">Анализирую киноязык и подтексты...</p>
            </div>
          </div>

          <div v-if="quickTopics.length" class="quick-topics-row">
            <button
              v-for="topic in quickTopics"
              :key="topic"
              type="button"
              class="topic-chip"
              :disabled="isAiReplying"
              @click="sendQuickTopic(topic)"
            >
              {{ topic }}
            </button>
          </div>

          <form class="mini-chat-form" @submit.prevent="sendDiscussionMessage">
            <input
              v-model="chatInput"
              type="text"
              placeholder="О каком фильме поспорим или поговорим?"
              class="hud-input mini-chat-input"
              :disabled="isAiReplying"
            />
            <button
              type="submit"
              class="btn-send-orb"
              :disabled="isAiReplying || !chatInput.trim()"
              aria-label="Отправить"
            >
              ➤
            </button>
          </form>
        </div>
      </aside>

      <!-- ПРАВАЯ КОЛОНКА: ОСНОВНОЙ БЛОК ПРОФИЛЯ -->
      <main class="profile-main-column">
        <header class="profile-header">
          <div>
            <span class="hud-eyebrow">USER TERMINAL // PERSONAL DOSSIER</span>
            <h1 class="profile-title">Профиль резидента</h1>
          </div>

          <div class="profile-stats-pill">
            <div class="stat-cell">
              <span class="stat-num">{{ userMovies.length }}</span>
              <span class="stat-lbl">Всего фильмов</span>
            </div>
            <span class="stat-sep" />
            <div class="stat-cell">
              <span class="stat-num">{{ stats.planned }}</span>
              <span class="stat-lbl">В планах</span>
            </div>
            <span class="stat-sep" />
            <div class="stat-cell">
              <span class="stat-num">{{ stats.watched }}</span>
              <span class="stat-lbl">Просмотрено</span>
            </div>
          </div>
        </header>

        <div class="top-panels-grid">
          <!-- БЛОК 1: КАРТОЧКА ЛИЧНЫХ ДАННЫХ (ПРОСМОТР / РЕДАКТИРОВАНИЕ) -->
          <section class="glass-panel profile-identity-panel">
            <div class="panel-head-row">
              <div>
                <span class="panel-kicker">IDENTITY MATRIX</span>
                <h2 class="panel-title">Личное досье</h2>
              </div>
              <button
                v-if="!isEditingProfile"
                type="button"
                class="btn-action-trigger"
                @click="enterProfileEdit"
              >
                ✎ Редактировать
              </button>
            </div>

            <!-- РЕЖИМ 1: ЛАКОНИЧНАЯ КАРТОЧКА ПРОФИЛЯ ПО УМОЛЧАНИЮ -->
            <div v-if="!isEditingProfile" class="dossier-display-card">
              <div class="dossier-top">
                <div class="avatar-ring-large">
                  <img
                    v-if="effectiveAvatar && !avatarLoadError"
                    :src="effectiveAvatar"
                    alt="Avatar"
                    class="avatar-img"
                    referrerpolicy="no-referrer"
                    crossorigin="anonymous"
                    @error="avatarLoadError = true"
                  />
                  <span v-else class="avatar-initials-large">{{ avatarInitials }}</span>
                </div>

                <div class="dossier-titles">
                  <h3 class="resident-name">
                    {{ profileForm.display_name || user?.login || 'Безымянный Резидент' }}
                  </h3>
                  <div class="resident-sub-meta">
                    <span class="resident-tag">@{{ user?.login || 'guest' }}</span>
                    <span class="resident-dot">•</span>
                    <span class="resident-id">ID: #{{ user?.users_id || '—' }}</span>
                  </div>
                </div>
              </div>

              <div class="dossier-specs-list">
                <div class="spec-row">
                  <span class="spec-label">Любимый жанр</span>
                  <span v-if="profileForm.favorite_genre" class="genre-pill-highlight">
                    {{ profileForm.favorite_genre }}
                  </span>
                  <span v-else class="spec-placeholder">Не указан</span>
                </div>

                <div v-if="profileForm.bio" class="spec-bio-block">
                  <span class="spec-label">О киновкусах</span>
                  <p class="spec-bio-text">{{ profileForm.bio }}</p>
                </div>
              </div>
            </div>

            <!-- РЕЖИМ 2: ФОРМА РЕДАКТИРОВАНИЯ -->
            <form v-else class="hud-form" @submit.prevent="saveProfileInfo">
              <div class="form-row">
                <label class="field-label">Отображаемое имя (позывной)</label>
                <input
                  v-model="profileForm.display_name"
                  type="text"
                  placeholder="Например: Киноман-одиночка"
                  class="hud-input"
                />
              </div>

              <div class="form-row-two">
                <div class="form-row">
                  <label class="field-label">Любимый жанр</label>
                  <input
                    v-model="profileForm.favorite_genre"
                    type="text"
                    placeholder="Киберпанк, триллер..."
                    class="hud-input"
                  />
                </div>

                <div class="form-row">
                  <label class="field-label">Ссылка на аватар (URL)</label>
                  <input
                    v-model="profileForm.avatar_url"
                    type="url"
                    placeholder="https://..."
                    class="hud-input"
                    @input="avatarLoadError = false"
                  />
                </div>
              </div>

              <div class="form-row">
                <label class="field-label">О себе и киновкусах</label>
                <textarea
                  v-model="profileForm.bio"
                  rows="3"
                  placeholder="Какие режиссёры, эпохи или сюжеты цепляют больше всего..."
                  class="hud-input hud-textarea"
                />
              </div>

              <div class="panel-footer">
                <button type="submit" class="btn-neon-primary" :disabled="savingProfile">
                  {{ savingProfile ? 'Сохранение...' : 'Сохранить' }}
                </button>
                <button
                  type="button"
                  class="btn-neon-ghost"
                  :disabled="savingProfile"
                  @click="cancelProfileEdit"
                >
                  Отмена
                </button>
                <span v-if="profileMessage" class="status-msg is-ok">{{ profileMessage }}</span>
                <span v-if="profileError" class="status-msg is-err">{{ profileError }}</span>
              </div>
            </form>
          </section>

          <!-- БЛОК 2: НАСТРОЙКИ ДОСТУПА (ЗАЩИЩЕННЫЕ ПО УМОЛЧАНИЮ) -->
          <section class="glass-panel security-panel">
            <div class="panel-head-row">
              <div>
                <span class="panel-kicker">SECURITY & ACCESS</span>
                <h2 class="panel-title">Ключи доступа</h2>
              </div>
              <button
                v-if="!isEditingSecurity"
                type="button"
                class="btn-action-trigger"
                @click="isEditingSecurity = true"
              >
                🔒 Изменить
              </button>
            </div>

            <!-- СОСТОЯНИЕ ПО УМОЛЧАНИЮ (ПРОСМОТР) -->
            <div v-if="!isEditingSecurity" class="security-idle-view">
              <div class="security-shield-indicator">
                <div class="shield-icon">🛡️</div>
                <div class="shield-text">
                  <span class="shield-status">Протокол защиты активен</span>
                  <span class="shield-hint">Пароль и секретный вопрос зашифрованы</span>
                </div>
              </div>
            </div>

            <!-- ФОРМА ИЗМЕНЕНИЯ ДОСТУПА -->
            <form v-else class="hud-form" @submit.prevent="saveSecurity">

              <div class="form-row">
                <label class="field-label">Новый пароль (оставьте пустым, если не меняете)</label>
                <input
                  v-model="securityForm.new_password"
                  type="password"
                  placeholder="Новый пароль"
                  class="hud-input"
                />
              </div>

              <div class="form-row">
                <label class="field-label">Новый секретный вопрос</label>
                <select v-model="securityForm.secret_question" class="hud-input">
                  <option value="">Не менять секретный вопрос</option>
                  <option v-for="q in secretQuestions" :key="q" :value="q">{{ q }}</option>
                </select>
              </div>

              <div v-if="securityForm.secret_question" class="form-row">
                <label class="field-label">Ответ на новый секретный вопрос *</label>
                <input
                  v-model="securityForm.secret_answer"
                  type="text"
                  placeholder="Введите новый ответ"
                  class="hud-input"
                  required
                />
              </div>

              <div class="panel-footer">
                <button type="submit" class="btn-neon-ghost" :disabled="savingSecurity">
                  {{ savingSecurity ? 'Обновление...' : 'Обновить' }}
                </button>
                <button
                  type="button"
                  class="btn-neon-ghost"
                  :disabled="savingSecurity"
                  @click="isEditingSecurity = false"
                >
                  Скрыть
                </button>
                <span v-if="securityMessage" class="status-msg is-ok">{{ securityMessage }}</span>
                <span v-if="securityError" class="status-msg is-err">{{ securityError }}</span>
              </div>
            </form>
          </section>
        </div>

        <!-- БЛОК 3: ПОСЛЕДНИЙ ДОБАВЛЕННЫЙ ФИЛЬМ НА ОЧЕРЕДИ -->
        <section class="glass-panel latest-queue-panel">
          <div class="library-cta-top">
            <div>
              <span class="panel-kicker">UP NEXT // QUEUE FOCUS</span>
              <h2 class="panel-title">Последний фильм на очереди</h2>
            </div>

            <router-link to="/library" class="btn-neon-ghost">
              Вся библиотека ({{ userMovies.length }}) →
            </router-link>
          </div>

          <div v-if="loadingMovies" class="empty-queue-box">
            Сканирование личной очереди...
          </div>

          <div v-else-if="!latestActiveMovie" class="empty-queue-box">
            <span>В статусах «Смотрю» или «Хочу посмотреть» пока нет фильмов.</span>
            <router-link to="/ai-chat" class="btn-neon-primary">Подобрать с ИИ</router-link>
          </div>

          <div v-else class="latest-movie-card">
            <img
              v-if="latestActiveMovie.poster"
              :src="latestActiveMovie.poster"
              :alt="latestActiveMovie.title"
              class="latest-movie-poster"
            />
            <div v-else class="latest-movie-poster is-empty">🎬</div>

            <div class="latest-movie-body">
              <div class="latest-badges">
                <span
                  class="status-pill"
                  :class="latestActiveMovie.status === 'watching' ? 'is-watching' : 'is-planned'"
                >
                  {{ latestActiveMovie.status === 'watching' ? '▶ Смотрю сейчас' : '✦ Хочу посмотреть' }}
                </span>
                <span v-if="latestActiveMovie.year" class="year-pill">{{ latestActiveMovie.year }}</span>
              </div>

              <h3 class="latest-movie-title">{{ latestActiveMovie.title }}</h3>

              <div v-if="latestActiveMovie.genres?.length" class="latest-genres">
                <span v-for="genre in latestActiveMovie.genres" :key="genre" class="genre-chip">
                  {{ genre }}
                </span>
              </div>

              <div class="latest-actions">
                <button
                  v-if="latestActiveMovie.status !== 'watching'"
                  type="button"
                  class="btn-neon-primary"
                  :disabled="updatingLatestStatus"
                  @click="changeLatestStatus('watching')"
                >
                  Начать просмотр
                </button>
                <button
                  type="button"
                  class="btn-neon-ghost"
                  :disabled="updatingLatestStatus"
                  @click="changeLatestStatus('watched')"
                >
                  ✓ Отметить просмотренным
                </button>
              </div>
            </div>
          </div>
        </section>
      </main>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, reactive, ref, watch } from 'vue';
import { useAuth } from '@/composables/useAuth';
import { moviesApi, type UserMovie } from '@/api/moviesApi';
import { profileApi } from '@/api/profileApi';
import { api } from '@/api/client';

type ProfileMovie = UserMovie & { movies_id: string };

interface DiscussMessage {
  role: 'user' | 'assistant';
  content: string;
}

const { user } = useAuth();

const userMovies = ref<ProfileMovie[]>([]);
const loadingMovies = ref(false);
const updatingLatestStatus = ref(false);

// Режимы редактирования (по умолчанию false)
const isEditingProfile = ref(false);
const isEditingSecurity = ref(false);

const avatarLoadError = ref(false);

const profileForm = reactive({
  display_name: '',
  bio: '',
  favorite_genre: '',
  avatar_url: '',
});

// Кэш для отмены редактирования
const profileBackup = ref({ ...profileForm });

const enterProfileEdit = () => {
  profileBackup.value = { ...profileForm };
  isEditingProfile.value = true;
};

const cancelProfileEdit = () => {
  Object.assign(profileForm, profileBackup.value);
  avatarLoadError.value = false;
  isEditingProfile.value = false;
};

// Единый источник ссылки на аватар с учётом возможных вариаций ключей
const effectiveAvatar = computed(() => {
  return (
    profileForm.avatar_url ||
    (user.value as any)?.avatar_url ||
    (user.value as any)?.avatar ||
    ''
  );
});

watch(effectiveAvatar, () => {
  avatarLoadError.value = false;
});

const savingSecurity = ref(false);
const securityMessage = ref('');
const securityError = ref('');
const securityForm = reactive({
  new_password: '',
  secret_question: '',
  secret_answer: '',
});

const secretQuestions = [
  'Любимый фильм детства?',
  'Имя первого домашнего питомца?',
  'Девичья фамилия матери?',
  'Город, в котором вы родились?',
  'Любимый режиссёр или актёр?',
  'Марка вашей первой машины?',
];

// Состояние левого AI-диалога
const chatScrollRef = ref<HTMLElement | null>(null);
const chatInput = ref('');
const isAiReplying = ref(false);

const sphereCanvasRef = ref<HTMLCanvasElement | null>(null);
let sphereRafId: number | null = null;

const startProfileSphereAnimation = () => {
  const canvas = sphereCanvasRef.value;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const size = canvas.width;
  const cx = size / 2;
  const cy = size / 2;
  const baseRadius = 38;
  let time = 0;
  let thinkingBlend = 0;

  const ribbons = [
    { freq: 2.1, speed: 0.014, phase: 0.0, amp: 14, tilt: -0.35, color1: 'rgba(0, 242, 254, 0.0)', color2: 'rgba(0, 242, 254, 0.85)', color3: 'rgba(130, 90, 255, 0.0)' },
    { freq: 1.7, speed: -0.011, phase: 1.4, amp: 17, tilt: 0.45, color1: 'rgba(90, 120, 255, 0.0)', color2: 'rgba(175, 85, 255, 0.8)', color3: 'rgba(0, 242, 254, 0.0)' },
    { freq: 2.5, speed: 0.017, phase: 2.8, amp: 12, tilt: 0.15, color1: 'rgba(0, 200, 255, 0.0)', color2: 'rgba(220, 245, 255, 0.9)', color3: 'rgba(120, 80, 255, 0.0)' },
    { freq: 1.4, speed: -0.009, phase: 4.1, amp: 15, tilt: -0.6, color1: 'rgba(140, 70, 255, 0.0)', color2: 'rgba(95, 165, 255, 0.75)', color3: 'rgba(0, 242, 254, 0.0)' },
    { freq: 2.0, speed: 0.012, phase: 5.2, amp: 13, tilt: 0.75, color1: 'rgba(0, 242, 254, 0.0)', color2: 'rgba(190, 110, 255, 0.7)', color3: 'rgba(0, 242, 254, 0.0)' },
  ];

  const render = () => {
    const targetBlend = isAiReplying.value ? 1 : 0;
    thinkingBlend += (targetBlend - thinkingBlend) * 0.05;

    const typingEnergy = Math.min(chatInput.value.length / 80, 1);
    const speedMultiplier = 1 + thinkingBlend * 1.45 + typingEnergy * 0.75;
    time += speedMultiplier;

    ctx.clearRect(0, 0, size, size);

    const breathAmp = 1.6 + thinkingBlend * 1.2;
    const breathFreq = 0.025 + thinkingBlend * 0.02;
    const breath = Math.sin(time * breathFreq) * breathAmp;
    const R = baseRadius + breath;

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

    if (thinkingBlend > 0.01) {
      ctx.save();
      ctx.globalCompositeOperation = 'screen';

      const coronaLayers = 12;
      for (let c = 0; c < coronaLayers; c++) {
        const normC = c / (coronaLayers - 1);
        const layerAlpha = Math.pow(1 - normC, 2.1) * 0.13 * thinkingBlend;
        if (layerAlpha < 0.004) continue;

        ctx.beginPath();
        const steps = 100;
        for (let s = 0; s <= steps; s++) {
          const angle = (s / steps) * Math.PI * 2;
          const wave1 = Math.sin(angle * 4 + time * 0.022 + normC * 0.9) * 5.5;
          const wave2 = Math.cos(angle * 3 - time * 0.016 - normC * 0.6) * 4.8;
          const wave3 = Math.sin(angle * 7 + time * 0.03) * 2.2;
          const bulge = Math.max(0, wave1 + wave2 + wave3) * (0.45 + normC * 1.15) * thinkingBlend;

          const rPoint = R - 1 + bulge + normC * 8.5;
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
        ctx.lineWidth = 2.2;
        ctx.stroke();
      }

      ctx.restore();
    }

    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.clip();

    const innerBg = ctx.createRadialGradient(cx - R * 0.25, cy - R * 0.25, R * 0.1, cx, cy, R);
    innerBg.addColorStop(0, `rgba(25, 55, 110, ${0.35 + thinkingBlend * 0.15})`);
    innerBg.addColorStop(0.7, 'rgba(10, 15, 35, 0.55)');
    innerBg.addColorStop(1, `rgba(0, 210, 255, ${0.22 + thinkingBlend * 0.18})`);
    ctx.fillStyle = innerBg;
    ctx.fillRect(cx - R, cy - R, R * 2, R * 2);

    ctx.globalCompositeOperation = 'screen';

    ribbons.forEach((ribbon, idx) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(ribbon.tilt + Math.sin(time * 0.008 + idx) * (0.2 + thinkingBlend * 0.12));

      const layers = 18;
      for (let l = 0; l < layers; l++) {
        const normLayer = (l - (layers - 1) / 2) / ((layers - 1) / 2);
        const layerOffset = normLayer * 20;
        const edgeFade = Math.pow(1 - Math.abs(normLayer), 2.2);
        const alpha = edgeFade * (0.22 + thinkingBlend * 0.06);

        if (alpha < 0.005) continue;

        ctx.beginPath();
        for (let x = -R - 6; x <= R + 6; x += 2) {
          const normX = x / R;
          const sphereEnvelope = Math.cos(Math.min(Math.PI / 2, Math.abs(normX) * (Math.PI / 2)));
          const y =
            Math.sin(normX * ribbon.freq * Math.PI + time * ribbon.speed + ribbon.phase + normLayer * 0.65) *
              (ribbon.amp + thinkingBlend * 2) *
              sphereEnvelope +
            layerOffset * sphereEnvelope;

          if (x === -R - 6) ctx.moveTo(x, y);
          else ctx.lineTo(x, y);
        }

        const grad = ctx.createLinearGradient(-R, 0, R, 0);
        grad.addColorStop(0, ribbon.color1);
        grad.addColorStop(0.5, ribbon.color2);
        grad.addColorStop(1, ribbon.color3);

        const isRidge = Math.abs(normLayer) < 0.08;
        ctx.strokeStyle = grad;
        ctx.globalAlpha = isRidge ? 0.42 + thinkingBlend * 0.18 : alpha;
        ctx.lineWidth = isRidge ? 1.3 : 3.2;
        ctx.stroke();
      }

      ctx.restore();
    });

    ctx.restore();

    const rimGrad = ctx.createLinearGradient(cx - R, cy - R, cx + R, cy + R);
    rimGrad.addColorStop(0, `rgba(160, 245, 255, ${0.55 + thinkingBlend * 0.25})`);
    rimGrad.addColorStop(0.5, `rgba(155, 95, 255, ${0.25 + thinkingBlend * 0.35})`);
    rimGrad.addColorStop(1, `rgba(0, 242, 254, ${0.65 + thinkingBlend * 0.25})`);

    ctx.beginPath();
    ctx.arc(cx, cy, R, 0, Math.PI * 2);
    ctx.strokeStyle = rimGrad;
    ctx.lineWidth = 1.2 + thinkingBlend * 0.4;
    ctx.stroke();

    sphereRafId = requestAnimationFrame(render);
  };

  render();
};

const chatMessages = ref<DiscussMessage[]>([
  {
    role: 'assistant',
    content:
      'Привет! Я твой персональный кинокритик. Здесь мы не ищем списки, а разбираем фильмы по косточкам: символизм, режиссёрские приёмы, мотивацию героев или спорные финалы. Что обсудим?',
  },
]);

const avatarInitials = computed(() => {
  const base = profileForm.display_name || user.value?.login || 'U';
  return base.slice(0, 2).toUpperCase();
});

const stats = computed(() => ({
  planned: userMovies.value.filter((m) => (m.status || 'planned') === 'planned').length,
  watched: userMovies.value.filter((m) => m.status === 'watched').length,
}));

const latestActiveMovie = computed<ProfileMovie | null>(() => {
  const active = userMovies.value.filter((m) => {
    const st = String(m.status || 'planned').toLowerCase();
    return st === 'watching' || st === 'planned';
  });
  if (!active.length) return null;
  return [...active].reverse()[0] ?? null;
});

const quickTopics = computed(() => {
  if (latestActiveMovie.value?.title) {
    const title = latestActiveMovie.value.title;
    return [
      `Чем интересен фильм «${title}»?`,
      `Разбери главный посыл «${title}»`,
      'Посоветуй тему для киноспора',
    ];
  }
  return [
    'В чём феномен «Начала» Нолана?',
    'Лучшие открытые финалы в кино',
    'Как режиссёры создают саспенс?',
  ];
});

const scrollChatToBottom = async () => {
  await nextTick();
  if (chatScrollRef.value) {
    chatScrollRef.value.scrollTop = chatScrollRef.value.scrollHeight;
  }
};

const sendDiscussionMessage = async () => {
  const text = chatInput.value.trim();
  if (!text || isAiReplying.value) return;

  chatMessages.value.push({ role: 'user', content: text });
  chatInput.value = '';
  isAiReplying.value = true;
  await scrollChatToBottom();

  try {
    const historyPayload = chatMessages.value.slice(-10).map((m) => ({
      role: m.role,
      content: m.content,
    }));

    const res = await api.post<{ reply: string }>('/profile/discuss', {
      message: text,
      history: historyPayload,
      favoriteGenre: profileForm.favorite_genre || undefined,
      currentMovieTitle: latestActiveMovie.value?.title || undefined,
    });

    chatMessages.value.push({
      role: 'assistant',
      content: res.reply || 'Интересная мысль! Расскажи подробнее, что именно тебя зацепило.',
    });
  } catch {
    chatMessages.value.push({
      role: 'assistant',
      content: 'Связь с нейроядром временно прервалась. Попробуй отправить реплику ещё раз.',
    });
  } finally {
    isAiReplying.value = false;
    await scrollChatToBottom();
  }
};

const sendQuickTopic = (topic: string) => {
  chatInput.value = topic;
  sendDiscussionMessage();
};

const clearDiscussionHistory = async () => {
  try {
    await api.delete('/profile/discuss');
    chatMessages.value = [
      {
        role: 'assistant',
        content: 'История очищена. О каком фильме поспорим или поговорим теперь?',
      },
    ];
  } catch {
    // ignore
  }
};

const loadAllData = async () => {
  loadingMovies.value = true;
  try {
    const [profileRes, moviesRes, chatRes] = await Promise.allSettled([
      profileApi.getProfile(),
      moviesApi.getUserMovies(),
      api.get<DiscussMessage[]>('/profile/discuss'),
    ]);

    // 1. ОБРАБОТКА ПРОФИЛЯ
    if (profileRes.status === 'fulfilled' && profileRes.value) {
      // Извлекаем сырые данные (с учётом axios res.data)
      let raw: any = (profileRes.value as any)?.data !== undefined 
        ? (profileRes.value as any).data 
        : profileRes.value;

      // ВОТ ЗДЕСЬ РЕШЕНИЕ: если пришёл массив — берём первый элемент!
      const profile = Array.isArray(raw) ? raw[0] : raw;

      if (profile) {
        profileForm.display_name = profile.display_name || '';
        profileForm.bio = profile.bio || '';
        profileForm.favorite_genre = profile.favorite_genre || '';
        profileForm.avatar_url = profile.avatar_url || profile.avatar || '';

        if (profile.secret_question) {
          securityForm.secret_question = profile.secret_question;
        }

        avatarLoadError.value = false;
      }
    }

    // 2. ОБРАБОТКА ФИЛЬМОВ
    if (moviesRes.status === 'fulfilled' && moviesRes.value) {
      const rawMovies: any = (moviesRes.value as any)?.data !== undefined 
        ? (moviesRes.value as any).data 
        : moviesRes.value;

      if (Array.isArray(rawMovies)) {
        userMovies.value = rawMovies as ProfileMovie[];
      }
    }

    // 3. ОБРАБОТКА ИСТОРИИ ЧАТА
    if (chatRes.status === 'fulfilled' && chatRes.value) {
      const rawChat: any = (chatRes.value as any)?.data !== undefined 
        ? (chatRes.value as any).data 
        : chatRes.value;

      if (Array.isArray(rawChat) && rawChat.length > 0) {
        chatMessages.value = rawChat;
        await scrollChatToBottom();
      }
    }
  } catch (err) {
    console.error('Ошибка при инициализации профиля:', err);
  } finally {
    loadingMovies.value = false;
  }
};

const savingProfile = ref(false);
const profileMessage = ref('');
const profileError = ref('');

const saveProfileInfo = async () => {
  savingProfile.value = true;
  profileMessage.value = '';
  profileError.value = '';
  try {
    await profileApi.updateProfile({ ...profileForm });
    profileMessage.value = '✓ Досье обновлено';
    avatarLoadError.value = false;
    setTimeout(() => {
      profileMessage.value = '';
      isEditingProfile.value = false;
    }, 1200);
  } catch (err: any) {
    profileError.value = err?.response?.data?.error || err?.message || 'Ошибка сохранения досье';
  } finally {
    savingProfile.value = false;
  }
};

const saveSecurity = async () => {
  savingSecurity.value = true;
  securityMessage.value = '';
  securityError.value = '';

  // Проверяем, ввёл ли пользователь хоть что-нибудь
  const hasPassword = Boolean(securityForm.new_password.trim());
  const hasQuestion = Boolean(securityForm.secret_question && securityForm.secret_answer.trim());

  if (!hasPassword && !hasQuestion) {
    securityError.value = 'Заполните хотя бы одно поле для обновления';
    savingSecurity.value = false;
    return;
  }

  try {
    const payload: Record<string, any> = {};

    if (hasPassword) {
      payload.new_password = securityForm.new_password.trim();
    }

    if (hasQuestion) {
      payload.secret_question = securityForm.secret_question;
      payload.secret_answer = securityForm.secret_answer.trim();
    }

    const res = await profileApi.updateSecurity(payload);

    securityMessage.value = `✓ ${res.message || 'Ключи доступа обновлены'}`;
    securityForm.new_password = '';
    securityForm.secret_question = '';
    securityForm.secret_answer = '';

    setTimeout(() => {
      securityMessage.value = '';
      isEditingSecurity.value = false;
    }, 1500);
  } catch (err: any) {
    securityError.value =
      err?.response?.data?.error ||
      err?.response?.data?.message ||
      err.message ||
      'Ошибка обновления';
  } finally {
    savingSecurity.value = false;
  }
};

const changeLatestStatus = async (newStatus: 'watching' | 'watched') => {
  if (!latestActiveMovie.value || !user.value?.users_id) return;
  updatingLatestStatus.value = true;
  try {
    await moviesApi.updateStatus({
      movies_id: latestActiveMovie.value.movies_id,
      users_id: user.value.users_id,
      status: newStatus,
    });
    latestActiveMovie.value.status = newStatus;
  } finally {
    updatingLatestStatus.value = false;
  }
};

onMounted(() => {
  startProfileSphereAnimation();
  loadAllData();
});

onUnmounted(() => {
  if (sphereRafId) cancelAnimationFrame(sphereRafId);
});
</script>

<style scoped>
.profile-page {
  min-height: 100vh;
  padding: 36px 36px 110px 118px;
  color: #eef6ff;
  font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}

.profile-layout {
  max-width: 1480px;
  margin: 0 auto;
  display: grid;
  grid-template-columns: 410px minmax(0, 1fr);
  gap: 28px;
  align-items: start;
}

/* ================= ЛЕВАЯ КОЛОНКА ================= */
.ai-discuss-sidebar {
  position: sticky;
  top: 28px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.oracle-sphere-box {
  padding: 20px;
  border-radius: 22px;
  background: linear-gradient(155deg, rgba(12, 20, 42, 0.78), rgba(26, 14, 48, 0.86));
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  border: 1px solid rgba(155, 200, 255, 0.28);
  box-shadow: 0 18px 44px rgba(4, 6, 18, 0.65);
  display: flex;
  align-items: center;
  gap: 18px;
}

.sphere-caption {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.sphere-title {
  margin: 0;
  font-size: 1.05rem;
  font-weight: 700;
  color: #ffffff;
}

.sphere-sub {
  margin: 0;
  font-size: 0.77rem;
  line-height: 1.4;
  color: rgba(215, 230, 250, 0.72);
}

.mini-chat-card {
  padding: 16px;
  border-radius: 22px;
  background: linear-gradient(155deg, rgba(11, 17, 34, 0.8), rgba(20, 14, 38, 0.88));
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  border: 1px solid rgba(145, 185, 255, 0.25);
  box-shadow: 0 18px 44px rgba(4, 6, 18, 0.65);
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.mini-chat-messages {
  height: 360px;
  overflow-y: auto;
  display: flex;
  flex-direction: column;
  gap: 10px;
  padding-right: 4px;
}

.mini-chat-messages::-webkit-scrollbar {
  width: 4px;
}

.mini-chat-messages::-webkit-scrollbar-thumb {
  background: rgba(155, 195, 255, 0.28);
  border-radius: 999px;
}

.chat-bubble {
  max-width: 88%;
  padding: 10px 13px;
  border-radius: 14px;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.chat-bubble.is-ai {
  align-self: flex-start;
  background: rgba(18, 28, 54, 0.78);
  border: 1px solid rgba(135, 195, 255, 0.24);
}

.chat-bubble.is-user {
  align-self: flex-end;
  background: linear-gradient(135deg, rgba(0, 242, 254, 0.18), rgba(155, 95, 255, 0.26));
  border: 1px solid rgba(185, 155, 255, 0.38);
}

.bubble-author {
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: 0.08em;
  text-transform: uppercase;
  color: #9beeff;
}

.chat-bubble.is-user .bubble-author {
  color: #d6bfff;
}

.bubble-text {
  margin: 0;
  font-size: 0.81rem;
  line-height: 1.48;
  color: #eef6ff;
  white-space: pre-wrap;
}

.chat-bubble.is-typing .bubble-text {
  color: rgba(190, 225, 255, 0.72);
  font-style: italic;
}

.quick-topics-row {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.topic-chip {
  padding: 5px 10px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(155, 195, 255, 0.22);
  color: rgba(225, 238, 255, 0.85);
  font-size: 10.5px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.topic-chip:hover:not(:disabled) {
  border-color: #00f2fe;
  color: #ffffff;
  background: rgba(0, 242, 254, 0.12);
}

.mini-chat-form {
  display: flex;
  gap: 8px;
}

.mini-chat-input {
  flex: 1;
  min-width: 0;
}

.btn-send-orb {
  width: 40px;
  height: 40px;
  border-radius: 12px;
  border: 1px solid rgba(175, 210, 255, 0.45);
  background: linear-gradient(135deg, rgba(0, 242, 254, 0.28), rgba(155, 95, 255, 0.36));
  color: #ffffff;
  font-size: 14px;
  cursor: pointer;
  flex-shrink: 0;
  transition: all 0.2s ease;
}

.btn-send-orb:hover:not(:disabled) {
  border-color: #ffffff;
  box-shadow: 0 0 18px rgba(0, 242, 254, 0.35);
}

.btn-send-orb:disabled {
  opacity: 0.45;
  cursor: default;
}

/* ================= ПРАВАЯ КОЛОНКА ================= */
.profile-main-column {
  display: flex;
  flex-direction: column;
  gap: 22px;
}

.profile-header {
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

.profile-title {
  margin: 0;
  font-size: 1.85rem;
  font-weight: 700;
  letter-spacing: 0.06em;
  background: linear-gradient(90deg, #dff6ff 0%, #ffffff 50%, #cbb6ff 100%);
  -webkit-background-clip: text;
  background-clip: text;
  -webkit-text-fill-color: transparent;
}

.profile-stats-pill {
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 11px 22px;
  border-radius: 16px;
  background: linear-gradient(145deg, rgba(12, 18, 34, 0.72), rgba(22, 14, 42, 0.8));
  backdrop-filter: blur(16px);
  border: 1px solid rgba(155, 195, 255, 0.25);
}

.stat-cell {
  display: flex;
  flex-direction: column;
  align-items: center;
}

.stat-num {
  font-size: 1.1rem;
  font-weight: 700;
  color: #00f2fe;
  text-shadow: 0 0 12px rgba(0, 242, 254, 0.4);
}

.stat-lbl {
  font-size: 10px;
  color: rgba(215, 228, 248, 0.65);
}

.stat-sep {
  width: 1px;
  height: 24px;
  background: rgba(165, 155, 255, 0.28);
}

.top-panels-grid {
  display: grid;
  grid-template-columns: 1.25fr 1fr;
  gap: 20px;
}

.glass-panel {
  padding: 22px;
  border-radius: 20px;
  background: linear-gradient(145deg, rgba(12, 18, 34, 0.72), rgba(20, 14, 38, 0.8));
  backdrop-filter: blur(18px);
  -webkit-backdrop-filter: blur(18px);
  border: 1px solid rgba(145, 185, 255, 0.24);
  box-shadow: 0 18px 44px rgba(4, 6, 18, 0.6);
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.panel-head-row {
  display: flex;
  align-items: flex-start;
  justify-content: space-between;
  gap: 10px;
}

.panel-title {
  margin: 0;
  font-size: 1.12rem;
  font-weight: 600;
  color: #ffffff;
}

.btn-action-trigger {
  padding: 5px 12px;
  font-size: 11px;
  font-weight: 600;
  border-radius: 8px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(155, 195, 255, 0.3);
  color: #b9eaff;
  cursor: pointer;
  transition: all 0.2s ease;
}

.btn-action-trigger:hover {
  background: rgba(0, 242, 254, 0.15);
  border-color: #00f2fe;
  color: #ffffff;
}

/* --- КАРТОЧКА ПРОФИЛЯ (ЛАКОНИЧНЫЙ VIEW РЕЖИМ) --- */
.dossier-display-card {
  display: flex;
  flex-direction: column;
  gap: 16px;
}

.dossier-top {
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 12px 16px;
  border-radius: 16px;
  background: rgba(8, 12, 26, 0.6);
  border: 1px solid rgba(155, 195, 255, 0.16);
}

.avatar-ring-large {
  width: 68px;
  height: 68px;
  border-radius: 50%;
  border: 2px solid #00f2fe;
  box-shadow: 0 0 20px rgba(0, 242, 254, 0.32);
  overflow: hidden;
  display: flex;
  align-items: center;
  justify-content: center;
  background: radial-gradient(circle, rgba(0, 242, 254, 0.25), rgba(155, 95, 255, 0.35));
  flex-shrink: 0;
}

.avatar-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

.avatar-initials-large {
  font-size: 1.35rem;
  font-weight: 700;
  color: #ffffff;
}

.dossier-titles {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.resident-name {
  margin: 0;
  font-size: 1.25rem;
  font-weight: 700;
  color: #ffffff;
}

.resident-sub-meta {
  display: flex;
  align-items: center;
  gap: 8px;
  font-size: 11px;
}

.resident-tag {
  color: #9beeff;
  font-weight: 500;
}

.resident-dot {
  color: rgba(255, 255, 255, 0.3);
}

.resident-id {
  color: #b49cff;
  letter-spacing: 0.08em;
}

.dossier-specs-list {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 4px 6px;
}

.spec-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
}

.spec-label {
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.05em;
  text-transform: uppercase;
  color: rgba(200, 220, 248, 0.65);
}

.genre-pill-highlight {
  padding: 4px 12px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  background: rgba(0, 242, 254, 0.12);
  border: 1px solid rgba(0, 242, 254, 0.4);
  color: #a4f4ff;
  box-shadow: 0 0 10px rgba(0, 242, 254, 0.15);
}

.spec-placeholder {
  font-size: 12px;
  color: rgba(255, 255, 255, 0.35);
  font-style: italic;
}

.spec-bio-block {
  display: flex;
  flex-direction: column;
  gap: 6px;
  margin-top: 4px;
}

.spec-bio-text {
  margin: 0;
  font-size: 12.5px;
  line-height: 1.5;
  color: rgba(220, 235, 255, 0.85);
  background: rgba(8, 12, 24, 0.4);
  padding: 10px 12px;
  border-radius: 10px;
  border-left: 2px solid rgba(180, 156, 255, 0.7);
}

/* --- СЕКЦИЯ БЕЗОПАСНОСТИ В РЕЖИМЕ ПОКОЯ --- */
.security-idle-view {
  padding: 24px 16px;
  display: flex;
  align-items: center;
  justify-content: center;
}

.security-shield-indicator {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: 14px 20px;
  border-radius: 14px;
  background: rgba(8, 12, 26, 0.5);
  border: 1px dashed rgba(155, 195, 255, 0.2);
}

.shield-icon {
  font-size: 24px;
}

.shield-text {
  display: flex;
  flex-direction: column;
  gap: 3px;
}

.shield-status {
  font-size: 13px;
  font-weight: 600;
  color: #89e6ff;
}

.shield-hint {
  font-size: 11px;
  color: rgba(210, 226, 248, 0.55);
}

/* --- ОБЩИЕ ФОРМЫ --- */
.hud-form {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.form-row-two {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: 12px;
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
  padding: 10px 13px;
  background: rgba(8, 12, 24, 0.68);
  border: 1px solid rgba(135, 175, 255, 0.2);
  border-radius: 10px;
  color: #edf6ff;
  font-size: 13px;
  outline: none;
  transition: border-color 0.25s ease, box-shadow 0.25s ease;
}

.hud-input:focus {
  border-color: rgba(0, 242, 254, 0.65);
  box-shadow: 0 0 14px rgba(0, 242, 254, 0.18);
}

.hud-input option {
  background: #0e152b;
  color: #edf6ff;
}

.hud-textarea {
  resize: vertical;
  font-family: inherit;
}

.panel-footer {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 4px;
}

.btn-neon-primary {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 10px 20px;
  border-radius: 999px;
  background: linear-gradient(135deg, rgba(0, 242, 254, 0.25), rgba(155, 95, 255, 0.34));
  border: 1px solid rgba(185, 210, 255, 0.5);
  color: #ffffff;
  font-size: 12.5px;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
  transition: all 0.25s ease;
}

.btn-neon-primary:hover:not(:disabled) {
  border-color: #ffffff;
  box-shadow: 0 0 22px rgba(0, 242, 254, 0.35);
}

.btn-neon-ghost {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  padding: 10px 18px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.04);
  border: 1px solid rgba(165, 190, 255, 0.3);
  color: #e6f2ff;
  font-size: 12.5px;
  font-weight: 600;
  text-decoration: none;
  cursor: pointer;
  transition: all 0.25s ease;
}

.btn-neon-ghost:hover:not(:disabled) {
  border-color: #c49bff;
  background: rgba(155, 105, 255, 0.16);
}

.status-msg {
  font-size: 12px;
}
.status-msg.is-ok {
  color: #6ee7b7;
}
.status-msg.is-err {
  color: #ff9aa8;
}

/* ================= ПОСЛЕДНИЙ ФИЛЬМ НА ОЧЕРЕДИ ================= */
.library-cta-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 12px;
}

.empty-queue-box {
  padding: 24px;
  border-radius: 14px;
  background: rgba(8, 12, 26, 0.55);
  border: 1px dashed rgba(155, 195, 255, 0.22);
  display: flex;
  align-items: center;
  justify-content: space-between;
  flex-wrap: wrap;
  gap: 14px;
  font-size: 0.88rem;
  color: rgba(215, 230, 250, 0.72);
}

.latest-movie-card {
  display: flex;
  gap: 20px;
  padding: 16px;
  border-radius: 16px;
  background: rgba(8, 13, 28, 0.65);
  border: 1px solid rgba(155, 200, 255, 0.22);
}

.latest-movie-poster {
  width: 102px;
  height: 148px;
  border-radius: 10px;
  object-fit: cover;
  flex-shrink: 0;
  border: 1px solid rgba(190, 220, 255, 0.32);
  box-shadow: 0 10px 26px rgba(0, 0, 0, 0.65);
}

.latest-movie-poster.is-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  background: rgba(255, 255, 255, 0.05);
  font-size: 28px;
}

.latest-movie-body {
  min-width: 0;
  flex: 1;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.latest-badges {
  display: flex;
  align-items: center;
  gap: 8px;
}

.status-pill {
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.04em;
}

.status-pill.is-watching {
  background: rgba(0, 242, 254, 0.16);
  border: 1px solid rgba(0, 242, 254, 0.45);
  color: #9beeff;
}

.status-pill.is-planned {
  background: rgba(165, 105, 255, 0.18);
  border: 1px solid rgba(185, 145, 255, 0.45);
  color: #dec9ff;
}

.year-pill {
  font-size: 0.8rem;
  color: #cbb6ff;
}

.latest-movie-title {
  margin: 0;
  font-size: 1.2rem;
  font-weight: 700;
  color: #ffffff;
}

.latest-genres {
  display: flex;
  flex-wrap: wrap;
  gap: 6px;
}

.genre-chip {
  padding: 3px 10px;
  border-radius: 999px;
  font-size: 10.5px;
  background: rgba(255, 255, 255, 0.07);
  color: #d6e8ff;
}

.latest-actions {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
  margin-top: auto;
  padding-top: 6px;
}

.sphere-caption-top {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
}

.chat-clear-btn {
  padding: 3px 9px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(155, 195, 255, 0.25);
  color: rgba(215, 230, 250, 0.72);
  font-size: 10px;
  cursor: pointer;
  transition: all 0.2s ease;
}

.chat-clear-btn:hover {
  border-color: #ff9aa8;
  color: #ff9aa8;
}

.sphere-stage {
  position: relative;
  width: 86px;
  height: 86px;
  flex-shrink: 0;
  display: flex;
  align-items: center;
  justify-content: center;
}

.profile-core-canvas {
  width: 240px;
  height: 240px;
  flex-shrink: 0;
  pointer-events: none;
  display: block;
  -webkit-mask-image: radial-gradient(circle at center, #000 56%, transparent 72%);
  mask-image: radial-gradient(circle at center, #000 56%, transparent 72%);
}

@media (max-width: 1200px) {
  .profile-layout {
    grid-template-columns: 1fr;
  }
  .ai-discuss-sidebar {
    position: static;
  }
}

@media (max-width: 960px) {
  .profile-page {
    padding: 28px 20px 100px;
  }
  .top-panels-grid,
  .form-row-two {
    grid-template-columns: 1fr;
  }
}
</style>