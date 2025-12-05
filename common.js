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
    obstacle: new Image(),
    roadrunnerLeft: new Image(),
    roadrunnerBack: new Image(),
    roadrunnerRight: new Image()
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
assets.roadrunnerLeft.src = './assets/roadrunner_left.png';
assets.roadrunnerBack.src = './assets/roadrunner_back.png';
assets.roadrunnerRight.src = './assets/roadrunner_right.png';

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
window.addEventListener('touchmove', e => {
    e.preventDefault();
    if (e.touches.length > 0) {
        mouseX = e.touches[0].clientX;
    }
}, { passive: false });
window.addEventListener('touchstart', e => {
    if (e.touches.length > 0) {
        mouseX = e.touches[0].clientX;
    }
}, { passive: false });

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

class Player {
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
        let sprite = assets.roadrunnerBack; // Default center/back

        if (this.x < canvas.width / 3) {
            sprite = assets.roadrunnerLeft;
        } else if (this.x > canvas.width * 2 / 3) {
            sprite = assets.roadrunnerRight;
        }

        if (sprite && sprite.complete && sprite.naturalWidth !== 0) {
            // Draw Asset
            const size = 240;
            ctx.drawImage(sprite, this.x - size / 2, canvas.height - size, size, size);
        } else {
            // Fallback: Procedural Roadrunner Placeholder

            // Legs
            ctx.strokeStyle = '#f1c40f'; // Yellow legs
            ctx.lineWidth = 4;
            ctx.beginPath();
            ctx.moveTo(this.x - 10, canvas.height - 40);
            ctx.lineTo(this.x - 10, canvas.height);
            ctx.moveTo(this.x + 10, canvas.height - 40);
            ctx.lineTo(this.x + 10, canvas.height);
            ctx.stroke();

            // Body
            ctx.fillStyle = '#3498db'; // Blue body
            ctx.beginPath();
            ctx.ellipse(this.x, canvas.height - 60, 40, 25, 0, 0, Math.PI * 2);
            ctx.fill();

            // Neck
            ctx.fillStyle = '#3498db';
            ctx.fillRect(this.x + 20, canvas.height - 100, 15, 50);

            // Head
            ctx.beginPath();
            ctx.arc(this.x + 30, canvas.height - 110, 20, 0, Math.PI * 2);
            ctx.fill();

            // Crest
            ctx.fillStyle = '#9b59b6'; // Purple crest
            ctx.beginPath();
            ctx.moveTo(this.x + 20, canvas.height - 120);
            ctx.lineTo(this.x + 10, canvas.height - 140);
            ctx.lineTo(this.x + 40, canvas.height - 125);
            ctx.fill();

            // Beak
            ctx.fillStyle = '#f1c40f'; // Yellow beak
            ctx.beginPath();
            ctx.moveTo(this.x + 45, canvas.height - 115);
            ctx.lineTo(this.x + 70, canvas.height - 110);
            ctx.lineTo(this.x + 45, canvas.height - 105);
            ctx.fill();

            // Eye
            ctx.fillStyle = 'white';
            ctx.beginPath();
            ctx.arc(this.x + 35, canvas.height - 115, 8, 0, Math.PI * 2);
            ctx.fill();
            ctx.fillStyle = 'black';
            ctx.beginPath();
            ctx.arc(this.x + 38, canvas.height - 115, 3, 0, Math.PI * 2);
            ctx.fill();
        }

        // Draw Snowball if ready (held in beak?)
        if (assets.snowball.complete) {
            const size = 40;
            // Adjust snowball position based on whether we're using the asset or procedural
            // For simplicity, let's aim for a generic "beak/hand" area
            ctx.drawImage(assets.snowball, this.x + 40, canvas.height - 110, size, size);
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
    constructor(x, y, scale = 1.0) {
        this.x = x;
        this.y = y;
        this.scale = scale;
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
        const size = 100 * this.scale;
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

class SoundManager {
    constructor() {
        this.ctx = null;
        this.masterGain = null;
        this.isMuted = false;
        this.bgmOscillators = [];
        this.isPlayingBGM = false;
    }

    init() {
        if (this.ctx) return;
        const AudioContext = window.AudioContext || window.webkitAudioContext;
        this.ctx = new AudioContext();
        this.masterGain = this.ctx.createGain();
        this.masterGain.gain.value = 0.3; // Default volume
        this.masterGain.connect(this.ctx.destination);
    }

    resume() {
        if (this.ctx && this.ctx.state === 'suspended') {
            this.ctx.resume();
        } else if (!this.ctx) {
            this.init();
        }
    }

    toggleMute() {
        this.isMuted = !this.isMuted;
        if (this.masterGain) {
            this.masterGain.gain.value = this.isMuted ? 0 : 0.3;
        }
        return this.isMuted;
    }

    playTone(freq, type, duration, startTime = 0) {
        if (!this.ctx || this.isMuted) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();

        osc.type = type;
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime + startTime);

        gain.gain.setValueAtTime(0.3, this.ctx.currentTime + startTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + startTime + duration);

        osc.connect(gain);
        gain.connect(this.masterGain);

        osc.start(this.ctx.currentTime + startTime);
        osc.stop(this.ctx.currentTime + startTime + duration);
    }

    playNoise(duration) {
        if (!this.ctx || this.isMuted) return;
        const bufferSize = this.ctx.sampleRate * duration;
        const buffer = this.ctx.createBuffer(1, bufferSize, this.ctx.sampleRate);
        const data = buffer.getChannelData(0);

        for (let i = 0; i < bufferSize; i++) {
            data[i] = Math.random() * 2 - 1;
        }

        const noise = this.ctx.createBufferSource();
        noise.buffer = buffer;

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.5, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.01, this.ctx.currentTime + duration);

        noise.connect(gain);
        gain.connect(this.masterGain);
        noise.start();
    }

    // SFX
    playThrow() {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(400, this.ctx.currentTime);
        osc.frequency.exponentialRampToValueAtTime(200, this.ctx.currentTime + 0.1);
        gain.gain.setValueAtTime(0.3, this.ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.01, this.ctx.currentTime + 0.1);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.1);
    }

    playHit() {
        this.playNoise(0.1);
    }

    playExplosion() {
        this.playNoise(0.4);
    }

    playJump() {
        if (!this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = 'square';
        osc.frequency.setValueAtTime(150, this.ctx.currentTime);
        osc.frequency.linearRampToValueAtTime(300, this.ctx.currentTime + 0.2);
        gain.gain.setValueAtTime(0.3, this.ctx.currentTime);
        gain.gain.linearRampToValueAtTime(0.01, this.ctx.currentTime + 0.2);
        osc.connect(gain);
        gain.connect(this.masterGain);
        osc.start();
        osc.stop(this.ctx.currentTime + 0.2);
    }

    playWin() {
        if (!this.ctx) return;
        const now = this.ctx.currentTime;
        this.playTone(523.25, 'square', 0.1, 0); // C5
        this.playTone(659.25, 'square', 0.1, 0.1); // E5
        this.playTone(783.99, 'square', 0.1, 0.2); // G5
        this.playTone(1046.50, 'square', 0.4, 0.3); // C6
    }

    playBGM() {
        if (this.isPlayingBGM || !this.ctx) return;
        this.isPlayingBGM = true;

        // Simple bassline loop
        const noteDuration = 0.2;
        const sequence = [110, 110, 130, 110, 146, 130, 110, 98]; // A2 scale-ish
        let noteIndex = 0;

        const playNextNote = () => {
            if (!this.isPlayingBGM) return;
            const freq = sequence[noteIndex];
            this.playTone(freq, 'triangle', noteDuration);
            noteIndex = (noteIndex + 1) % sequence.length;
            setTimeout(playNextNote, noteDuration * 1000);
        };
        playNextNote();
    }
}

const soundManager = new SoundManager();
