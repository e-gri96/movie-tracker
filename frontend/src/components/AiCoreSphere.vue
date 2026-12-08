<template>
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
        :class="{ 'is-thinking': isThinking }"
        :style="{ '--text-energy': textEnergy }"
      >
        <canvas ref="coreCanvasRef" class="ai-core-canvas" width="420" height="420" />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, onUnmounted } from 'vue';

const props = defineProps<{
  isThinking: boolean;
  textEnergy: number;
  coreOffset: { x: number; y: number };
  coreRotation: { x: number; y: number };
}>();

const coreRef = ref<HTMLElement | null>(null);
const coreCanvasRef = ref<HTMLCanvasElement | null>(null);
let coreAnimationFrameId: number | null = null;

const setDeform = (deformX: number, deformY: number) => {
  if (!coreRef.value) return;
  const coreEl = coreRef.value.querySelector('.ai-core') as HTMLElement | null;
  if (coreEl) {
    coreEl.style.setProperty('--deform-x', `${deformX}px`);
    coreEl.style.setProperty('--deform-y', `${deformY}px`);
  }
};

defineExpose({ setDeform });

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
  let thinkingBlend = 0;

  const ribbons = [
    { freq: 2.1, speed: 0.014, phase: 0.0, amp: 24, tilt: -0.35, color1: 'rgba(0, 242, 254, 0.0)', color2: 'rgba(0, 242, 254, 0.85)', color3: 'rgba(130, 90, 255, 0.0)' },
    { freq: 1.7, speed: -0.011, phase: 1.4, amp: 28, tilt: 0.45, color1: 'rgba(90, 120, 255, 0.0)', color2: 'rgba(175, 85, 255, 0.8)', color3: 'rgba(0, 242, 254, 0.0)' },
    { freq: 2.5, speed: 0.017, phase: 2.8, amp: 20, tilt: 0.15, color1: 'rgba(0, 200, 255, 0.0)', color2: 'rgba(220, 245, 255, 0.9)', color3: 'rgba(120, 80, 255, 0.0)' },
    { freq: 1.4, speed: -0.009, phase: 4.1, amp: 26, tilt: -0.6, color1: 'rgba(140, 70, 255, 0.0)', color2: 'rgba(95, 165, 255, 0.75)', color3: 'rgba(0, 242, 254, 0.0)' },
    { freq: 2.0, speed: 0.012, phase: 5.2, amp: 22, tilt: 0.75, color1: 'rgba(0, 242, 254, 0.0)', color2: 'rgba(190, 110, 255, 0.7)', color3: 'rgba(0, 242, 254, 0.0)' },
  ];

  const render = () => {
    const targetBlend = props.isThinking ? 1 : 0;
    thinkingBlend += (targetBlend - thinkingBlend) * 0.05;

    const speedMultiplier = 1 + thinkingBlend * 1.45 + props.textEnergy * 0.75;
    time += speedMultiplier;

    ctx.clearRect(0, 0, size, size);

    const breathAmp = 2.5 + thinkingBlend * 1.8;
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

      const coronaLayers = 14;
      for (let c = 0; c < coronaLayers; c++) {
        const normC = c / (coronaLayers - 1);
        const layerAlpha = Math.pow(1 - normC, 2.1) * 0.13 * thinkingBlend;
        if (layerAlpha < 0.004) continue;

        ctx.beginPath();
        const steps = 120;
        for (let s = 0; s <= steps; s++) {
          const angle = (s / steps) * Math.PI * 2;
          const wave1 = Math.sin(angle * 4 + time * 0.022 + normC * 0.9) * 9.5;
          const wave2 = Math.cos(angle * 3 - time * 0.016 - normC * 0.6) * 8;
          const wave3 = Math.sin(angle * 7 + time * 0.03) * 3.5;
          const bulge = Math.max(0, wave1 + wave2 + wave3) * (0.45 + normC * 1.15) * thinkingBlend;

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

onMounted(() => {
  startCoreCanvasAnimation();
});

onUnmounted(() => {
  if (coreAnimationFrameId) cancelAnimationFrame(coreAnimationFrameId);
});
</script>

<style scoped>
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
  width: 420px;
  height: 420px;
  flex-shrink: 0;
  pointer-events: none;
  display: block;
  -webkit-mask-image: radial-gradient(circle at center, #000 58%, transparent 72%);
  mask-image: radial-gradient(circle at center, #000 58%, transparent 72%);
}

@keyframes coreIdleDrift {
  0% { transform: translate3d(0px, 0px, 0px) rotateX(0deg) rotateY(0deg) rotateZ(0deg); }
  25% { transform: translate3d(7px, -9px, 8px) rotateX(4deg) rotateY(5deg) rotateZ(1.5deg); }
  50% { transform: translate3d(0px, -14px, 0px) rotateX(0deg) rotateY(0deg) rotateZ(0deg); }
  75% { transform: translate3d(-7px, -6px, -6px) rotateX(-3deg) rotateY(-5deg) rotateZ(-1.5deg); }
  100% { transform: translate3d(0px, 0px, 0px) rotateX(0deg) rotateY(0deg) rotateZ(0deg); }
}
</style>
