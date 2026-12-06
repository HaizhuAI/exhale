export interface RainDrop {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  mass: number;
  momentum: number;
  spreadX: number;
  spreadY: number;
  trailCarry: number;
  slipPhase: number;
  sliding: boolean;
  alive: boolean;
}

export interface MicroBead {
  x: number;
  y: number;
  r: number;
  growRate: number;
  alpha: number;
  alive: boolean;
}

export interface TrailDot {
  x: number;
  y: number;
  r: number;
  age: number;
  maxAge: number;
}

export interface SimStepOptions {
  aspect: number;
  reducedMotion: boolean;
  audioEnergy: number;
  pointerX: number;
  pointerY: number;
  pointerSpeed: number;
  pointerActive: boolean;
}

const GRID_COLS = 24;
const GRID_ROWS = 14;
const MAX_DROPS = 115;
const MAX_MICRO_BEADS = 420;
const MAX_TRAIL_DOTS = 780;

export class RainSimulation {
  readonly drops: RainDrop[] = [];
  readonly microBeads: MicroBead[] = [];
  readonly trails: TrailDot[] = [];

  private readonly isMobile: boolean;
  private grid: number[][] = Array.from({ length: GRID_COLS * GRID_ROWS }, () => []);
  private mistAccum = 0;
  private dropAccum = 0;
  private time = 0;
  private seed = 1337;

  constructor(isMobile = false) {
    this.isMobile = isMobile;
    this.seedInitialPane();
  }

  private rand(): number {
    this.seed = (this.seed * 1664525 + 1013904223) >>> 0;
    return this.seed / 4294967296;
  }

  private randRange(min: number, max: number): number {
    return min + (max - min) * this.rand();
  }

  private seedInitialPane(): void {
    const targetMicro = this.isMobile ? 210 : 340;
    for (let i = 0; i < targetMicro; i++) {
      this.microBeads.push({
        x: this.rand(),
        y: this.rand(),
        r: this.randRange(0.0018, 0.0046),
        growRate: this.randRange(0.00018, 0.0005),
        alpha: this.randRange(0.65, 0.98),
        alive: true,
      });
    }

    const targetDrops = this.isMobile ? 42 : 70;
    for (let i = 0; i < targetDrops; i++) {
      const r = this.randRange(0.0052, 0.0118);
      const sliding = r > 0.0094 && i % 3 === 0;
      const y = this.randRange(0.02, 0.92);
      const x = this.rand();
      this.drops.push({
        x,
        y,
        r,
        vx: 0,
        vy: sliding ? this.randRange(0.03, 0.075) : 0,
        mass: r * r * r,
        momentum: sliding ? 0.55 : this.randRange(0, 0.3),
        spreadX: 0.92,
        spreadY: sliding ? 1.38 : 1.04,
        trailCarry: 0,
        slipPhase: this.rand() * Math.PI * 2,
        sliding,
        alive: true,
      });

      if (sliding) {
        const steps = 8;
        for (let s = 1; s <= steps; s++) {
          const ty = y - s * 0.014;
          if (ty < 0) break;
          this.trails.push({
            x: x + Math.sin(s * 0.7) * 0.0012,
            y: ty,
            r: r * 0.84,
            age: s * 0.95,
            maxAge: 14,
          });
        }
      }
    }
  }

  private spawnDrop(yMax = 0.85): void {
    const limit = this.isMobile ? 65 : MAX_DROPS;
    if (this.drops.length >= limit) return;
    const r = this.randRange(0.0046, 0.0096);
    this.drops.push({
      x: this.rand(),
      y: this.randRange(0.01, yMax),
      r,
      vx: 0,
      vy: 0,
      mass: r * r * r,
      momentum: 0,
      spreadX: 0.96,
      spreadY: 1.03,
      trailCarry: 0,
      slipPhase: this.rand() * Math.PI * 2,
      sliding: false,
      alive: true,
    });
  }

  private spawnMicroBead(): void {
    const limit = this.isMobile ? 250 : MAX_MICRO_BEADS;
    if (this.microBeads.length >= limit) return;
    this.microBeads.push({
      x: this.rand(),
      y: this.rand(),
      r: this.randRange(0.0015, 0.0036),
      growRate: this.randRange(0.00022, 0.00058),
      alpha: 0.25,
      alive: true,
    });
  }

  private pushTrail(x: number, y: number, r: number, maxAge = 15): void {
    if (this.trails.length >= MAX_TRAIL_DOTS) {
      this.trails.shift();
    }
    this.trails.push({
      x,
      y,
      r,
      age: 0,
      maxAge,
    });
  }

  step(dt: number, opts: SimStepOptions): void {
    const clampedDt = Math.min(0.05, Math.max(0.001, dt));
    const aspect = Math.max(0.4, opts.aspect);
    this.time += clampedDt;

    if (opts.reducedMotion) {
      // Gentle minimal shimmer without downward streaking trails
      for (const m of this.microBeads) {
        m.alpha = Math.min(0.95, m.alpha + clampedDt * 0.4);
      }
      return;
    }

    const energyBoost = 1 + opts.audioEnergy * 0.45;
    const windDrift = (Math.sin(this.time * 0.23) * 0.004 + 0.0035) * energyBoost;

    // 1. Drizzle mist arrival & growth
    const microRate = (this.isMobile ? 16 : 26) * energyBoost;
    this.mistAccum += clampedDt * microRate;
    while (this.mistAccum >= 1) {
      this.mistAccum -= 1;
      this.spawnMicroBead();
    }

    const dropRate = (this.isMobile ? 2.4 : 4.2) * energyBoost;
    this.dropAccum += clampedDt * dropRate;
    while (this.dropAccum >= 1) {
      this.dropAccum -= 1;
      this.spawnDrop(0.75);
    }

    // 2. Grow micro-beads; promote heavy beads to active drops
    for (let i = 0; i < this.microBeads.length; i++) {
      const m = this.microBeads[i];
      if (!m.alive) continue;
      m.alpha = Math.min(0.98, m.alpha + clampedDt * 1.4);
      m.r += m.growRate * clampedDt * energyBoost;
      if (m.r >= 0.0054 && this.drops.length < (this.isMobile ? 75 : MAX_DROPS)) {
        m.alive = false;
        this.drops.push({
          x: m.x,
          y: m.y,
          r: m.r,
          vx: 0,
          vy: 0,
          mass: m.r * m.r * m.r,
          momentum: 0,
          spreadX: 0.96,
          spreadY: 1.04,
          trailCarry: 0,
          slipPhase: this.rand() * Math.PI * 2,
          sliding: false,
          alive: true,
        });
      }
    }

    // 3. Gentle interactive pointer mist-wipe & nudge
    if (opts.pointerActive && opts.pointerSpeed > 0.015) {
      const wipeR = 0.042;
      this.pushTrail(opts.pointerX, opts.pointerY, wipeR, 11);
      for (const d of this.drops) {
        const dx = (d.x - opts.pointerX) * aspect;
        const dy = d.y - opts.pointerY;
        const dist = Math.hypot(dx, dy);
        if (dist < wipeR * 1.2) {
          d.momentum = Math.min(1.1, d.momentum + clampedDt * 2.2);
          d.sliding = true;
          d.vy = Math.max(d.vy, 0.045);
        }
      }
      for (const m of this.microBeads) {
        const dx = (m.x - opts.pointerX) * aspect;
        const dy = m.y - opts.pointerY;
        if (dx * dx + dy * dy < wipeR * wipeR * 0.72) {
          m.alive = false;
        }
      }
    }

    // 4. Gravity, surface tension slip-stick, and surface curve meander
    const surfaceThreshold = 0.0086 - opts.audioEnergy * 0.0012;
    for (let i = 0; i < this.drops.length; i++) {
      const d = this.drops[i];
      if (!d.alive) continue;

      d.r += 0.00022 * clampedDt * energyBoost;
      d.mass = d.r * d.r * d.r;

      if (!d.sliding) {
        if (d.r > surfaceThreshold) {
          const chance = (d.r - surfaceThreshold) * 55 * clampedDt;
          if (this.rand() < chance) {
            d.sliding = true;
            d.momentum = 0.45;
          }
        }
      }

      if (d.sliding) {
        // Organic slip-stick hesitation caused by tiny invisible surface imperfections
        const stickWave = Math.sin(d.y * 42 + d.slipPhase + d.x * 31);
        const speedFactor = 0.42 + 0.58 * (0.5 + 0.5 * stickWave);
        const targetVy = (0.045 + (d.r - 0.007) * 14.5) * speedFactor * energyBoost;

        d.vy += (targetVy - d.vy) * Math.min(1, clampedDt * 5.2);
        d.momentum += clampedDt * (0.5 + d.vy * 4);

        // Micro-meander around invisible surface dirt/tension gradient
        const meander = Math.sin(d.y * 28 + d.slipPhase) * 0.009 + windDrift;
        d.vx += (meander / aspect - d.vx) * Math.min(1, clampedDt * 4.5);

        const prevY = d.y;
        d.x += d.vx * clampedDt;
        d.y += d.vy * clampedDt;

        // Visual teardrop elongation under velocity
        const targetStretch = 1.08 + Math.min(0.65, d.vy * 3.8);
        d.spreadY += (targetStretch - d.spreadY) * Math.min(1, clampedDt * 8);
        d.spreadX = 1.0 / Math.sqrt(d.spreadY * 0.94);

        // Lose tiny film mass along the wet trail behind the drop
        const distMoved = Math.max(0, d.y - prevY);
        d.trailCarry += distMoved;
        d.r = Math.max(0.0042, d.r - distMoved * 0.0095);

        if (d.trailCarry >= d.r * 0.72) {
          d.trailCarry = 0;
          this.pushTrail(d.x, d.y - d.r * 0.45, d.r * 0.9, 15.5);

          // Leave tiny daughter micro-droplet along the wet path
          if (this.rand() < 0.52 && this.microBeads.length < MAX_MICRO_BEADS) {
            this.microBeads.push({
              x: d.x + this.randRange(-0.0018, 0.0018),
              y: d.y - d.r * 0.9,
              r: this.randRange(0.0016, 0.003),
              growRate: 0.00018,
              alpha: 0.85,
              alive: true,
            });
          }
        }

        // Occasional stall if drop loses enough mass down low
        if (d.r < 0.0068 && stickWave < -0.82 && this.rand() < 0.14) {
          d.sliding = false;
          d.vy *= 0.25;
        }
      } else {
        // Gentle vibration shimmer on stationary beads
        d.spreadY += (1.04 - d.spreadY) * Math.min(1, clampedDt * 5);
        d.spreadX += (0.96 - d.spreadX) * Math.min(1, clampedDt * 5);
      }

      if (d.y > 1.06 || d.x < -0.04 || d.x > 1.04) {
        d.alive = false;
      }
    }

    // 5. Spatial hash coalescence (drops absorbing micro-beads & colliding drops merging)
    for (let g = 0; g < this.grid.length; g++) {
      this.grid[g].length = 0;
    }

    for (let i = 0; i < this.drops.length; i++) {
      const d = this.drops[i];
      if (!d.alive) continue;
      const gx = Math.max(0, Math.min(GRID_COLS - 1, Math.floor(d.x * GRID_COLS)));
      const gy = Math.max(0, Math.min(GRID_ROWS - 1, Math.floor(d.y * GRID_ROWS)));
      this.grid[gy * GRID_COLS + gx].push(i);
    }

    // Drop <-> drop merging
    for (let i = 0; i < this.drops.length; i++) {
      const a = this.drops[i];
      if (!a.alive) continue;
      const gx = Math.max(0, Math.min(GRID_COLS - 1, Math.floor(a.x * GRID_COLS)));
      const gy = Math.max(0, Math.min(GRID_ROWS - 1, Math.floor(a.y * GRID_ROWS)));

      for (let oy = -1; oy <= 1; oy++) {
        const ny = gy + oy;
        if (ny < 0 || ny >= GRID_ROWS) continue;
        for (let ox = -1; ox <= 1; ox++) {
          const nx = gx + ox;
          if (nx < 0 || nx >= GRID_COLS) continue;
          const bucket = this.grid[ny * GRID_COLS + nx];
          for (let b = 0; b < bucket.length; b++) {
            const j = bucket[b];
            if (j <= i) continue;
            const other = this.drops[j];
            if (!other.alive) continue;

            const dx = (a.x - other.x) * aspect;
            const dy = a.y - other.y;
            const reach = (a.r + other.r) * 0.92;
            if (dx * dx + dy * dy <= reach * reach) {
              const keepA = a.r >= other.r;
              const big = keepA ? a : other;
              const small = keepA ? other : a;
              const combinedR = Math.min(0.022, Math.cbrt(big.mass + small.mass));
              big.x = (big.x * big.mass + small.x * small.mass) / (big.mass + small.mass);
              big.y = (big.y * big.mass + small.y * small.mass) / (big.mass + small.mass);
              big.r = combinedR;
              big.mass = combinedR * combinedR * combinedR;
              big.vy = Math.min(0.32, Math.max(big.vy, small.vy) + 0.025);
              big.sliding = true;
              big.momentum = Math.min(1.2, big.momentum + 0.35);
              small.alive = false;
              if (!keepA) break;
            }
          }
          if (!a.alive) break;
        }
        if (!a.alive) break;
      }
    }

    // Sliding drop absorbing smaller micro-beads in its path
    for (let k = 0; k < this.microBeads.length; k++) {
      const m = this.microBeads[k];
      if (!m.alive) continue;
      const gx = Math.max(0, Math.min(GRID_COLS - 1, Math.floor(m.x * GRID_COLS)));
      const gy = Math.max(0, Math.min(GRID_ROWS - 1, Math.floor(m.y * GRID_ROWS)));
      const bucket = this.grid[gy * GRID_COLS + gx];

      for (let b = 0; b < bucket.length; b++) {
        const d = this.drops[bucket[b]];
        if (!d.alive) continue;
        const dx = (d.x - m.x) * aspect;
        const dy = d.y - m.y;
        const reach = (d.r + m.r) * 0.95;
        if (dx * dx + dy * dy <= reach * reach) {
          d.r = Math.min(0.021, Math.cbrt(d.mass + m.r * m.r * m.r));
          d.mass = d.r * d.r * d.r;
          d.vy = Math.min(0.32, d.vy + (d.sliding ? 0.008 : 0.015));
          m.alive = false;
          break;
        }
      }
    }

    // 6. Compact dead droplets cleanly
    this.compactDrops();
    this.compactMicroBeads();

    // 7. Age and fade trail wetness
    for (let i = this.trails.length - 1; i >= 0; i--) {
      this.trails[i].age += clampedDt;
      if (this.trails[i].age >= this.trails[i].maxAge) {
        this.trails.splice(i, 1);
      }
    }
  }

  private compactDrops(): void {
    let write = 0;
    for (let i = 0; i < this.drops.length; i++) {
      if (this.drops[i].alive) {
        if (write !== i) this.drops[write] = this.drops[i];
        write++;
      }
    }
    this.drops.length = write;
  }

  private compactMicroBeads(): void {
    let write = 0;
    for (let i = 0; i < this.microBeads.length; i++) {
      if (this.microBeads[i].alive) {
        if (write !== i) this.microBeads[write] = this.microBeads[i];
        write++;
      }
    }
    this.microBeads.length = write;
  }
}
