export interface Particle {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  endSize: number;
  life: number;
  maxLife: number;
  color: string;
  gravity: number;
  drag: number;
  shape: 'circle' | 'diamond' | 'leaf' | 'dust' | 'dirt' | 'spark';
  rotation: number;
  vRot: number;
}

export interface ShockwaveEffect {
  active: boolean;
  x: number;
  y: number;
  radius: number;
  maxRadius: number;
  life: number;
  maxLife: number;
  color: string;
  secondaryColor: string;
  lineWidth: number;
  dir: 1 | -1;
  kind: 'strike' | 'ko' | 'land';
}

export interface FloatingText {
  active: boolean;
  x: number;
  y: number;
  vy: number;
  text: string;
  color: string;
  life: number;
  maxLife: number;
}

const MAX_PARTICLES = 240;
const MAX_SHOCKWAVES = 20;
const MAX_POPUPS = 16;

export class EffectsPool {
  public readonly particles: Particle[];
  public readonly shockwaves: ShockwaveEffect[];
  public readonly popups: FloatingText[];
  private pCursor = 0;
  private sCursor = 0;
  private tCursor = 0;

  constructor() {
    this.particles = Array.from({ length: MAX_PARTICLES }, () => ({
      active: false,
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      size: 6,
      endSize: 6,
      life: 0,
      maxLife: 0.5,
      color: '#0B0D14',
      gravity: 900,
      drag: 1,
      shape: 'circle',
      rotation: 0,
      vRot: 0,
    }));

    this.shockwaves = Array.from({ length: MAX_SHOCKWAVES }, () => ({
      active: false,
      x: 0,
      y: 0,
      radius: 10,
      maxRadius: 90,
      life: 0,
      maxLife: 0.3,
      color: '#FFF5E8',
      secondaryColor: '#D99058',
      lineWidth: 6,
      dir: 1,
      kind: 'strike',
    }));

    this.popups = Array.from({ length: MAX_POPUPS }, () => ({
      active: false,
      x: 0,
      y: 0,
      vy: -140,
      text: '',
      color: '#F6E4CE',
      life: 0,
      maxLife: 0.9,
    }));
  }

  public clear(): void {
    for (const p of this.particles) p.active = false;
    for (const s of this.shockwaves) s.active = false;
    for (const t of this.popups) t.active = false;
  }

  private allocParticle(): Particle {
    const p = this.particles[this.pCursor];
    this.pCursor = (this.pCursor + 1) % MAX_PARTICLES;
    return p;
  }

  public spawnShockwave(opts: {
    x: number;
    y: number;
    startRadius: number;
    maxRadius: number;
    life: number;
    color: string;
    secondaryColor: string;
    lineWidth: number;
    dir?: 1 | -1;
    kind: 'strike' | 'ko' | 'land';
  }): void {
    const s = this.shockwaves[this.sCursor];
    this.sCursor = (this.sCursor + 1) % MAX_SHOCKWAVES;
    s.active = true;
    s.x = opts.x;
    s.y = opts.y;
    s.radius = opts.startRadius;
    s.maxRadius = opts.maxRadius;
    s.life = opts.life;
    s.maxLife = opts.life;
    s.color = opts.color;
    s.secondaryColor = opts.secondaryColor;
    s.lineWidth = opts.lineWidth;
    s.dir = opts.dir ?? 1;
    s.kind = opts.kind;
  }

  public spawnBurst(opts: {
    x: number;
    y: number;
    count: number;
    color: string;
    speedMin: number;
    speedMax: number;
    sizeMin: number;
    sizeMax: number;
    endSizeMult?: number;
    lifeMin: number;
    lifeMax: number;
    gravity?: number;
    drag?: number;
    angleMin?: number;
    angleMax?: number;
    spreadX?: number;
    spreadY?: number;
    shape?: Particle['shape'];
  }): void {
    const aMin = opts.angleMin ?? 0;
    const aMax = opts.angleMax ?? Math.PI * 2;
    const grav = opts.gravity ?? 900;
    const drag = opts.drag ?? 1;
    const shape = opts.shape ?? 'circle';
    const spreadX = opts.spreadX ?? 18;
    const spreadY = opts.spreadY ?? 12;
    const endMult = opts.endSizeMult ?? 1;

    for (let i = 0; i < opts.count; i++) {
      const p = this.allocParticle();
      const angle = aMin + Math.random() * (aMax - aMin);
      const speed = opts.speedMin + Math.random() * (opts.speedMax - opts.speedMin);
      const size = opts.sizeMin + Math.random() * (opts.sizeMax - opts.sizeMin);
      p.active = true;
      p.x = opts.x + (Math.random() - 0.5) * spreadX;
      p.y = opts.y + (Math.random() - 0.5) * spreadY;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed;
      p.size = size;
      p.endSize = size * endMult;
      p.maxLife = opts.lifeMin + Math.random() * (opts.lifeMax - opts.lifeMin);
      p.life = p.maxLife;
      p.color = opts.color;
      p.gravity = grav;
      p.drag = drag;
      p.shape = shape;
      p.rotation = Math.random() * Math.PI * 2;
      p.vRot = (Math.random() - 0.5) * 10;
    }
  }

  /** Subtle, hoof-fitted hand-sketched dust curls + tiny dirt flecks on jump takeoff */
  public spawnJumpDust(x: number, y: number, dir: 1 | -1): void {
    const dustPalette = ['#2B2118', '#523B28', '#7A5B3E'];
    for (let i = 0; i < 6; i++) {
      const p = this.allocParticle();
      const side = i < 4 ? -dir : dir;
      const spread = (Math.random() - 0.5) * 26;
      const size = 5.5 + Math.random() * 5;
      p.active = true;
      p.x = x + spread - dir * 8;
      p.y = y - 4 - Math.random() * 6;
      p.vx = side * (65 + Math.random() * 125);
      p.vy = -(30 + Math.random() * 75);
      p.size = size;
      p.endSize = size * 1.85;
      p.maxLife = 0.3 + Math.random() * 0.18;
      p.life = p.maxLife;
      p.color = dustPalette[i % dustPalette.length];
      p.gravity = -25;
      p.drag = 0.08;
      p.shape = 'dust';
      p.rotation = Math.random() * Math.PI * 2;
      p.vRot = side * (1.8 + Math.random() * 2.2);
    }

    // Small sketched dirt specks kicked behind hooves
    const dirtPalette = ['#16110D', '#352518', '#593D26'];
    for (let i = 0; i < 6; i++) {
      const p = this.allocParticle();
      const backAngle =
        dir === 1
          ? Math.PI * (1.08 + Math.random() * 0.42)
          : Math.PI * (1.5 + Math.random() * 0.42);
      const speed = 135 + Math.random() * 195;
      const size = 2.6 + Math.random() * 2.6;
      p.active = true;
      p.x = x - dir * (4 + Math.random() * 18);
      p.y = y - 3;
      p.vx = Math.cos(backAngle) * speed;
      p.vy = Math.sin(backAngle) * speed;
      p.size = size;
      p.endSize = size * 0.7;
      p.maxLife = 0.28 + Math.random() * 0.18;
      p.life = p.maxLife;
      p.color = dirtPalette[i % dirtPalette.length];
      p.gravity = 1150;
      p.drag = 0.6;
      p.shape = 'dirt';
      p.rotation = Math.random() * Math.PI * 2;
      p.vRot = (Math.random() - 0.5) * 14;
    }
  }

  /** Hoof-fitted sketch dust & dirt on landing — noticeably lighter on short hops and fuller on long jumps */
  public spawnLandDust(x: number, y: number, jumpIntensity: number): void {
    const s = Math.max(0.35, Math.min(1.35, jumpIntensity));

    // Hand-drawn broken sketch ground arc beneath the hooves
    this.spawnShockwave({
      x,
      y: y - 3,
      startRadius: 10,
      maxRadius: 28 + 34 * s,
      life: 0.24 + 0.1 * s,
      color: '#1E1610',
      secondaryColor: '#6E5238',
      lineWidth: 2.6 + s * 1.4,
      kind: 'land',
    });

    // Sketch-style curling dust wisps (3-4 for short hop, 9-11 for long jump)
    const dustPalette = ['#261C14', '#4F3926', '#7A5B3E'];
    const cloudCount = Math.max(3, Math.round(3 + s * 7));
    for (let i = 0; i < cloudCount; i++) {
      const p = this.allocParticle();
      const side = i % 2 === 0 ? -1 : 1;
      const size = (4.8 + Math.random() * 4.5) * (0.72 + s * 0.36);
      p.active = true;
      p.x = x + side * (10 + Math.random() * (14 + 10 * s));
      p.y = y - 4 - Math.random() * 6;
      p.vx = side * (70 + Math.random() * 130) * (0.65 + s * 0.5);
      p.vy = -(22 + Math.random() * 65) * (0.65 + s * 0.45);
      p.size = size;
      p.endSize = size * 1.9;
      p.maxLife = 0.28 + Math.random() * 0.18 + s * 0.08;
      p.life = p.maxLife;
      p.color = dustPalette[i % dustPalette.length];
      p.gravity = -22;
      p.drag = 0.08;
      p.shape = 'dust';
      p.rotation = Math.random() * Math.PI * 2;
      p.vRot = side * (1.8 + Math.random() * 2.2);
    }

    // Crisp sketched dirt flecks (4 for short hop, 11-14 for long jump)
    const dirtPalette = ['#140F0B', '#302116', '#563B25'];
    const clodCount = Math.max(4, Math.round(3 + s * 9));
    for (let i = 0; i < clodCount; i++) {
      const p = this.allocParticle();
      const angle = Math.PI * (1.08 + Math.random() * 0.84);
      const speed = (110 + Math.random() * 195) * (0.68 + s * 0.48);
      const size = (2.4 + Math.random() * 2.5) * (0.8 + s * 0.28);
      p.active = true;
      p.x = x + (Math.random() - 0.5) * (24 + 16 * s);
      p.y = y - 3;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed;
      p.size = size;
      p.endSize = size * 0.65;
      p.maxLife = 0.26 + Math.random() * 0.18 + s * 0.06;
      p.life = p.maxLife;
      p.color = dirtPalette[i % dirtPalette.length];
      p.gravity = 1220;
      p.drag = 0.62;
      p.shape = 'dirt';
      p.rotation = Math.random() * Math.PI * 2;
      p.vRot = (Math.random() - 0.5) * 16;
    }
  }

  /** Hand-drawn ink sketch spring launch burst (non-color-coded, matches pottery art) */
  public spawnSpringBurst(x: number, y: number): void {
    this.spawnShockwave({
      x,
      y: y - 4,
      startRadius: 16,
      maxRadius: 82,
      life: 0.34,
      color: '#18120E',
      secondaryColor: '#7A5B3E',
      lineWidth: 4,
      kind: 'land',
    });

    const colors = ['#18120E', '#4F3926', '#FFF5E8'];
    for (let i = 0; i < 12; i++) {
      const p = this.allocParticle();
      const angle = Math.PI * (1.18 + Math.random() * 0.64);
      const speed = 200 + Math.random() * 340;
      const size = 5 + Math.random() * 5;
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 90;
      p.y = y - 6;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed;
      p.size = size;
      p.endSize = size * 0.4;
      p.maxLife = 0.26 + Math.random() * 0.22;
      p.life = p.maxLife;
      p.color = colors[i % colors.length];
      p.gravity = 620;
      p.drag = 0.25;
      p.shape = i % 3 === 0 ? 'dust' : 'spark';
      p.rotation = angle;
      p.vRot = 0;
    }
  }

  /** Hand-drawn charcoal-ink sketch horn impact triggered right on Goat_Attack_10 */
  public spawnAttackImpact(x: number, y: number, dir: 1 | -1): void {
    this.spawnShockwave({
      x,
      y,
      startRadius: 14,
      maxRadius: 96,
      life: 0.25,
      color: '#14100C',
      secondaryColor: '#FFF5E6',
      lineWidth: 5.5,
      dir,
      kind: 'strike',
    });

    // Crisp calligraphic ink & parchment sketch speed-lines bursting from the horn tip
    const baseAngle = dir === 1 ? -0.15 : Math.PI + 0.15;
    const sparkColors = ['#14100C', '#FFF5E6', '#5A3A22'];
    for (let i = 0; i < 11; i++) {
      const p = this.allocParticle();
      const angle = baseAngle + (Math.random() - 0.5) * 1.45;
      const speed = 280 + Math.random() * 440;
      const size = 6.5 + Math.random() * 7;
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 14;
      p.y = y + (Math.random() - 0.5) * 18;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed;
      p.size = size;
      p.endSize = size * 0.25;
      p.maxLife = 0.16 + Math.random() * 0.14;
      p.life = p.maxLife;
      p.color = sparkColors[i % sparkColors.length];
      p.gravity = 90;
      p.drag = 0.14;
      p.shape = 'spark';
      p.rotation = angle;
      p.vRot = 0;
    }
  }

  /** Heavy sketch-style multi-ring KO impact burst when Attack connects with an evil spirit */
  public spawnEnemyImpact(x: number, y: number, dir: 1 | -1): void {
    this.spawnShockwave({
      x,
      y,
      startRadius: 18,
      maxRadius: 138,
      life: 0.3,
      color: '#14100C',
      secondaryColor: '#8B261E',
      lineWidth: 7,
      dir,
      kind: 'ko',
    });

    for (let i = 0; i < 14; i++) {
      const p = this.allocParticle();
      const angle = (i / 14) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
      const speed = 320 + Math.random() * 480;
      const size = 8 + Math.random() * 8;
      p.active = true;
      p.x = x;
      p.y = y;
      p.vx = Math.cos(angle) * speed;
      p.vy = Math.sin(angle) * speed;
      p.size = size;
      p.endSize = size * 0.25;
      p.maxLife = 0.2 + Math.random() * 0.18;
      p.life = p.maxLife;
      p.color = i % 2 === 0 ? '#14100C' : '#FFF5E6';
      p.gravity = 150;
      p.drag = 0.16;
      p.shape = 'spark';
      p.rotation = angle;
      p.vRot = 0;
    }

    // Ink shards scattering outward
    this.spawnBurst({
      x,
      y,
      count: 16,
      color: '#14100C',
      speedMin: 180,
      speedMax: 580,
      sizeMin: 4,
      sizeMax: 9,
      lifeMin: 0.32,
      lifeMax: 0.62,
      gravity: 1100,
      shape: 'dirt',
    });
  }

  public spawnPopup(x: number, y: number, text: string, color = '#F6E4CE'): void {
    const t = this.popups[this.tCursor];
    this.tCursor = (this.tCursor + 1) % MAX_POPUPS;
    t.active = true;
    t.x = x;
    t.y = y;
    t.vy = -130;
    t.text = text;
    t.color = color;
    t.maxLife = 0.95;
    t.life = t.maxLife;
  }

  public update(dt: number): void {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        continue;
      }
      p.vy += p.gravity * dt;
      if (p.drag < 1) {
        const damp = Math.pow(p.drag, dt);
        p.vx *= damp;
        if (p.shape === 'dust' || p.shape === 'spark') {
          p.vy *= damp;
        }
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rotation += p.vRot * dt;
    }

    for (let i = 0; i < MAX_SHOCKWAVES; i++) {
      const s = this.shockwaves[i];
      if (!s.active) continue;
      s.life -= dt;
      if (s.life <= 0) {
        s.active = false;
        continue;
      }
      const t = 1 - s.life / s.maxLife;
      const eased = 1 - Math.pow(1 - t, 3);
      s.radius = s.maxRadius * eased;
    }

    for (let i = 0; i < MAX_POPUPS; i++) {
      const t = this.popups[i];
      if (!t.active) continue;
      t.life -= dt;
      if (t.life <= 0) {
        t.active = false;
        continue;
      }
      t.y += t.vy * dt;
      t.vy *= Math.pow(0.25, dt);
    }
  }
}
