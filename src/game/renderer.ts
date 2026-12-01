import { GOAT_SPRITE_METRICS, type LoadedAssets, SPRITE_CROPS } from './assets';
import {
  CLAY_BG_COLOR,
  MAP_HEIGHT,
  MAP_WIDTH,
  TREE_GOAL,
} from './levelData';
import { type EffectsPool } from './particles';
import {
  DIFFICULTY_CONFIGS,
  PHYSICS,
  type SimulationState,
  getHeadbuttHitbox,
} from './physics';

export interface ViewportMetrics {
  scale: number;
  viewWorldW: number;
  viewWorldH: number;
  offsetX: number;
  offsetY: number;
}

export function computeViewportMetrics(
  canvasCssW: number,
  canvasCssH: number
): ViewportMetrics {
  const aspect = canvasCssW / Math.max(1, canvasCssH);
  // Desktop landscape: fit full horizontal arena (3141px) so player sees entire floor left-to-right,
  // while showing roughly the bottom 1/3 vertically (~1600-1950 world px of 4472).
  // Narrow/portrait viewports: zoom to ~1/3 height vertically and track horizontally as well.
  let scale: number;
  if (aspect >= 1.1) {
    scale = canvasCssW / MAP_WIDTH;
    // Cap vertical view to at most 46% of map so camera visibly follows upward on ultra-tall monitors
    const maxWorldH = MAP_HEIGHT * 0.45;
    if (canvasCssH / scale > maxWorldH) {
      scale = canvasCssH / maxWorldH;
    }
  } else {
    scale = canvasCssH / (MAP_HEIGHT / 3);
  }

  const viewWorldW = Math.min(MAP_WIDTH, canvasCssW / scale);
  const viewWorldH = Math.min(MAP_HEIGHT, canvasCssH / scale);
  const renderedW = Math.min(canvasCssW, MAP_WIDTH * scale);
  const offsetX = Math.max(0, (canvasCssW - renderedW) * 0.5);
  const offsetY = 0;

  return { scale, viewWorldW, viewWorldH, offsetX, offsetY };
}

export function renderGameFrame(
  ctx: CanvasRenderingContext2D,
  cssW: number,
  cssH: number,
  assets: LoadedAssets,
  state: SimulationState,
  effects: EffectsPool,
  metrics: ViewportMetrics,
  nowSec: number
): void {
  // Museum gallery obsidian surround behind pottery panel
  ctx.fillStyle = '#1A120D';
  ctx.fillRect(0, 0, cssW, cssH);

  // Compute decaying trauma^2 camera shake
  const shakeMag = state.trauma * state.trauma * 24;
  const shakeX = shakeMag > 0.2 ? (Math.random() * 2 - 1) * shakeMag : 0;
  const shakeY = shakeMag > 0.2 ? (Math.random() * 2 - 1) * shakeMag : 0;

  ctx.save();
  // Clip to map viewport area
  const drawWidth = Math.min(cssW, MAP_WIDTH * metrics.scale);
  ctx.beginPath();
  ctx.rect(metrics.offsetX, metrics.offsetY, drawWidth, cssH);
  ctx.clip();

  // Transform into world coordinates
  ctx.translate(metrics.offsetX, metrics.offsetY);
  ctx.scale(metrics.scale, metrics.scale);
  ctx.translate(-state.cameraX + shakeX, -state.cameraY + shakeY);

  // 1 & 2. Draw ONLY the visible camera slice of the pre-baked opaque pottery map
  const visX = Math.max(0, Math.floor(state.cameraX - 40));
  const visY = Math.max(0, Math.floor(state.cameraY - 40));
  const visW = Math.min(MAP_WIDTH - visX, Math.ceil(metrics.viewWorldW + 80));
  const visH = Math.min(MAP_HEIGHT - visY, Math.ceil(metrics.viewWorldH + 80));
  const bScale = assets.bakedMapScale;

  ctx.fillStyle = CLAY_BG_COLOR;
  ctx.fillRect(visX, visY, visW, visH);
  if (visW > 0 && visH > 0) {
    ctx.drawImage(
      assets.bakedMap,
      visX * bScale,
      visY * bScale,
      visW * bScale,
      visH * bScale,
      visX,
      visY,
      visW,
      visH
    );
  }

  // 3. Sacred Tree (14-frame continuous swaying loop) + magical glowing green aura & floating emerald motes
  const treeFrames = assets.tree;
  const treeIdx = Math.floor(state.treeAnimTime * 9) % treeFrames.length;
  const treeImg = treeFrames[treeIdx];
  const treeCenterX = TREE_GOAL.x + TREE_GOAL.w * 0.52;
  const treeCenterY = TREE_GOAL.y + TREE_GOAL.h * 0.44;
  const outerGlowR = 168 + Math.sin(nowSec * 2.4) * 20;
  const innerGlowR = 88 + Math.sin(nowSec * 3.8 + 0.9) * 12;

  // Soft magical emerald halo behind the sacred tree
  const outerGreen = ctx.createRadialGradient(
    treeCenterX,
    treeCenterY,
    14,
    treeCenterX,
    treeCenterY,
    outerGlowR
  );
  outerGreen.addColorStop(0, 'rgba(134, 247, 174, 0.58)');
  outerGreen.addColorStop(0.45, 'rgba(52, 211, 120, 0.30)');
  outerGreen.addColorStop(0.78, 'rgba(22, 163, 74, 0.11)');
  outerGreen.addColorStop(1, 'rgba(22, 163, 74, 0)');
  ctx.fillStyle = outerGreen;
  ctx.beginPath();
  ctx.arc(treeCenterX, treeCenterY, outerGlowR, 0, Math.PI * 2);
  ctx.fill();

  const innerGreen = ctx.createRadialGradient(
    treeCenterX,
    treeCenterY - 12,
    6,
    treeCenterX,
    treeCenterY - 12,
    innerGlowR
  );
  innerGreen.addColorStop(0, 'rgba(220, 255, 228, 0.52)');
  innerGreen.addColorStop(0.55, 'rgba(74, 222, 128, 0.22)');
  innerGreen.addColorStop(1, 'rgba(74, 222, 128, 0)');
  ctx.fillStyle = innerGreen;
  ctx.beginPath();
  ctx.arc(treeCenterX, treeCenterY - 12, innerGlowR, 0, Math.PI * 2);
  ctx.fill();

  // Draw swaying tree anchored firmly on Top Floor (y=666)
  ctx.drawImage(
    treeImg,
    SPRITE_CROPS.treeFull.sx,
    SPRITE_CROPS.treeFull.sy,
    SPRITE_CROPS.treeFull.sw,
    SPRITE_CROPS.treeFull.sh,
    TREE_GOAL.x - 42,
    666 - 248,
    281,
    248
  );

  // Subtle floating magical green firefly motes & twinkling 4-point glints around canopy
  ctx.save();
  for (let m = 0; m < 7; m++) {
    const phase = (nowSec * 0.32 + m * 0.143) % 1;
    const driftX =
      treeCenterX +
      Math.sin(nowSec * 1.4 + m * 1.9) * 76 +
      ((m % 3) - 1) * 26;
    const driftY = treeCenterY + 68 - phase * 155;
    const twinkle = Math.sin(phase * Math.PI) * (0.55 + 0.45 * Math.sin(nowSec * 5.2 + m * 2.3));
    const r = 4.5 + (m % 3) * 2.2;

    // Soft emerald mote glow
    ctx.globalAlpha = twinkle * 0.55;
    ctx.fillStyle = '#4ADE80';
    ctx.beginPath();
    ctx.arc(driftX, driftY, r * 2.1, 0, Math.PI * 2);
    ctx.fill();

    // Bright mint 4-point star glint
    ctx.globalAlpha = twinkle * 0.92;
    ctx.fillStyle = '#ECFDF5';
    ctx.beginPath();
    ctx.moveTo(driftX, driftY - r * 1.4);
    ctx.lineTo(driftX + r * 0.35, driftY - r * 0.35);
    ctx.lineTo(driftX + r * 1.4, driftY);
    ctx.lineTo(driftX + r * 0.35, driftY + r * 0.35);
    ctx.lineTo(driftX, driftY + r * 1.4);
    ctx.lineTo(driftX - r * 0.35, driftY + r * 0.35);
    ctx.lineTo(driftX - r * 1.4, driftY);
    ctx.lineTo(driftX - r * 0.35, driftY - r * 0.35);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();

  // 5. Animated Evil Characters (EvilBird 9-frame loop & EvilMan 5-frame loop)
  for (const enemy of state.enemies) {
    if (!enemy.alive && enemy.koTimer <= 0) continue;

    ctx.save();
    const cx = enemy.x + enemy.w * 0.5;
    const cy = enemy.y + enemy.h * 0.5;
    ctx.translate(cx, cy);

    if (!enemy.alive) {
      ctx.globalAlpha = Math.max(0, enemy.koTimer / 0.55);
      ctx.rotate(enemy.koRotation);
    }

    // Subtle telegraph warning ring when enemy is lunging or swooping
    if (enemy.alive && enemy.telegraphTimer > 0.15) {
      ctx.save();
      ctx.strokeStyle = `rgba(200, 58, 43, ${Math.min(0.75, enemy.telegraphTimer * 0.85)})`;
      ctx.lineWidth = 6;
      ctx.beginPath();
      ctx.ellipse(0, 0, enemy.w * 0.62, enemy.h * 0.58, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    if (enemy.kind === 'evilBird') {
      const idx = Math.floor(enemy.animTime * 11) % assets.evilBird.length;
      const img = assets.evilBird[idx];
      if (enemy.dir === 1) ctx.scale(-1, 1);
      ctx.drawImage(img, -196, -196, 392, 392);
    } else {
      const idx = Math.floor(enemy.animTime * 8) % assets.evilMan.length;
      const img = assets.evilMan[idx];
      // Anchor feet solidly to top floor
      ctx.drawImage(img, -166, -138, 333, 268);
    }

    if (enemy.hitFlashTimer > 0) {
      ctx.fillStyle = 'rgba(255, 245, 224, 0.72)';
      ctx.beginPath();
      ctx.arc(0, 0, enemy.w * 0.48, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 6. Goat Protagonist (normalized across Walk, Run, one-shot Jump, and 13-frame Attack)
  const g = state.goat;
  const invulnBlink =
    g.invulnTimer > 0 && Math.floor(g.invulnTimer * 18) % 2 === 0;

  if (!invulnBlink) {
    ctx.save();
    const feetCenterX = g.x + g.w * 0.5;
    const feetY = g.y + g.h;
    ctx.translate(feetCenterX, feetY);
    ctx.scale(g.scaleX, g.scaleY);

    // Subtle ground contact shadow
    if (g.grounded) {
      ctx.fillStyle = 'rgba(11, 13, 20, 0.22)';
      ctx.beginPath();
      ctx.ellipse(0, -3, 52, 10, 0, 0, Math.PI * 2);
      ctx.fill();
    }

    if (g.headbuttTimer > 0) {
      // 13-frame rearing horn-slam Attack animation (flipped when facing left)
      const progress =
        1 - Math.max(0, g.headbuttTimer / PHYSICS.HEADBUTT_DURATION);
      const frameIdx = Math.min(
        assets.goatAttack.length - 1,
        Math.floor(progress * assets.goatAttack.length)
      );
      const img = assets.goatAttack[frameIdx];
      const m = GOAT_SPRITE_METRICS.attack;
      if (g.dir === -1) ctx.scale(-1, 1);
      ctx.drawImage(
        img,
        -m.anchorX * m.scale,
        -m.anchorY * m.scale,
        m.srcSize * m.scale,
        m.srcSize * m.scale
      );
    } else if (!g.grounded && g.jumpAnimActive) {
      // 10-frame one-shot Jump animation with per-frame hoof anchoring
      const progress = Math.min(
        0.999,
        g.jumpAnimTime / PHYSICS.JUMP_ANIM_DURATION
      );
      const frameIdx = Math.min(
        assets.goatJump.length - 1,
        Math.floor(progress * assets.goatJump.length)
      );
      const img = assets.goatJump[frameIdx];
      const m = GOAT_SPRITE_METRICS.jump;
      const frameFootY = m.frameFeetY[frameIdx] ?? m.frameFeetY[0];
      if (g.dir === -1) ctx.scale(-1, 1);
      ctx.drawImage(
        img,
        -m.anchorX * m.scale,
        -frameFootY * m.scale,
        m.srcSize * m.scale,
        m.srcSize * m.scale
      );
    } else if (state.phase === 'title') {
      // Resting ibex silhouette on Title Screen
      ctx.drawImage(assets.goatIdle, -64, -154, 128, 154);
    } else {
      // Difficulty-matched gait: Easy uses Walk, Medium & Hard use Run synced 1:1 to stridePerFrame
      const diffCfg = DIFFICULTY_CONFIGS[state.difficulty];
      const useWalk = diffCfg.gaitMode === 'walk';
      const frames = useWalk ? assets.goatWalk : assets.goatRun;
      const m = useWalk ? GOAT_SPRITE_METRICS.walk : GOAT_SPRITE_METRICS.run;
      const frameIdx =
        Math.floor(g.runDistance / diffCfg.stridePerFrame) % frames.length;
      const img = frames[frameIdx];
      if (g.dir === -1) ctx.scale(-1, 1);
      ctx.drawImage(
        img,
        -m.anchorX * m.scale,
        -m.anchorY * m.scale,
        m.srcSize * m.scale,
        m.srcSize * m.scale
      );
    }

    if (g.hitFlashTimer > 0) {
      ctx.fillStyle = 'rgba(255, 220, 210, 0.65)';
      ctx.beginPath();
      ctx.arc(0, -76, 68, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  // Hand-drawn sketch horn-slash arc synced specifically to Goat_Attack_10 (frame index 9) & follow-through (10)
  const hb = getHeadbuttHitbox(g);
  const attackProgress =
    g.headbuttTimer > 0
      ? 1 - Math.max(0, g.headbuttTimer / PHYSICS.HEADBUTT_DURATION)
      : -1;
  const attackFrameIdx =
    attackProgress >= 0
      ? Math.min(assets.goatAttack.length - 1, Math.floor(attackProgress * assets.goatAttack.length))
      : -1;

  if (hb && (attackFrameIdx === 9 || attackFrameIdx === 10)) {
    const slashProgress = Math.min(1, Math.max(0, (attackProgress * 13 - 9) / 2));
    ctx.save();
    const hornX = g.x + g.w * 0.5 + g.dir * 82;
    const hornY = g.y + g.h - 118;
    ctx.translate(hornX, hornY);
    if (g.dir === -1) ctx.scale(-1, 1);
    ctx.globalAlpha = (1 - slashProgress * 0.55) * 0.92;
    ctx.lineCap = 'round';

    // Rough double-pass charcoal-ink sketch motion smear along the horn swing
    ctx.strokeStyle = '#14100C';
    ctx.lineWidth = 6.5 * (1 - slashProgress * 0.4);
    ctx.beginPath();
    ctx.arc(-28, 12, 62, -Math.PI * 0.52, Math.PI * 0.16);
    ctx.stroke();

    ctx.lineWidth = 3.2 * (1 - slashProgress * 0.35);
    ctx.beginPath();
    ctx.arc(-18, 6, 72, -Math.PI * 0.45, Math.PI * 0.24);
    ctx.stroke();

    // Bright parchment dry-brush inner highlight stroke
    ctx.strokeStyle = '#FFF5E6';
    ctx.lineWidth = 3.5 * (1 - slashProgress * 0.4);
    ctx.beginPath();
    ctx.arc(-22, 10, 67, -Math.PI * 0.42, Math.PI * 0.18);
    ctx.stroke();

    // Crisp hand-drawn sketch impact hatch ticks right off the horn tip
    ctx.strokeStyle = '#14100C';
    ctx.lineWidth = 3;
    const ticks = [-0.55, -0.15, 0.25];
    for (let k = 0; k < ticks.length; k++) {
      const a = ticks[k];
      const r0 = 56 + k * 4;
      const r1 = 78 + k * 6;
      ctx.beginPath();
      ctx.moveTo(-14 + Math.cos(a) * r0, 8 + Math.sin(a) * r0);
      ctx.lineTo(-14 + Math.cos(a) * r1, 8 + Math.sin(a) * r1);
      ctx.stroke();
    }
    ctx.restore();
  }

  // 7. Pooled sketch-style shockwaves (broken hoof landing arcs, horn-slam sketch bursts, KO rings)
  for (let i = 0; i < effects.shockwaves.length; i++) {
    const s = effects.shockwaves[i];
    if (!s.active) continue;
    const progress = 1 - s.life / s.maxLife;
    const alpha = Math.max(0, 1 - progress);
    ctx.save();
    ctx.translate(s.x, s.y);
    ctx.lineCap = 'round';

    if (s.kind === 'land') {
      // Hand-drawn broken charcoal-ink ellipse beneath hooves
      ctx.scale(1, 0.3);
      ctx.globalAlpha = alpha * 0.72;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = s.lineWidth * (1.1 - progress * 0.5);
      const r = Math.max(4, s.radius);
      // 3 uneven hand-sketched arc segments instead of a mechanical circle
      ctx.beginPath();
      ctx.arc(0, 0, r, 0.15, Math.PI * 0.78);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(2, -1, r * 0.94, Math.PI * 0.95, Math.PI * 1.55);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(-2, 1, r * 1.04, Math.PI * 1.72, Math.PI * 2.02);
      ctx.stroke();

      ctx.globalAlpha = alpha * 0.45;
      ctx.strokeStyle = s.secondaryColor;
      ctx.lineWidth = Math.max(1.5, s.lineWidth * 0.6);
      ctx.beginPath();
      ctx.arc(0, 2, r * 0.7, 0.4, Math.PI * 1.35);
      ctx.stroke();
    } else if (s.kind === 'strike') {
      // Hand-drawn rough double ink crescent + angular sketch starburst rays on Goat_Attack_10
      const startA = s.dir === 1 ? -Math.PI * 0.56 : Math.PI * 0.44;
      const endA = s.dir === 1 ? Math.PI * 0.56 : Math.PI * 1.56;
      const r = Math.max(6, s.radius);

      // Outer parchment highlight stroke
      ctx.globalAlpha = alpha * 0.85;
      ctx.strokeStyle = s.secondaryColor;
      ctx.lineWidth = s.lineWidth * (1.15 - progress * 0.6);
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.94, startA + 0.08, endA - 0.08);
      ctx.stroke();

      // Primary rough charcoal ink arc (double-pass offset for sketch feel)
      ctx.globalAlpha = alpha * 0.95;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = Math.max(2.2, s.lineWidth * 0.68);
      ctx.beginPath();
      ctx.arc(0, 0, r, startA, endA);
      ctx.stroke();
      ctx.lineWidth = Math.max(1.5, s.lineWidth * 0.38);
      ctx.beginPath();
      ctx.arc(s.dir * 4, -3, r * 0.82, startA + 0.22, endA - 0.14);
      ctx.stroke();

      // Jagged hand-sketched impact rays
      const rayCount = 7;
      for (let k = 0; k < rayCount; k++) {
        const frac = k / (rayCount - 1) - 0.5;
        const angle = (s.dir === 1 ? 0 : Math.PI) + frac * 1.85;
        const innerR = r * (0.34 + (k % 2) * 0.1);
        const outerR = r * (1.02 + (k % 3) * 0.14);
        ctx.strokeStyle = k % 2 === 0 ? s.color : s.secondaryColor;
        ctx.lineWidth = k % 2 === 0 ? 3.2 : 2.2;
        ctx.beginPath();
        ctx.moveTo(Math.cos(angle) * innerR, Math.sin(angle) * innerR);
        ctx.lineTo(Math.cos(angle) * outerR, Math.sin(angle) * outerR);
        ctx.stroke();
      }
    } else {
      // Heavy sketch-style KO starburst
      const r = Math.max(8, s.radius);
      ctx.globalAlpha = alpha * 0.9;
      ctx.strokeStyle = s.secondaryColor;
      ctx.lineWidth = s.lineWidth * (1.1 - progress * 0.6);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0.12, Math.PI * 1.15);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(3, -2, r * 0.96, Math.PI * 1.25, Math.PI * 2.04);
      ctx.stroke();

      ctx.globalAlpha = alpha;
      ctx.strokeStyle = s.color;
      ctx.lineWidth = Math.max(2, s.lineWidth * 0.52);
      ctx.beginPath();
      ctx.arc(-2, 2, r * 0.68, 0.3, Math.PI * 1.85);
      ctx.stroke();

      const spikes = 9;
      for (let k = 0; k < spikes; k++) {
        const angle = (k / spikes) * Math.PI * 2 + progress * 0.25;
        const outerR = r * (1.05 + (k % 2) * 0.2);
        ctx.beginPath();
        ctx.moveTo(Math.cos(angle) * r * 0.45, Math.sin(angle) * r * 0.45);
        ctx.lineTo(Math.cos(angle) * outerR, Math.sin(angle) * outerR);
        ctx.stroke();
      }
    }

    ctx.restore();
  }

  // 8. Pooled particles (hand-sketched dust wisps, ink dirt specks, calligraphic sparks, leaves)
  for (let i = 0; i < effects.particles.length; i++) {
    const p = effects.particles[i];
    if (!p.active) continue;
    const lifeRatio = Math.max(0, p.life / p.maxLife);
    const t = 1 - lifeRatio;
    const curSize = p.size + (p.endSize - p.size) * t;
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rotation);

    if (p.shape === 'dust') {
      // Hand-drawn curling sketch dust wisp (soft parchment wash + rough charcoal ink arcs)
      ctx.globalAlpha = lifeRatio * 0.34;
      ctx.fillStyle = '#F6E8D4';
      ctx.beginPath();
      ctx.arc(0, 0, curSize, 0, Math.PI * 2);
      ctx.fill();

      ctx.globalAlpha = lifeRatio * 0.78;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = Math.max(1.4, curSize * 0.22);
      ctx.lineCap = 'round';
      ctx.beginPath();
      ctx.arc(0, 0, curSize * 0.92, -Math.PI * 0.15, Math.PI * 1.12);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(curSize * 0.28, -curSize * 0.18, curSize * 0.56, Math.PI * 0.85, Math.PI * 1.85);
      ctx.stroke();
    } else if (p.shape === 'dirt') {
      // Crisp tiny hand-sketched dirt speck / clay fleck with subtle motion tick
      ctx.globalAlpha = Math.min(1, lifeRatio * 1.35);
      ctx.fillStyle = p.color;
      const s = curSize;
      ctx.beginPath();
      ctx.moveTo(-s * 0.95, -s * 0.3);
      ctx.lineTo(s * 0.15, -s * 0.95);
      ctx.lineTo(s * 0.95, -s * 0.1);
      ctx.lineTo(s * 0.45, s * 0.85);
      ctx.lineTo(-s * 0.7, s * 0.6);
      ctx.closePath();
      ctx.fill();

      ctx.strokeStyle = '#140F0B';
      ctx.lineWidth = 1.2;
      ctx.stroke();
    } else if (p.shape === 'spark') {
      // Calligraphic hand-drawn ink speed-line / impact stroke
      ctx.globalAlpha = lifeRatio * 0.94;
      ctx.strokeStyle = p.color;
      ctx.lineWidth = Math.max(1.8, curSize * 0.32);
      ctx.lineCap = 'round';
      const halfLen = curSize * 1.5;
      ctx.beginPath();
      ctx.moveTo(-halfLen, 0);
      ctx.quadraticCurveTo(0, -curSize * 0.22, halfLen, 0);
      ctx.stroke();
    } else if (p.shape === 'diamond') {
      ctx.globalAlpha = lifeRatio;
      ctx.fillStyle = p.color;
      const s = curSize;
      ctx.beginPath();
      ctx.moveTo(0, -s);
      ctx.lineTo(s * 0.7, 0);
      ctx.lineTo(0, s);
      ctx.lineTo(-s * 0.7, 0);
      ctx.closePath();
      ctx.fill();
    } else if (p.shape === 'leaf') {
      ctx.globalAlpha = lifeRatio;
      ctx.fillStyle = p.color;
      const s = curSize;
      ctx.beginPath();
      ctx.ellipse(0, 0, s * 1.4, s * 0.65, 0, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.globalAlpha = lifeRatio;
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(0, 0, curSize, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  // 8. Floating score/action popups
  ctx.save();
  ctx.font = '700 44px "JetBrains Mono", monospace';
  ctx.textAlign = 'center';
  for (let i = 0; i < effects.popups.length; i++) {
    const t = effects.popups[i];
    if (!t.active) continue;
    const alpha = Math.min(1, (t.life / t.maxLife) * 1.4);
    ctx.globalAlpha = alpha;
    ctx.lineWidth = 10;
    ctx.strokeStyle = '#0B0D14';
    ctx.strokeText(t.text, t.x, t.y);
    ctx.fillStyle = t.color;
    ctx.fillText(t.text, t.x, t.y);
  }
  ctx.restore();

  ctx.restore();

  // Subtle critical-health peripheral crimson vignette when at 1 heart
  if (state.phase === 'playing' && state.hearts === 1) {
    const pulse = 0.16 + Math.sin(nowSec * 5.2) * 0.08;
    const vig = ctx.createRadialGradient(
      cssW * 0.5,
      cssH * 0.5,
      Math.min(cssW, cssH) * 0.35,
      cssW * 0.5,
      cssH * 0.5,
      Math.max(cssW, cssH) * 0.72
    );
    vig.addColorStop(0, 'rgba(200, 58, 43, 0)');
    vig.addColorStop(1, `rgba(180, 32, 24, ${pulse.toFixed(3)})`);
    ctx.fillStyle = vig;
    ctx.fillRect(0, 0, cssW, cssH);
  }
}
