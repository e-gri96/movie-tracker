<template>
  <canvas ref="bgCanvasRef" class="ambient-bg-canvas" />
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue';

const props = withDefaults(
  defineProps<{
    particleCount?: number;
    interactive?: boolean;
  }>(),
  {
    particleCount: 45,
    interactive: true,
  },
);

const bgCanvasRef = ref<HTMLCanvasElement | null>(null);
let bgAnimationFrameId: number | null = null;
const mouseBgPos = { x: -9999, y: -9999 };

const handleWindowMouseMove = (event: MouseEvent) => {
  if (!props.interactive) return;
  mouseBgPos.x = event.clientX;
  mouseBgPos.y = event.clientY;
};

const handleWindowMouseLeave = () => {
  mouseBgPos.x = -9999;
  mouseBgPos.y = -9999;
};

const resizeBg = () => {
  const canvas = bgCanvasRef.value;
  if (!canvas) return;
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
};

const startBgCanvasAnimation = () => {
  const canvas = bgCanvasRef.value;
  if (!canvas) return;
  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  resizeBg();
  window.addEventListener('resize', resizeBg);

  const particles = Array.from({ length: props.particleCount }, (_, i) => {
    const isViolet = i % 3 === 0;
    const isNear = i % 5 === 0;
    return {
      x: Math.random() * window.innerWidth,
      y: Math.random() * window.innerHeight,
      vx: (Math.random() - 0.5) * (isNear ? 0.35 : 0.18),
      vy: -0.15 - Math.random() * (isNear ? 0.35 : 0.2),
      radius: isNear ? 2.4 + Math.random() * 1.4 : 1.1 + Math.random() * 1.1,
      phase: Math.random() * Math.PI * 2,
      twinkleSpeed: 0.015 + Math.random() * 0.025,
      color: isViolet ? '170, 110, 255' : '0, 242, 254',
      baseAlpha: isNear ? 0.55 : 0.32,
    };
  });

  let t = 0;

  const renderBg = () => {
    t += 0.008;
    const w = canvas.width;
    const h = canvas.height;

    ctx.clearRect(0, 0, w, h);

    // 1. Два плавно дрейфующих световых пятна (глубокая космическая дымка)
    const neb1X = w * 0.22 + Math.sin(t * 0.7) * (w * 0.08);
    const neb1Y = h * 0.28 + Math.cos(t * 0.5) * (h * 0.08);
    const grad1 = ctx.createRadialGradient(neb1X, neb1Y, 0, neb1X, neb1Y, w * 0.42);
    grad1.addColorStop(0, 'rgba(0, 210, 255, 0.075)');
    grad1.addColorStop(0.5, 'rgba(30, 80, 180, 0.03)');
    grad1.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad1;
    ctx.fillRect(0, 0, w, h);

    const neb2X = w * 0.78 + Math.cos(t * 0.6) * (w * 0.09);
    const neb2Y = h * 0.72 + Math.sin(t * 0.8) * (h * 0.08);
    const grad2 = ctx.createRadialGradient(neb2X, neb2Y, 0, neb2X, neb2Y, w * 0.45);
    grad2.addColorStop(0, 'rgba(145, 80, 255, 0.08)');
    grad2.addColorStop(0.5, 'rgba(70, 40, 160, 0.03)');
    grad2.addColorStop(1, 'rgba(0, 0, 0, 0)');
    ctx.fillStyle = grad2;
    ctx.fillRect(0, 0, w, h);

    // 2. Обновляем и рисуем живые искры + тонкие связи между близкими частицами
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i]!;
      p.phase += p.twinkleSpeed;
      p.x += p.vx + Math.sin(t + p.phase) * 0.15;
      p.y += p.vy;

      const dxMouse = mouseBgPos.x - p.x;
      const dyMouse = mouseBgPos.y - p.y;
      const distMouse = Math.hypot(dxMouse, dyMouse);
      if (distMouse < 180 && distMouse > 1) {
        const force = (180 - distMouse) / 180;
        p.x -= (dxMouse / distMouse) * force * 0.45;
        p.y -= (dyMouse / distMouse) * force * 0.45;
      }

      if (p.y < -20) { p.y = h + 20; p.x = Math.random() * w; }
      if (p.x < -20) p.x = w + 20;
      if (p.x > w + 20) p.x = -20;

      const twinkle = 0.45 + 0.55 * Math.sin(p.phase);
      const alpha = p.baseAlpha * twinkle;

      const glow = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.radius * 4.5);
      glow.addColorStop(0, `rgba(${p.color}, ${alpha})`);
      glow.addColorStop(1, `rgba(${p.color}, 0)`);
      ctx.fillStyle = glow;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius * 4.5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.95})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius * 0.55, 0, Math.PI * 2);
      ctx.fill();

      for (let j = i + 1; j < particles.length; j++) {
        const p2 = particles[j]!;
        const dist = Math.hypot(p.x - p2.x, p.y - p2.y);
        if (dist < 115) {
          const lineAlpha = (1 - dist / 115) * 0.12 * twinkle;
          ctx.strokeStyle = `rgba(110, 215, 255, ${lineAlpha})`;
          ctx.lineWidth = 0.7;
          ctx.beginPath();
          ctx.moveTo(p.x, p.y);
          ctx.lineTo(p2.x, p2.y);
          ctx.stroke();
        }
      }
    }

    bgAnimationFrameId = requestAnimationFrame(renderBg);
  };

  renderBg();
};

onMounted(() => {
  startBgCanvasAnimation();
  if (props.interactive) {
    window.addEventListener('mousemove', handleWindowMouseMove, { passive: true });
    document.addEventListener('mouseleave', handleWindowMouseLeave);
  }
});

onUnmounted(() => {
  window.removeEventListener('resize', resizeBg);
  window.removeEventListener('mousemove', handleWindowMouseMove);
  document.removeEventListener('mouseleave', handleWindowMouseLeave);
  if (bgAnimationFrameId) cancelAnimationFrame(bgAnimationFrameId);
});
</script>

<style scoped>
.ambient-bg-canvas {
  position: fixed;
  inset: 0;
  width: 100%;
  height: 100%;
  z-index: 1;
  pointer-events: none;
}
</style>
