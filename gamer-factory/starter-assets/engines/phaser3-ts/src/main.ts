import Phaser from 'phaser';

const errors: string[] = [];
let activeMode: 'BOOT' | 'PLAYING' | 'PAUSED' = 'BOOT';
let playerRef: Phaser.GameObjects.Rectangle | null = null;
let score = 0;

class PlayScene extends Phaser.Scene {
  private cursors!: Phaser.Types.Input.Keyboard.CursorKeys;

  constructor() {
    super('PlayScene');
  }

  create(): void {
    activeMode = 'PLAYING';
    playerRef = this.add.rectangle(400, 300, 32, 32, 0x5fd4ff);
    this.cursors = this.input.keyboard!.createCursorKeys();
  }

  update(_time: number, rawDelta: number): void {
    if (activeMode !== 'PLAYING' || !playerRef) return;
    const dt = Math.min(0.05, rawDelta / 1000);
    const speed = 240;
    if (this.cursors.left.isDown) playerRef.x -= speed * dt;
    if (this.cursors.right.isDown) playerRef.x += speed * dt;
    if (this.cursors.up.isDown) playerRef.y -= speed * dt;
    if (this.cursors.down.isDown) playerRef.y += speed * dt;
  }
}

window.addEventListener('error', (e) => errors.push(e.message));

new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'app',
  width: 800,
  height: 600,
  backgroundColor: '#0b1020',
  pixelArt: true,
  scale: { mode: Phaser.Scale.RESIZE, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [PlayScene],
});

(window as unknown as { render_game_to_text: () => string }).render_game_to_text = () =>
  JSON.stringify({
    state: activeMode,
    player: playerRef ? { x: Math.round(playerRef.x), y: Math.round(playerRef.y) } : null,
    entities: { count: playerRef ? 1 : 0 },
    score: { current: score },
    errors,
  });
