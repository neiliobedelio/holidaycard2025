// Common Assets and Classes

const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');

// Assets
const assets = {
    background: new Image(),
    penguin: new Image(),
    penguin2: new Image(),
    snowglobe: new Image(),
    snowglobe2: new Image(),
    snowball: new Image(),
    explosion: new Image(),
    boss: new Image(),
    boss2: new Image(),
    boss3: new Image(),
    bossSnowball: new Image(),
    obstacle: new Image()
};

assets.background.src = './assets/pixel_carnival_path_bg.png';
assets.penguin.src = './assets/pixel_penguin_1763585608653.png';
assets.penguin2.src = './assets/pixel_penguin_frame2_1763587533865.png';
assets.snowglobe.src = './assets/pixel_snowglobe_1763585614221.png';
assets.snowglobe2.src = './assets/pixel_snowglobe_frame2_1763587539757.png';
assets.snowball.src = './assets/pixel_snowball_1763585620066.png';
assets.explosion.src = './assets/pixel_explosion_1763586839388.png';
assets.boss.src = './assets/pixel_luchador_frame1.png';
assets.boss2.src = './assets/pixel_luchador_frame2.png';
assets.boss3.src = './assets/pixel_luchador_frame3.png';
assets.bossSnowball.src = './assets/pixel_boss_snowball.png';
assets.obstacle.src = './assets/pixel_snow_fort.png';

// Constants
const SHELF_DEPTH_Y = 0.45;
const TARGET_SCALE = 0.15;
const ARM_Y_OFFSET = 100;

// Shared State
let mouseX = 0;
let lastTime = 0;
let gameActive = true;
let bossMode = false; // Default, overridden in boss.js

// Event Listeners for shared stuff
window.addEventListener('mousemove', e => mouseX = e.clientX);

class ChristmasLights {
    constructor() {
        this.lights = [];
        this.colors = ['#e74c3c', '#2ecc71', '#3498db', '#f1c40f'];
        this.generateLights();
    }

    generateLights() {
        const count = 20;
        const startX = 0;
        const endX = canvas.width;
        const startY = 50;
        const sag = 100;

        this.lights = [];
        for (let i = 0; i <= count; i++) {
            const t = i / count;
            const x = startX + (endX - startX) * t;
            const y = startY + Math.sin(t * Math.PI) * sag;

            this.lights.push({
                x: x,
                y: y,
                color: this.colors[Math.floor(Math.random() * this.colors.length)],
                timer: Math.random() * 2,
                on: true
            });
        }
    }

    update(dt) {
        this.lights.forEach(light => {
            light.timer += dt;
            if (light.timer > 0.5) {
                light.timer = 0;
                light.on = !light.on;
                if (Math.random() < 0.1) {
                    light.color = this.colors[Math.floor(Math.random() * this.colors.length)];
                }
            }
        });
    }

    draw() {
        ctx.beginPath();
        ctx.moveTo(this.lights[0].x, this.lights[0].y - 10);
        for (let i = 1; i < this.lights.length; i++) {
            ctx.lineTo(this.lights[i].x, this.lights[i].y - 10);
        }
        ctx.strokeStyle = '#555';
        ctx.lineWidth = 2;
        ctx.stroke();

        this.lights.forEach(light => {
            ctx.beginPath();
            ctx.arc(light.x, light.y, 6, 0, Math.PI * 2);
            if (light.on) {
                ctx.fillStyle = light.color;
                ctx.shadowBlur = 10;
                ctx.shadowColor = light.color;
            } else {
                ctx.fillStyle = '#444';
                ctx.shadowBlur = 0;
            }
            ctx.fill();
            ctx.shadowBlur = 0;
        });
    }
}

class Arm {
    constructor() {
        this.x = canvas.width / 2;
        this.y = canvas.height;
        this.width = 100;
        this.height = 150;
    }

    update() {
        this.x = Math.max(50, Math.min(canvas.width - 50, mouseX));
    }

    draw() {
        // Draw Arm/Sleeve
        ctx.fillStyle = '#3498db'; // Blue sleeve
        ctx.fillRect(this.x - 20, canvas.height - 150, 40, 150);

        // Draw Glove
        ctx.fillStyle = '#e74c3c'; // Red glove
        ctx.beginPath();
        ctx.arc(this.x, canvas.height - 150, 30, 0, Math.PI * 2);
        ctx.fill();

        // Draw Snowball if ready
        if (assets.snowball.complete) {
            const size = 60;
            ctx.drawImage(assets.snowball, this.x - size / 2, canvas.height - 180, size, size);
        }
    }
}

class Snowball {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.initialY = y;
        this.targetY = canvas.height * SHELF_DEPTH_Y;
        this.speed = 800;
        this.scale = 1.0;
        this.active = true;
        this.vy = -this.speed;
    }

    update(dt) {
        if (!this.active) return;
        this.y += this.vy * dt;

        const progress = (this.initialY - this.y) / (this.initialY - this.targetY);
        this.scale = 1.0 - (progress * 0.7);

        if (this.y < this.targetY) {
            this.active = false;
            if (typeof checkCollision === 'function') checkCollision(this);
        } else if (bossMode) {
            if (typeof checkCollision === 'function') checkCollision(this);
        }
    }

    draw() {
        if (!assets.snowball.complete) return;
        const size = 80 * this.scale;
        ctx.drawImage(assets.snowball, this.x - size / 2, this.y - size / 2, size, size);
    }
}

class Explosion {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.timer = 0;
        this.duration = 0.5;
        this.active = true;
    }

    update(dt) {
        this.timer += dt;
        if (this.timer > this.duration) {
            this.active = false;
        }
    }

    draw() {
        if (!assets.explosion.complete) return;
        const size = 100;
        ctx.globalAlpha = 1 - (this.timer / this.duration);
        ctx.drawImage(assets.explosion, this.x - size / 2, this.y - size / 2, size, size);
        ctx.globalAlpha = 1.0;
    }
}

class FloatingText {
    constructor(x, y, text) {
        this.x = x;
        this.y = y;
        this.text = text;
        this.timer = 0;
        this.duration = 1.0;
        this.active = true;
        this.vy = -50;
    }

    update(dt) {
        this.y += this.vy * dt;
        this.timer += dt;
        if (this.timer > this.duration) {
            this.active = false;
        }
    }

    draw() {
        ctx.save();
        ctx.globalAlpha = 1 - (this.timer / this.duration);
        ctx.fillStyle = '#f1c40f';
        ctx.strokeStyle = '#000';
        ctx.lineWidth = 2;
        ctx.font = '20px "Press Start 2P"';
        ctx.textAlign = 'center';
        ctx.strokeText(this.text, this.x, this.y);
        ctx.fillText(this.text, this.x, this.y);
        ctx.restore();
    }
}

function drawBackground() {
    if (assets.background.complete) {
        const bgRatio = assets.background.width / assets.background.height;
        const canvasRatio = canvas.width / canvas.height;

        let drawW, drawH, drawX, drawY;

        if (canvasRatio > bgRatio) {
            drawW = canvas.width;
            drawH = canvas.width / bgRatio;
            drawX = 0;
            drawY = (canvas.height - drawH) / 2;
        } else {
            drawH = canvas.height;
            drawW = canvas.height * bgRatio;
            drawX = (canvas.width - drawW) / 2;
            drawY = 0;
        }

        ctx.drawImage(assets.background, drawX, drawY, drawW, drawH);
    }
}
