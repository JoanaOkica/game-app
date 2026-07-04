/**
 * Turmac Roll — the Phaser side, isolated from React. A giant snowball
 * auto-scrolls downhill across three lanes; the player switches lanes to
 * grab snowflakes and dodge rocks/trees. Three hits end the run in a
 * wipeout. Like Meadow Dash, this only *records* what happened — timestamped
 * lane-switch-triggered "collect"/"hit" events — the server decides coins.
 *
 * Controls: tap the top/bottom half of the game, or ArrowUp/ArrowDown /
 * W/S — mobile-first, no drag required.
 *
 * When the player's species has a 3D model (see src/lib/pet3d), the pet is
 * rendered fully tucked into ball form and physically spins as it rolls,
 * layered over the 2D scene in place of the flat emoji. Species without a
 * 3D model yet keep the emoji ball unchanged.
 */
import * as Phaser from "phaser";
import type { MinigameEvent } from "@/lib/game/minigames/types";
import { hasPet3D, buildPet3D, type Pet3DModel } from "@/lib/pet3d/registry";
import { createPet3DOverlay, type Pet3DOverlay } from "@/lib/pet3d/overlay";

export interface TurmacRollCallbacks {
  onGameOver: (events: MinigameEvent[], collected: number) => void;
}

const WIDTH = 800;
const HEIGHT = 420;
const LANES = [110, 210, 310];
const BASE_SPEED = 240;
const SPEED_GAIN = 5;
const MIN_SPAWN_MS = 550;
const MAX_SPAWN_MS = 950;
const MAX_HITS = 3;
/** Approximate ball radius in scene pixels, for a physically plausible spin rate. */
const BALL_RADIUS_PX = 70;

interface Entity extends Phaser.GameObjects.Text {
  lane: number;
  kind: "obstacle" | "collectible";
  resolved?: boolean;
}

class TurmacRollScene extends Phaser.Scene {
  private ball!: Phaser.GameObjects.Text;
  private ballLane = 1;
  private entities: Entity[] = [];
  private events_: MinigameEvent[] = [];
  private startTime = 0;
  private collected = 0;
  private hits = 0;
  private alive = true;
  private nextSpawnAt = 0;
  private hudText!: Phaser.GameObjects.Text;
  private heartsText!: Phaser.GameObjects.Text;

  private pet3dOverlay: Pet3DOverlay | null = null;
  private pet3dModel: Pet3DModel | null = null;
  private rollAngle = 0;

  constructor(
    private petEmoji: string,
    private species: string,
    private parentEl: HTMLElement,
    private callbacks: TurmacRollCallbacks
  ) {
    super("turmac-roll");
  }

  create() {
    this.startTime = this.time.now;

    // snowy mountain backdrop, drawn procedurally
    const sky = this.add.graphics();
    sky.fillGradientStyle(0xdceff7, 0xdceff7, 0xfdf9f0, 0xfdf9f0, 1);
    sky.fillRect(0, 0, WIDTH, HEIGHT);
    for (let i = 0; i < 3; i++) {
      this.add
        .triangle(140 + i * 260, 40, -70, 90, 70, 90, 0, -70, 0xffffff, 0.55)
        .setOrigin(0.5, 0.5);
    }
    // three snow lanes
    for (const laneY of LANES) {
      this.add.rectangle(WIDTH / 2, laneY, WIDTH, 92, 0xffffff, 0.55);
    }

    this.ball = this.add
      .text(110, LANES[this.ballLane], this.petEmoji, { fontSize: "46px" })
      .setOrigin(0.5);

    this.hudText = this.add
      .text(WIDTH - 16, 14, "collected: 0", {
        fontSize: "20px",
        color: "#4a3728",
        fontStyle: "bold",
      })
      .setOrigin(1, 0);
    this.heartsText = this.add
      .text(16, 14, "❤️❤️❤️", { fontSize: "20px" })
      .setOrigin(0, 0);

    this.add
      .text(WIDTH / 2, HEIGHT - 20, "tap top/bottom or ↑↓ to switch lanes", {
        fontSize: "16px",
        color: "#6b543f",
      })
      .setOrigin(0.5, 1);

    this.input.on("pointerdown", (p: Phaser.Input.Pointer) => {
      this.switchLane(p.y < HEIGHT / 2 ? -1 : 1);
    });
    this.input.keyboard?.on("keydown-UP", () => this.switchLane(-1));
    this.input.keyboard?.on("keydown-DOWN", () => this.switchLane(1));
    this.input.keyboard?.on("keydown-W", () => this.switchLane(-1));
    this.input.keyboard?.on("keydown-S", () => this.switchLane(1));

    this.nextSpawnAt = this.time.now + 600;

    if (hasPet3D(this.species)) void this.setupPet3D();
  }

  private async setupPet3D() {
    const model = await buildPet3D(this.species);
    if (!this.scene.isActive() || !model) return;
    this.ball.setAlpha(0); // keep the emoji as the invisible lane-position driver
    const overlay = createPet3DOverlay(this.parentEl, WIDTH, HEIGHT, 80);
    overlay.add(model.group);
    model.setPose(1); // fully tucked — this game IS the ball
    this.pet3dOverlay = overlay;
    this.pet3dModel = model;
  }

  private now(): number {
    return Math.round(this.time.now - this.startTime);
  }

  private switchLane(delta: -1 | 1) {
    if (!this.alive) return;
    const next = Phaser.Math.Clamp(this.ballLane + delta, 0, LANES.length - 1);
    if (next === this.ballLane) return;
    this.ballLane = next;
    this.tweens.add({ targets: this.ball, y: LANES[next], duration: 140, ease: "Cubic.Out" });
  }

  private spawn() {
    const lane = Phaser.Math.Between(0, LANES.length - 1);
    const isCollectible = Phaser.Math.Between(0, 100) < 55;
    const emoji = isCollectible ? "❄️" : Phaser.Math.RND.pick(["🌲", "🪨"]);
    const obj = this.add
      .text(WIDTH + 30, LANES[lane], emoji, { fontSize: "36px" })
      .setOrigin(0.5) as Entity;
    obj.lane = lane;
    obj.kind = isCollectible ? "collectible" : "obstacle";
    this.entities.push(obj);
  }

  private wipeout() {
    if (!this.alive) return;
    this.alive = false;
    this.events_.push({ t: this.now(), type: "wipeout" });
    this.cameras.main.shake(220, 0.012);
    this.pet3dOverlay?.destroy();
    this.pet3dOverlay = null;
    this.callbacks.onGameOver(this.events_, this.collected);
  }

  update(time: number, delta: number) {
    if (!this.alive) return;
    const elapsed = (time - this.startTime) / 1000;
    const speed = BASE_SPEED + SPEED_GAIN * elapsed;

    if (time >= this.nextSpawnAt) {
      this.spawn();
      this.nextSpawnAt = time + Phaser.Math.Between(MIN_SPAWN_MS, MAX_SPAWN_MS);
    }

    for (const e of this.entities) {
      e.x -= (speed * delta) / 1000;
      if (!e.resolved && e.lane === this.ballLane && Math.abs(e.x - this.ball.x) < 30) {
        e.resolved = true;
        if (e.kind === "collectible") {
          this.collected++;
          this.events_.push({ t: this.now(), type: "collect" });
          this.hudText.setText(`collected: ${this.collected}`);
        } else {
          this.hits++;
          this.events_.push({ t: this.now(), type: "hit" });
          this.heartsText.setText("❤️".repeat(Math.max(0, MAX_HITS - this.hits)));
          this.cameras.main.flash(120, 255, 120, 120);
          if (this.hits >= MAX_HITS) {
            this.wipeout();
            return;
          }
        }
        e.setAlpha(0.2);
      }
      if (e.x < -40) e.destroy();
    }
    this.entities = this.entities.filter((e) => e.active);

    if (this.pet3dModel && this.pet3dOverlay) {
      // The world scrolls past a screen-stationary ball, so "rolling" is
      // spin-in-place — same convention as Meadow Dash's run-in-place dog.
      this.rollAngle -= (speed * delta) / 1000 / BALL_RADIUS_PX;
      this.pet3dModel.setRoll(this.rollAngle);
      this.pet3dOverlay.setSubjectPosition(this.pet3dModel.group, this.ball.x, this.ball.y);
      this.pet3dOverlay.render();
    }
  }
}

export function createTurmacRoll(
  parent: HTMLElement,
  petEmoji: string,
  callbacks: TurmacRollCallbacks,
  species = ""
): { destroy: () => void } {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: WIDTH,
    height: HEIGHT,
    transparent: false,
    scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
    scene: new TurmacRollScene(petEmoji, species, parent, callbacks),
  });
  return { destroy: () => game.destroy(true) };
}
