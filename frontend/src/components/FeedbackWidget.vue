<template>
  <div class="feedback-widget-root">
    <!-- Неоновая кнопка-капсула на Canvas внизу по центру -->
    <button
      type="button"
      class="feedback-capsule-btn"
      aria-label="Оставить обратную связь"
      @mouseenter="isHovered = true"
      @mouseleave="isHovered = false"
      @click="isOpen = true"
    >
      <span class="capsule-tooltip">ОСТАВИТЬ ОС</span>
      <canvas ref="capsuleCanvasRef" class="capsule-canvas" width="220" height="120" />
    </button>

    <!-- Модальное окно обратной связи -->
    <Transition name="fb-fade">
      <div v-if="isOpen" class="fb-modal-overlay" @click.self="closeModal">
        <div class="fb-modal" @paste="handlePaste">
          <button type="button" class="fb-close-btn" @click="closeModal">✕</button>

          <span class="fb-kicker">SYSTEM TELEMETRY // FEEDBACK</span>
          <h3 class="fb-title">Обратная связь</h3>

          <form class="fb-form" @submit.prevent="submitFeedback">
            <!-- Отдельный селект типа обращения -->
            <div class="fb-row">
              <label class="fb-label">Тип обращения</label>
              <div class="fb-select-wrap">
                <select v-model="form.type" class="fb-input fb-select">
                  <option value="bug">🐞 Сообщить об ошибке</option>
                  <option value="feature">✦ Предложить доработку</option>
                </select>
              </div>
            </div>

            <div class="fb-row">
              <label class="fb-label">
                {{ form.type === 'bug' ? 'Что пошло не так?' : 'Что можно улучшить?' }} *
              </label>
              <textarea
                v-model="form.message"
                rows="4"
                required
                :placeholder="
                  form.type === 'bug'
                    ? 'Опишите шаги, при которых возникла ошибка...'
                    : 'Опишите вашу идею или новую функцию...'
                "
                class="fb-input fb-textarea"
              />
            </div>

            <!-- Скриншот (1 файл) -->
            <div class="fb-row">
              <label class="fb-label">
                Скриншот (можно выбрать файл, перетащить или вставить через Ctrl+V)
              </label>

              <label
                v-if="!preview"
                class="fb-upload-zone"
                :class="{ 'is-dragover': isDragOver }"
                @dragover.prevent="isDragOver = true"
                @dragleave.prevent="isDragOver = false"
                @drop.prevent="handleDrop"
              >
                <input
                  type="file"
                  accept="image/*"
                  class="fb-hidden-input"
                  @change="handleFileSelect"
                />
                <span>📎 Выбрать скриншот или перетащить сюда</span>
              </label>

              <div v-else class="fb-preview-box">
                <img :src="preview.url" alt="Screenshot" class="fb-preview-img" />
                <button
                  type="button"
                  class="fb-remove-img"
                  title="Удалить скриншот"
                  @click="removeScreenshot"
                >
                  ✕
                </button>
              </div>
            </div>

            <div class="fb-footer">
              <button type="submit" class="fb-submit-btn" :disabled="sending">
                {{ sending ? 'Отправка...' : 'Отправить' }}
              </button>
              <span v-if="statusOk" class="fb-msg is-ok">✓ Отправлено! Спасибо</span>
              <span v-if="statusErr" class="fb-msg is-err">{{ statusErr }}</span>
            </div>
          </form>
        </div>
      </div>
    </Transition>
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, reactive, ref } from 'vue';
import { useAuth } from '@/composables/useAuth';
import { feedbackApi } from '@/api/feedbackApi';

const { user } = useAuth();

const isOpen = ref(false);
const isHovered = ref(false);
const isDragOver = ref(false);
const sending = ref(false);
const statusOk = ref(false);
const statusErr = ref('');

const capsuleCanvasRef = ref<HTMLCanvasElement | null>(null);
let rafId: number | null = null;

const form = reactive({
  type: 'bug' as 'bug' | 'feature',
  message: '',
});

const screenshotFile = ref<File | null>(null);
const preview = ref<{ url: string } | null>(null);

// Отрисовка светящейся плазменной капсулы на Canvas
const startCapsuleAnimation = () => {
  const canvas = capsuleCanvasRef.value;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const w = canvas.width;
  const h = canvas.height;
  const cx = w / 2;
  const cy = h / 2;

  let time = 0;
  let hoverBlend = 0;

  const drawCapsulePath = (cw: number, ch: number) => {
    const r = ch / 2;
    const x = cx - cw / 2;
    const y = cy - ch / 2;
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.lineTo(x + cw - r, y);
    ctx.arc(x + cw - r, y + r, r, -Math.PI / 2, Math.PI / 2);
    ctx.lineTo(x + r, y + ch);
    ctx.arc(x + r, y + r, r, Math.PI / 2, (Math.PI * 3) / 2);
    ctx.closePath();
  };

  const render = () => {
    const targetHover = isHovered.value ? 1 : 0;
    hoverBlend += (targetHover - hoverBlend) * 0.1;
    time += 0.025 + hoverBlend * 0.035;

    ctx.clearRect(0, 0, w, h);

    const pulse = Math.sin(time * 1.4) * 1.2;
    const capW = 92 + hoverBlend * 10 + pulse * 0.6;
    const capH = 40 + hoverBlend * 4 + pulse * 0.3;

    // 1. Внешнее многослойное неоновое свечение (бирюза + фиолетовый)
    ctx.save();
    ctx.globalCompositeOperation = 'screen';

    const leftGlow = ctx.createRadialGradient(
      cx - capW * 0.32,
      cy,
      4,
      cx - capW * 0.25,
      cy,
      54 + hoverBlend * 18,
    );
    leftGlow.addColorStop(0, `rgba(0, 242, 254, ${0.42 + hoverBlend * 0.32})`);
    leftGlow.addColorStop(0.55, `rgba(0, 200, 255, ${0.18 + hoverBlend * 0.18})`);
    leftGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = leftGlow;
    ctx.fillRect(0, 0, w, h);

    const rightGlow = ctx.createRadialGradient(
      cx + capW * 0.32,
      cy,
      4,
      cx + capW * 0.25,
      cy,
      54 + hoverBlend * 18,
    );
    rightGlow.addColorStop(0, `rgba(165, 95, 255, ${0.45 + hoverBlend * 0.32})`);
    rightGlow.addColorStop(0.55, `rgba(120, 75, 245, ${0.18 + hoverBlend * 0.18})`);
    rightGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = rightGlow;
    ctx.fillRect(0, 0, w, h);
    ctx.restore();

    // 2. Внутреннее пространство капсулы (обрезка по контуру)
    ctx.save();
    drawCapsulePath(capW, capH);
    ctx.clip();

    // Тёмно-космическая стеклянная подложка
    const bgGrad = ctx.createLinearGradient(cx - capW / 2, cy - capH / 2, cx + capW / 2, cy + capH / 2);
    bgGrad.addColorStop(0, 'rgba(10, 22, 46, 0.92)');
    bgGrad.addColorStop(0.5, 'rgba(18, 16, 44, 0.94)');
    bgGrad.addColorStop(1, 'rgba(28, 14, 54, 0.92)');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, w, h);

    // Плазменные шёлковые волны внутри капсулы
    ctx.globalCompositeOperation = 'screen';
    const waves = [
      { speed: 1.1, freq: 0.065, amp: 7, phase: 0, c1: 'rgba(0, 242, 254, 0.55)', c2: 'rgba(130, 90, 255, 0.25)' },
      { speed: -0.85, freq: 0.05, amp: 8, phase: 2.1, c1: 'rgba(175, 95, 255, 0.55)', c2: 'rgba(0, 242, 254, 0.25)' },
      { speed: 1.4, freq: 0.08, amp: 5, phase: 4.2, c1: 'rgba(90, 220, 255, 0.45)', c2: 'rgba(195, 130, 255, 0.35)' },
    ];

    waves.forEach((wv) => {
      ctx.beginPath();
      const startX = cx - capW / 2 - 4;
      const endX = cx + capW / 2 + 4;
      for (let x = startX; x <= endX; x += 2) {
        const y =
          cy +
          Math.sin((x - cx) * wv.freq + time * wv.speed + wv.phase) *
            (wv.amp + hoverBlend * 2.5);
        if (x === startX) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      const wGrad = ctx.createLinearGradient(startX, cy, endX, cy);
      wGrad.addColorStop(0, wv.c1);
      wGrad.addColorStop(1, wv.c2);
      ctx.strokeStyle = wGrad;
      ctx.lineWidth = 5 + hoverBlend * 2;
      ctx.stroke();
    });

    // Верхний стеклянный блик
    const glossGrad = ctx.createLinearGradient(cx, cy - capH / 2, cx, cy);
    glossGrad.addColorStop(0, `rgba(210, 245, 255, ${0.22 + hoverBlend * 0.14})`);
    glossGrad.addColorStop(1, 'rgba(255, 255, 255, 0)');
    ctx.fillStyle = glossGrad;
    ctx.fillRect(cx - capW / 2, cy - capH / 2, capW, capH / 2);

    ctx.restore();

    // 3. Неоновый контур капсулы
    ctx.save();
    drawCapsulePath(capW, capH);
    const borderGrad = ctx.createLinearGradient(cx - capW / 2, cy, cx + capW / 2, cy);
    borderGrad.addColorStop(0, `rgba(0, 242, 254, ${0.8 + hoverBlend * 0.2})`);
    borderGrad.addColorStop(0.5, `rgba(195, 235, 255, ${0.65 + hoverBlend * 0.35})`);
    borderGrad.addColorStop(1, `rgba(175, 105, 255, ${0.85 + hoverBlend * 0.15})`);
    ctx.strokeStyle = borderGrad;
    ctx.lineWidth = 1.5 + hoverBlend * 0.7;
    ctx.shadowColor = hoverBlend > 0.3 ? 'rgba(0, 242, 254, 0.9)' : 'rgba(135, 175, 255, 0.65)';
    ctx.shadowBlur = 10 + hoverBlend * 10;
    ctx.stroke();
    ctx.restore();

    // 4. Светящаяся иконка сообщения в центре капсулы
    ctx.save();
    ctx.translate(cx, cy);
    const iconScale = 1 + hoverBlend * 0.1;
    ctx.scale(iconScale, iconScale);

    ctx.strokeStyle = '#eef8ff';
    ctx.lineWidth = 1.8;
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.shadowColor = '#00f2fe';
    ctx.shadowBlur = 8 + hoverBlend * 8;

    // Контур облачка диалога
    ctx.beginPath();
    ctx.moveTo(-8, -5);
    ctx.lineTo(8, -5);
    ctx.quadraticCurveTo(10, -5, 10, -3);
    ctx.lineTo(10, 4);
    ctx.quadraticCurveTo(10, 6, 8, 6);
    ctx.lineTo(-2, 6);
    ctx.lineTo(-6, 9.5);
    ctx.lineTo(-6, 6);
    ctx.lineTo(-8, 6);
    ctx.quadraticCurveTo(-10, 6, -10, 4);
    ctx.lineTo(-10, -3);
    ctx.quadraticCurveTo(-10, -5, -8, -5);
    ctx.closePath();
    ctx.stroke();

    // Три светящиеся точки внутри облачка
    ctx.fillStyle = '#00f2fe';
    [-4, 0, 4].forEach((dx) => {
      ctx.beginPath();
      ctx.arc(dx, 0.5, 1.15, 0, Math.PI * 2);
      ctx.fill();
    });

    ctx.restore();

    rafId = requestAnimationFrame(render);
  };

  render();
};

const MAX_FILE_SIZE_BYTES = 10 * 1024 * 1024;
let closeTimerId: number | null = null;

const setFile = (incoming: FileList | File[]) => {
  const image = Array.from(incoming).find((f) => f.type.startsWith('image/'));
  if (!image) return;

  if (image.size > MAX_FILE_SIZE_BYTES) {
    statusErr.value = 'Размер скриншота не должен превышать 10 МБ';
    return;
  }

  statusErr.value = '';
  if (preview.value) URL.revokeObjectURL(preview.value.url);
  screenshotFile.value = image;
  preview.value = { url: URL.createObjectURL(image) };
};

const handleKeydown = (e: KeyboardEvent) => {
  if (e.key === 'Escape' && isOpen.value) {
    closeModal();
  }
};

const handleFileSelect = (e: Event) => {
  const input = e.target as HTMLInputElement;
  if (input.files) {
    setFile(input.files);
    input.value = '';
  }
};

const handleDrop = (e: DragEvent) => {
  isDragOver.value = false;
  if (e.dataTransfer?.files?.length) {
    setFile(e.dataTransfer.files);
  }
};

const handlePaste = (e: ClipboardEvent) => {
  if (e.clipboardData?.files?.length) {
    setFile(e.clipboardData.files);
  }
};

const removeScreenshot = () => {
  if (preview.value) URL.revokeObjectURL(preview.value.url);
  preview.value = null;
  screenshotFile.value = null;
};

const resetForm = () => {
  form.type = 'bug';
  form.message = '';
  removeScreenshot();
  statusErr.value = '';
};

const closeModal = () => {
  if (sending.value) return;
  if (closeTimerId) {
    window.clearTimeout(closeTimerId);
    closeTimerId = null;
  }
  isOpen.value = false;
  statusOk.value = false;
  statusErr.value = '';
};

const submitFeedback = async () => {
  if (!form.message.trim() || sending.value) return;
  sending.value = true;
  statusOk.value = false;
  statusErr.value = '';

  try {
    const fd = new FormData();
    fd.append('type', form.type);
    fd.append('message', form.message.trim());
    fd.append('pageUrl', window.location.href);
    if (user.value?.users_id) fd.append('users_id', String(user.value.users_id));
    fd.append('userLogin', user.value?.login || 'Гость');
    if (screenshotFile.value) {
      fd.append('screenshots', screenshotFile.value);
    }

    await feedbackApi.sendFeedback(fd);

    statusOk.value = true;
    resetForm();
    closeTimerId = window.setTimeout(() => {
      statusOk.value = false;
      isOpen.value = false;
      closeTimerId = null;
    }, 1500);
  } catch (err: any) {
    statusErr.value = err?.message || 'Не удалось отправить сообщение';
  } finally {
    sending.value = false;
  }
};

onMounted(() => {
  startCapsuleAnimation();
  window.addEventListener('keydown', handleKeydown);
});

onUnmounted(() => {
  window.removeEventListener('keydown', handleKeydown);
  if (closeTimerId) window.clearTimeout(closeTimerId);
  if (rafId) cancelAnimationFrame(rafId);
  if (preview.value) URL.revokeObjectURL(preview.value.url);
});
</script>

<style scoped>
.feedback-capsule-btn {
  position: fixed;
  left: 50%;
  bottom: -6px; /* было 10px — опустили к самому нижнему краю */
  transform: translateX(-50%);
  z-index: 9000;
  width: 150px;
  height: 62px; /* уменьшили прозрачный отступ вокруг капсулы */
  padding: 0;
  border: none;
  background: transparent;
  display: flex;
  align-items: center;
  justify-content: center;
  cursor: pointer;
  outline: none;
}

.capsule-canvas {
  width: 150px;
  height: 62px;
  display: block;
  pointer-events: none;
}

.capsule-tooltip {
  position: absolute;
  bottom: calc(100% - 6px);
  left: 50%;
  transform: translateX(-50%) translateY(6px);
  padding: 6px 14px;
  border-radius: 999px;
  background: linear-gradient(135deg, rgba(12, 22, 46, 0.94), rgba(28, 15, 56, 0.96));
  backdrop-filter: blur(14px);
  -webkit-backdrop-filter: blur(14px);
  border: 1px solid rgba(0, 242, 254, 0.6);
  box-shadow:
    0 8px 24px rgba(0, 0, 0, 0.7),
    0 0 18px rgba(0, 242, 254, 0.35),
    0 0 28px rgba(155, 95, 255, 0.25);
  color: #ffffff;
  font-size: 10.5px;
  font-weight: 700;
  letter-spacing: 0.16em;
  white-space: nowrap;
  pointer-events: none;
  opacity: 0;
  transition:
    opacity 0.24s ease,
    transform 0.24s cubic-bezier(0.22, 1, 0.36, 1);
}

.feedback-capsule-btn:hover .capsule-tooltip {
  opacity: 1;
  transform: translateX(-50%) translateY(0);
}

/* МОДАЛКА */
.fb-modal-overlay {
  position: fixed;
  inset: 0;
  background: rgba(5, 7, 16, 0.8);
  backdrop-filter: blur(10px);
  -webkit-backdrop-filter: blur(10px);
  z-index: 9999;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 16px;
}

.fb-modal {
  position: relative;
  width: 100%;
  max-width: 440px;
  padding: 26px;
  border-radius: 20px;
  background: linear-gradient(145deg, rgba(13, 20, 42, 0.95), rgba(24, 15, 46, 0.97));
  border: 1px solid rgba(165, 190, 255, 0.35);
  box-shadow:
    0 24px 60px rgba(0, 0, 0, 0.85),
    0 0 32px rgba(0, 242, 254, 0.14);
  color: #eef6ff;
  font-family: system-ui, -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
}

.fb-close-btn {
  position: absolute;
  top: 14px;
  right: 16px;
  background: none;
  border: none;
  color: rgba(255, 255, 255, 0.55);
  font-size: 18px;
  cursor: pointer;
  transition: color 0.2s ease;
}

.fb-close-btn:hover {
  color: #ffffff;
}

.fb-kicker {
  display: block;
  font-size: 9.5px;
  font-weight: 700;
  letter-spacing: 0.16em;
  color: #9beeff;
  margin-bottom: 4px;
}

.fb-title {
  margin: 0 0 16px;
  font-size: 1.2rem;
  color: #ffffff;
}

.fb-form {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

.fb-row {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.fb-label {
  font-size: 11px;
  color: rgba(210, 226, 248, 0.75);
}

.fb-input {
  width: 100%;
  box-sizing: border-box;
  padding: 10px 13px;
  border-radius: 10px;
  background: rgba(8, 12, 24, 0.72);
  border: 1px solid rgba(135, 175, 255, 0.24);
  color: #edf6ff;
  font-size: 13px;
  outline: none;
  transition: border-color 0.2s ease, box-shadow 0.2s ease;
}

.fb-input:focus {
  border-color: #00f2fe;
  box-shadow: 0 0 14px rgba(0, 242, 254, 0.18);
}

.fb-select-wrap {
  position: relative;
}

.fb-select-wrap::after {
  content: '▾';
  position: absolute;
  right: 12px;
  top: 50%;
  transform: translateY(-50%);
  color: #9beeff;
  pointer-events: none;
}

.fb-select {
  appearance: none;
  cursor: pointer;
  padding-right: 28px;
}

.fb-select option {
  background: #0e152b;
  color: #edf6ff;
}

.fb-textarea {
  resize: vertical;
  font-family: inherit;
}

.fb-upload-zone {
  padding: 14px;
  border-radius: 10px;
  border: 1px dashed rgba(155, 195, 255, 0.35);
  background: rgba(255, 255, 255, 0.03);
  text-align: center;
  font-size: 12px;
  color: #9beeff;
  cursor: pointer;
  transition: border-color 0.2s ease, background 0.2s ease;
}

.fb-upload-zone:hover,
.fb-upload-zone.is-dragover {
  border-color: #00f2fe;
  background: rgba(0, 242, 254, 0.08);
}

.fb-hidden-input {
  display: none;
}

.fb-preview-box {
  position: relative;
  width: 96px;
  height: 72px;
  border-radius: 10px;
  overflow: hidden;
  border: 1px solid rgba(0, 242, 254, 0.45);
}

.fb-preview-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.fb-remove-img {
  position: absolute;
  top: 4px;
  right: 4px;
  width: 20px;
  height: 20px;
  border-radius: 50%;
  border: none;
  background: rgba(5, 7, 16, 0.85);
  color: #ffffff;
  font-size: 11px;
  cursor: pointer;
}

.fb-footer {
  display: flex;
  align-items: center;
  gap: 12px;
}

.fb-submit-btn {
  padding: 10px 22px;
  border-radius: 999px;
  background: linear-gradient(135deg, rgba(0, 242, 254, 0.25), rgba(155, 95, 255, 0.34));
  border: 1px solid rgba(185, 210, 255, 0.5);
  color: #ffffff;
  font-size: 12.5px;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s ease;
}

.fb-submit-btn:hover:not(:disabled) {
  border-color: #ffffff;
  box-shadow: 0 0 20px rgba(0, 242, 254, 0.35);
}

.fb-submit-btn:disabled {
  opacity: 0.6;
  cursor: default;
}

.fb-msg {
  font-size: 12px;
}

.fb-msg.is-ok {
  color: #6ee7b7;
}

.fb-msg.is-err {
  color: #ff9aa8;
}

.fb-fade-enter-active,
.fb-fade-leave-active {
  transition: opacity 0.22s ease;
}

.fb-fade-enter-from,
.fb-fade-leave-to {
  opacity: 0;
}
</style>
