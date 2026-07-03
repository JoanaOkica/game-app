/**
 * Meadow Dash — the Phaser side of the minigame, isolated from React.
 * The game only *records* what happened (jump / cleared / hit events with
 * timestamps); it never computes coins. The server's validator does that.
 *
 * Controls: tap/click anywhere, or Space / ArrowUp — mobile-first.
 */
import * as Phaser from "phaser";
import type { MinigameEvent } from "@/lib/game/minigames/types";

export interface MeadowDashCallbacks {
  /** Fired once when the run ends, with the full ordered event log. */
  onGameOver: (events: MinigameEvent[], clearedCount: number) => void;
}

const WIDTH = 800;
const HEIGHT = 420;
const GROUND_Y = 360;
const BASE_SPEED = 260; // px/s
const SPEED_GAIN = 6; // px/s per second survived
/** Keep spawn spacing above the server validator's 900ms plausibility floor. */
const MIN_SPAWN_MS = 1_200;
const MAX_SPAWN_MS = 2_000;

class DashScene extends Phaser.Scene {
  private player!: Phaser.GameObjects.Text & { body: Phaser.Physics.Arcade.Body };
  private obstacles!: Phaser.Physics.Arcade.Group;
  private events_: MinigameEvent[] = [];
  private startTime = 0;
  private cleared = 0;
  private alive = true;
  private nextSpawnAt = 0;
  private scoreText!: Phaser.GameObjects.Text;

  constructor(
    private petEmoji: string,
    private callbacks: MeadowDashCallbacks
  ) {
    super("dash");
  }

  create() {
    this.startTime = this.time.now;

    // layered meadow backdrop, drawn procedurally (no asset loading)
    this.add.rectangle(WIDTH / 2, HEIGHT / 2, WIDTH, HEIGHT, 0xdceff7);
    this.add.ellipse(120, 70, 90, 90, 0xf5c542, 0.85);
    for (let i = 0; i < 4; i++) {
      this.add.ellipse(140 + i * 210, 60 + (i % 2) * 30, 130, 44, 0xffffff, 0.9);
    }
    this.add.rectangle(WIDTH / 2, GROUND_Y + 40, WIDTH, 100, 0xa8d98a);
    this.add.rectangle(WIDTH / 2, GROUND_Y - 4, WIDTH, 8, 0x8bc46e);

    this.player = this.add
      .text(120, GROUND_Y - 30, this.petEmoji, { fontSize: "48px" })
      .setOrigin(0.5, 1) as DashScene["player"];
    this.physics.add.existing(this.player);
    this.player.body.setGravityY(1600);
    this.player.body.setCollideWorldBounds(true);
    this.player.body.setSize(44, 44);

    const ground = this.add.rectangle(WIDTH / 2, GROUND_Y + 20, WIDTH, 40);
    this.physics.add.existing(ground, true);
    this.physics.add.collider(this.player, ground);

    this.obstacles = this.physics.add.group({ allowGravity: false, immovable: true });
    this.physics.add.overlap(this.player, this.obstacles, () => this.endRun());

    this.scoreText = this.add
      .text(WIDTH - 16, 14, "cleared: 0", {
        fontSize: "20px",
        color: "#4a3728",
        fontStyle: "bold",
      })
      .setOrigin(1, 0);

    this.add
      .text(WIDTH / 2, 40, "tap or press space to jump!", { fontSize: "18px", color: "#6b543f" })
      .setOrigin(0.5, 0);

    this.input.on("pointerdown", () => this.jump());
    this.input.keyboard?.on("keydown-SPACE", () => this.jump());
    this.input.keyboard?.on("keydown-UP", () => this.jump());

    this.nextSpawnAt = this.time.now + 1200;
  }

  private now(): number {
    return Math.round(this.time.now - this.startTime);
  }

  private jump() {
    if (!this.alive) return;
    if (this.player.body.blocked.down || this.player.body.touching.down) {
      this.player.body.setVelocityY(-680);
      this.events_.push({ t: this.now(), type: "jump" });
    }
  }

  private spawnObstacle() {
    const emoji = Phaser.Math.RND.pick(["🪨", "🌵", "🪵"]);
    const obstacle = this.add
      .text(WIDTH + 40, GROUND_Y, emoji, { fontSize: "40px" })
      .setOrigin(0.5, 1);
    this.obstacles.add(obstacle);
    const body = obstacle.body as Phaser.Physics.Arcade.Body;
    body.setSize(30, 36).setOffset(5, 6);
    (obstacle as Phaser.GameObjects.Text & { cleared?: boolean }).cleared = false;
  }

  private endRun() {
    if (!this.alive) return;
    this.alive = false;
    this.events_.push({ t: this.now(), type: "hit" });
    this.physics.pause();
    this.cameras.main.shake(200, 0.01);
    this.callbacks.onGameOver(this.events_, this.cleared);
  }

  update(time: number, delta: number) {
    if (!this.alive) return;

    const elapsed = (time - this.startTime) / 1000;
    const speed = BASE_SPEED + SPEED_GAIN * elapsed;

    if (time >= this.nextSpawnAt) {
      this.spawnObstacle();
      this.nextSpawnAt = time + Phaser.Math.Between(MIN_SPAWN_MS, MAX_SPAWN_MS);
    }

    for (const child of this.obstacles.getChildren() as (Phaser.GameObjects.Text & {
      cleared?: boolean;
    })[]) {
      child.x -= (speed * delta) / 1000;
      if (!child.cleared && child.x < this.player.x - 30) {
        child.cleared = true;
        this.cleared++;
        this.events_.push({ t: this.now(), type: "cleared" });
        this.scoreText.setText(`cleared: ${this.cleared}`);
      }
      if (child.x < -60) child.destroy();
    }
  }
}

export function createMeadowDash(
  parent: HTMLElement,
  petEmoji: string,
  callbacks: MeadowDashCallbacks
): { destroy: () => void } {
  const game = new Phaser.Game({
    type: Phaser.AUTO,
    parent,
    width: WIDTH,
    height: HEIGHT,
    transparent: false,
    physics: { default: "arcade" },
    scale: {
      mode: Phaser.Scale.FIT,
      autoCenter: Phaser.Scale.CENTER_BOTH,
    },
    scene: new DashScene(petEmoji, callbacks),
  });
  return { destroy: () => game.destroy(true) };
}
