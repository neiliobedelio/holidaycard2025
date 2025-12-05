const canvas = document.getElementById('gameCanvas');
const ctx = canvas.getContext('2d');
const scoreEl = document.getElementById('score');
const levelEl = document.getElementById('level');
const missEl = document.getElementById('misses');
const gameOverEl = document.getElementById('game-over');
const finalScoreEl = document.getElementById('final-score');
const restartBtn = document.getElementById('restart-btn');

// Game State
let score = 0;
let level = 1;
let misses = 0;
const MAX_MISSES = 6;
let gameActive = true;
let lastTime = 0;
let mouseX = 0;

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
    bossSnowball: new Image()
};

// Load Assets
// Note: In a real scenario we'd wait for onload, but we'll check in the loop
assets.background.src = './assets/intricate_shelf_background_1763587259560.png';
assets.penguin.src = './assets/pixel_penguin_1763585608653.png';
assets.penguin2.src = './assets/pixel_penguin_frame2_1763587533865.png';
assets.snowglobe.src = './assets/pixel_snowglobe_1763585614221.png';
assets.snowglobe2.src = './assets/pixel_snowglobe_frame2_1763587539757.png';
assets.snowball.src = './assets/pixel_snowball_1763585620066.png';
assets.explosion.src = './assets/pixel_explosion_1763586839388.png';
assets.boss.src = './assets/pixel_yeti.png';
assets.bossSnowball.src = './assets/pixel_boss_snowball.png';

// Constants
const SHELF_DEPTH_Y = 0.45; // Where the shelf "floor" is roughly on screen (0-1)
const TARGET_SCALE = 0.15; // Base scale for targets
const ARM_Y_OFFSET = 100; // Pixels from bottom

// Entities
class ChristmasLights {
    constructor() {
        this.lights = [];
        this.colors = ['#e74c3c', '#2ecc71', '#3498db', '#f1c40f'];
        this.generateLights();
    }

    generateLights() {
        // Catenary curve approximation
        const count = 20;
        const startX = 0;
        const endX = canvas.width;
        const startY = 50;
        const sag = 100;

        this.lights = []; // Clear existing lights on resize
        for (let i = 0; i <= count; i++) {
            const t = i / count;
            const x = startX + (endX - startX) * t;
            // Parabola for simplicity: y = 4*sag*(x - 0.5)^2 + startY (normalized x)
            // Actually, let's just do a simple curve
            const y = startY + Math.sin(t * Math.PI) * sag;

            this.lights.push({
                x: x,
                y: y,
                color: this.colors[Math.floor(Math.random() * this.colors.length)],
                timer: Math.random() * 2, // Random start for blinking
                on: true
            });
        }
    }

    update(dt) {
        this.lights.forEach(light => {
            light.timer += dt;
            if (light.timer > 0.5) { // Blink speed
                light.timer = 0;
                light.on = !light.on;
                // Occasionally change color?
                if (Math.random() < 0.1) {
                    light.color = this.colors[Math.floor(Math.random() * this.colors.length)];
                }
            }
        });
    }

    draw() {
        // Draw string
        ctx.beginPath();
        ctx.moveTo(this.lights[0].x, this.lights[0].y - 10); // Start slightly above
        for (let i = 1; i < this.lights.length; i++) {
            ctx.lineTo(this.lights[i].x, this.lights[i].y - 10);
        }
        ctx.strokeStyle = '#555';
        ctx.lineWidth = 2;
        ctx.stroke();

        // Draw lights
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
            ctx.shadowBlur = 0; // Reset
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
        // Follow mouse X, clamped to screen
        this.x = Math.max(50, Math.min(canvas.width - 50, mouseX));
    }

    draw() {
        // Draw a simple "arm" or just the snowball ready to throw
        // Let's draw a semi-transparent snowball at the bottom to indicate "ready"
        if (assets.snowball.complete) {
            const size = 80;
            ctx.globalAlpha = 0.8;
            ctx.drawImage(assets.snowball, this.x - size / 2, canvas.height - size - 20, size, size);
            ctx.globalAlpha = 1.0;
        }
    }
}

class Snowball {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.initialY = y;
        this.targetY = canvas.height * SHELF_DEPTH_Y; // Target depth (shelf level)
        this.speed = 800; // Pixels per second
        this.scale = 1.0;
        this.active = true;
        this.vy = -this.speed; // Moving up/away
    }

    update(dt) {
        this.y += this.vy * dt;

        // Calculate scale based on distance traveled (simulating depth)
        // Start at 1.0, shrink to 0.3 at target
        const progress = (this.initialY - this.y) / (this.initialY - this.targetY);
        this.scale = 1.0 - (progress * 0.7);

        if (this.y < this.targetY) {
            this.active = false; // Hit the "back"
            checkCollision(this);
        } else if (bossMode) {
            // Continuous collision check for boss
            checkCollision(this);
        }
    }

    draw() {
        if (!assets.snowball.complete) return;
        const size = 80 * this.scale;
        ctx.drawImage(assets.snowball, this.x - size / 2, this.y - size / 2, size, size);
    }
}

class Target {
    constructor(type, speedMultiplier = 1) {
        this.type = type; // 'penguin' or 'snowglobe'
        // Load frames
        if (type === 'penguin') {
            this.frames = [assets.penguin, assets.penguin2];
        } else {
            this.frames = [assets.snowglobe, assets.snowglobe2];
        }
        this.currentFrame = 0;
        this.frameTimer = 0;

        this.y = canvas.height * SHELF_DEPTH_Y - 20; // Sit on shelf
        this.width = 100; // Base width, will scale
        this.height = 100;

        // Random start position
        this.x = Math.random() * (canvas.width - 100) + 50;

        // Movement
        this.speed = (Math.random() * 100 + 50) * (Math.random() < 0.5 ? 1 : -1) * speedMultiplier;
        this.range = 200; // Movement range
        this.startX = this.x;

        this.active = true;
        this.hit = false;
    }

    update(dt) {
        if (this.hit) return;

        this.x += this.speed * dt;

        // Bounce off edges or range
        if (this.x < 50 || this.x > canvas.width - 50 || Math.abs(this.x - this.startX) > this.range) {
            this.speed *= -1;
        }

        // Animation
        this.frameTimer += dt;
        if (this.frameTimer > 0.2) { // Animation speed
            this.frameTimer = 0;
            this.currentFrame = (this.currentFrame + 1) % 2;
        }
    }

    draw() {
        const img = this.frames[this.currentFrame];
        if (!img || !img.complete || !this.active) return;

        // Draw slightly smaller to fit perspective
        const w = this.width;
        const h = this.height; // Assume square-ish assets

        ctx.save();
        if (this.hit) {
            ctx.globalAlpha = 0.5;
            ctx.translate(this.x, this.y);
            ctx.rotate(Math.PI / 4); // Tipped over
            ctx.drawImage(img, -w / 2, -h / 2, w, h);
        } else {
            ctx.drawImage(img, this.x - w / 2, this.y - h / 2, w, h);
        }
        ctx.restore();
    }
}

class Explosion {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.timer = 0;
        this.duration = 0.5; // seconds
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
        this.vy = -50; // Float up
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

class Boss {
    constructor() {
        this.baseWidth = 200;
        this.baseHeight = 200;
        this.width = this.baseWidth;
        this.height = this.baseHeight;
        this.x = canvas.width / 2;
        this.initialY = canvas.height * SHELF_DEPTH_Y - 50;
        this.y = this.initialY;
        this.maxY = canvas.height * 0.8; // Boss stops/ends game at 80% down screen

        this.maxHealth = 100;
        this.health = this.maxHealth;
        this.state = 'idle'; // idle, moving, attacking, stagger
        this.stateTimer = 0;
        this.moveTimer = 0;
        this.attackTimer = 0;
        this.speed = 100;
        this.targetX = this.x;
        this.active = true;
        this.shake = 0;
        this.scale = 1.0;

        // Jumping logic
        this.jumpHeight = 0;
        this.isJumping = false;
        this.jumpStartX = 0;
        this.jumpTargetX = 0;
        this.jumpTimer = 0;
        this.jumpDuration = 0;

        // Advancing logic
        // Time to reach player: 45 seconds to make it urgent
        this.advanceSpeed = (this.maxY - this.initialY) / 45;

        // Difficulty params
        this.baseAttackInterval = 2.5;
        this.minAttackInterval = 0.5;
    }

    update(dt) {
        if (!this.active) return;

        // 1. Advance towards player
        this.y += this.advanceSpeed * dt;

        // 2. Calculate Proximity (0.0 to 1.0)
        // 0.0 = at shelf, 1.0 = at player (Game Over)
        const proximity = Math.max(0, Math.min(1, (this.y - this.initialY) / (this.maxY - this.initialY)));

        // 3. Scale based on proximity
        // Scale from 1.0 to 3.0
        this.scale = 1.0 + (proximity * 2.0);
        this.width = this.baseWidth * this.scale;
        this.height = this.baseHeight * this.scale;

        // 4. Check Game Over
        if (proximity >= 1.0) {
            this.active = false;
            // Trigger Game Over
            gameActive = false;
            gameOverEl.classList.remove('hidden');
            gameOverEl.querySelector('h1').textContent = "GAME OVER";
            gameOverEl.querySelector('p').innerHTML = `The Beast caught you!<br>Final Score: ${score}`;
            return;
        }

        // State Machine
        this.stateTimer += dt;

        if (this.shake > 0) {
            this.shake -= dt * 10;
            if (this.shake < 0) this.shake = 0;
        }

        if (this.state === 'stagger') {
            if (this.stateTimer > 1.0) {
                this.state = 'idle';
                this.stateTimer = 0;
            }
            return; // Don't move or attack while staggered
        }

        // Movement (Jumping)
        this.moveTimer += dt;
        // Move more often as difficulty increases
        if (!this.isJumping && this.moveTimer > (2.0 - proximity)) {
            this.moveTimer = 0;
            // Keep within bounds considering size
            const margin = this.width / 2 + 20;
            this.jumpTargetX = Math.random() * (canvas.width - margin * 2) + margin;
            this.jumpStartX = this.x;
            this.isJumping = true;
            this.jumpTimer = 0;

            // Calculate duration based on distance (faster for longer jumps, but capped)
            const dist = Math.abs(this.jumpTargetX - this.jumpStartX);
            this.jumpDuration = 0.5 + (dist / 1000); // Base 0.5s + time for distance

            // Increase lateral speed (reduce duration) as difficulty increases
            this.jumpDuration /= (1 + proximity);
        }

        if (this.isJumping) {
            this.jumpTimer += dt;
            const t = Math.min(1, this.jumpTimer / this.jumpDuration);

            // Linear X movement
            this.x = this.jumpStartX + (this.jumpTargetX - this.jumpStartX) * t;

            // Parabolic Y jump (sin wave 0 to PI)
            // Jump height scales with size? Or fixed? Let's make it dramatic.
            const maxJumpHeight = 150 * this.scale;
            this.jumpHeight = Math.sin(t * Math.PI) * maxJumpHeight;

            if (t >= 1) {
                this.isJumping = false;
                this.jumpHeight = 0;
            }
        }

        // Attack
        this.attackTimer += dt;
        // Attack faster as difficulty increases
        const currentInterval = this.baseAttackInterval - (this.baseAttackInterval - this.minAttackInterval) * proximity;

        if (this.attackTimer > currentInterval) {
            this.attackTimer = 0;
            this.attack(proximity);
        }
    }

    attack(proximity) {
        // Throw snowball at player
        // Number of snowballs increases with proximity
        let count = 1;
        if (proximity > 0.3) count = 2;
        if (proximity > 0.6) count = 3;
        if (proximity > 0.8) count = 5;

        for (let i = 0; i < count; i++) {
            setTimeout(() => {
                if (!this.active) return;
                // Add spread
                const spread = 80 * this.scale;
                const offsetX = (i - (count - 1) / 2) * (spread / Math.max(1, count - 1));
                bossSnowballs.push(new BossSnowball(this.x + offsetX, this.y));
            }, i * 150);
        }
    }

    takeDamage(amount) {
        console.log("Boss taking damage:", amount, "Health:", this.health);
        this.health -= amount;
        this.shake = 10; // Visual shake
        this.state = 'stagger';
        this.stateTimer = 0;

        // Update HUD
        const pct = Math.max(0, (this.health / this.maxHealth) * 100);
        document.getElementById('boss-life-bar').style.width = `${pct}%`;

        if (this.health <= 0) {
            console.log("Boss died!");
            this.die();
        }
    }

    die() {
        this.active = false;
        effects.push(new Explosion(this.x, this.y));
        effects.push(new FloatingText(this.x, this.y, "DEFEATED!"));
        setTimeout(winGame, 2000);
    }

    draw() {
        if (!assets.boss.complete || !this.active) return;

        let drawX = this.x;
        let drawY = this.y - this.jumpHeight; // Apply jump offset

        if (this.shake > 0) {
            drawX += (Math.random() - 0.5) * 10;
        }

        ctx.drawImage(assets.boss, drawX - this.width / 2, drawY - this.height / 2, this.width, this.height);
    }
}

class BossSnowball {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.targetX = arm.x; // Aim at player's current position
        this.targetY = canvas.height;
        this.speed = 400;
        this.active = true;

        // Calculate velocity vector
        const dx = this.targetX - this.x;
        const dy = this.targetY - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        this.vx = (dx / dist) * this.speed;
        this.vy = (dy / dist) * this.speed;
    }

    update(dt) {
        this.x += this.vx * dt;
        this.y += this.vy * dt;

        if (this.y > canvas.height) {
            this.active = false;
        }

        // Check collision with player (simple check against bottom center)
        if (this.y > canvas.height - 100 && Math.abs(this.x - arm.x) < 50) {
            this.active = false;
            playerTakeDamage(10);
        }
    }

    draw() {
        if (!assets.bossSnowball.complete) return;
        const size = 60;
        ctx.drawImage(assets.bossSnowball, this.x - size / 2, this.y - size / 2, size, size);
    }
}

let arm = new Arm();
let snowballs = [];
let bossSnowballs = [];
let targets = [];
let effects = []; // Explosions and text
let lights;
let bossMode = false;
let boss = null;
let playerHealth = 100;

function init() {
    resize();
    lights = new ChristmasLights(); // Initialize lights
    window.addEventListener('resize', resize);
    window.addEventListener('mousemove', e => mouseX = e.clientX);
    window.addEventListener('mousedown', throwSnowball);
    window.addEventListener('keydown', (e) => {
        if (e.key === 'q' || e.key === 'Q') {
            startBossLevel();
        }
    });
    restartBtn.addEventListener('click', restartGame);

    // Spawn initial targets
    startLevel(1);

    requestAnimationFrame(gameLoop);
}

function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    // Re-center targets vertically if needed
    targets.forEach(t => t.y = canvas.height * SHELF_DEPTH_Y - 20);
    if (lights) lights.generateLights(); // Regenerate lights on resize
}

function startLevel(lvl) {
    level = lvl;
    levelEl.textContent = level;

    if (level > 3) {
        startBossLevel();
        return;
    }

    // Difficulty Config
    let count = 5;
    let speedMult = 1;

    if (level === 1) {
        count = 5;
        speedMult = 1;
    } else if (level === 2) {
        count = 7;
        speedMult = 1.5;
    } else if (level === 3) {
        count = 10;
        speedMult = 2;
    } else {
        count = 10 + (level - 3);
        speedMult = 2 + (level - 3) * 0.2;
    }

    spawnTargets(count, speedMult);
}

function startBossLevel() {
    bossMode = true;
    boss = new Boss();
    bossSnowballs = [];
    snowballs = []; // Clear player snowballs to prevent instant hits
    playerHealth = 100;

    // UI Updates
    document.getElementById('score-board').classList.add('hidden');
    document.getElementById('level-display').classList.add('hidden');
    document.getElementById('miss-display').classList.add('hidden');
    document.getElementById('boss-hud').classList.remove('hidden');

    // Reset bars
    document.getElementById('player-life-bar').style.width = '100%';
    document.getElementById('boss-life-bar').style.width = '100%';
}

function playerTakeDamage(amount) {
    playerHealth -= amount;
    const pct = Math.max(0, playerHealth);
    document.getElementById('player-life-bar').style.width = `${pct}%`;

    // Screen shake or red flash could go here

    if (playerHealth <= 0) {
        endGame();
    }
}

function winGame() {
    gameActive = false;
    gameOverEl.classList.remove('hidden');
    gameOverEl.querySelector('h1').textContent = "YOU DEFEATED THE BEAST!";
    gameOverEl.querySelector('p').innerHTML = `Final Score: ${score}<br>The Carnival is Safe!`;
}

function spawnTargets(count, speedMult) {
    targets = [];
    for (let i = 0; i < count; i++) {
        targets.push(new Target(Math.random() < 0.5 ? 'penguin' : 'snowglobe', speedMult));
    }
}

function throwSnowball() {
    if (!gameActive) return;
    snowballs.push(new Snowball(arm.x, canvas.height - 100));
}

function checkCollision(snowball) {
    const hitRadius = 40;
    let hitTargets = [];

    // Find all targets hit by this snowball
    if (bossMode && boss && boss.active) {
        const dx = snowball.x - boss.x;
        // Check against visual Y (including jump)
        // Also check if snowball is "deep" enough or close enough in Y
        const visualBossY = boss.y - (boss.jumpHeight || 0);
        const dy = snowball.y - visualBossY;

        // Debug
        // console.log(`Collision Check: Snowball(${snowball.x.toFixed(0)}, ${snowball.y.toFixed(0)}) Boss(${boss.x.toFixed(0)}, ${visualBossY.toFixed(0)}) dx:${dx.toFixed(0)} dy:${dy.toFixed(0)} W:${boss.width.toFixed(0)} H:${boss.height.toFixed(0)}`);

        if (Math.abs(dx) < boss.width / 2 && Math.abs(dy) < boss.height / 2) {
            // Hit Boss
            // console.log("Boss Hit!");
            snowball.active = false;
            boss.takeDamage(5); // 5% damage per hit
            effects.push(new Explosion(snowball.x, snowball.y));
            effects.push(new FloatingText(snowball.x, snowball.y, "HIT!"));
            return;
        }
    }

    targets.forEach(target => {
        if (!target.active || target.hit) return;
        const dx = snowball.x - target.x;
        if (Math.abs(dx) < hitRadius + 20) {
            hitTargets.push(target);
        }
    });

    if (hitTargets.length > 0) {
        // Calculate points
        let pointsPerHit = 100;
        if (hitTargets.length > 1) {
            pointsPerHit *= 2; // Double points for multi-hit
        }

        hitTargets.forEach(target => {
            target.active = false; // Remove immediately
            target.hit = true; // Mark as hit just in case

            // Spawn effects
            effects.push(new Explosion(target.x, target.y));
            effects.push(new FloatingText(target.x, target.y, `+${pointsPerHit}`));
        });

        score += pointsPerHit * hitTargets.length;
        scoreEl.textContent = score;

        // Check level completion
        if (targets.filter(t => t.active).length === 0) {
            setTimeout(() => {
                startLevel(level + 1);
            }, 1000);
        }
    } else {
        misses++;
        missEl.textContent = misses;
        if (misses >= MAX_MISSES) {
            endGame();
        }
    }
}

function endGame() {
    gameActive = false;
    finalScoreEl.textContent = score;
    gameOverEl.classList.remove('hidden');
}

function restartGame() {
    score = 0;
    scoreEl.textContent = '0';
    level = 1;
    misses = 0;
    missEl.textContent = '0';
    gameActive = true;
    gameOverEl.classList.add('hidden');
    snowballs = [];
    effects = [];
    startLevel(1);

    // Reset UI
    document.getElementById('score-board').classList.remove('hidden');
    document.getElementById('level-display').classList.remove('hidden');
    document.getElementById('miss-display').classList.remove('hidden');
    document.getElementById('boss-hud').classList.add('hidden');
    bossMode = false;
    boss = null;
    bossSnowballs = [];
}

function gameLoop(timestamp) {
    if (!lastTime) lastTime = timestamp;
    let dt = (timestamp - lastTime) / 1000;
    lastTime = timestamp;

    // Cap dt to prevent huge jumps (e.g. if tab was inactive or first frame)
    if (dt > 0.1) dt = 0.1;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    // Draw Background
    if (assets.background.complete) {
        // Draw background to cover screen, maintaining aspect ratio or stretching
        // For this game, stretching/cropping to cover is best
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

    if (gameActive) {
        // Update Entities
        lights.update(dt); // Update lights
        arm.update();
        snowballs.forEach(s => s.update(dt));

        if (bossMode) {
            if (boss) boss.update(dt);
            bossSnowballs.forEach(s => s.update(dt));
        } else {
            targets.forEach(t => t.update(dt));
        }

        effects.forEach(e => e.update(dt));

        // Cleanup
        snowballs = snowballs.filter(s => s.active);
        if (bossMode) {
            bossSnowballs = bossSnowballs.filter(s => s.active);
        } else {
            targets = targets.filter(t => t.active); // Removed targets are gone
        }
        effects = effects.filter(e => e.active);
    }

    // Draw Entities (Order matters for depth)
    // 0. Christmas Lights (behind everything)
    lights.draw(); // Draw lights behind targets

    // 1. Targets / Boss (at back)
    if (bossMode) {
        if (boss) boss.draw();
        bossSnowballs.forEach(s => s.draw());
    } else {
        targets.forEach(t => t.draw());
    }

    // 2. Snowballs (can be in front or behind depending on y, but generally in front until they hit)
    // Simple Z-sort: draw snowballs that are "far" first?
    // Actually, snowballs start in front and go back.
    // So we should draw targets, then snowballs that are "behind" targets (if any), then snowballs in front.
    // For simplicity, just draw snowballs on top for now, or sort by scale/Y.
    snowballs.forEach(s => s.draw());

    // 3. Effects (on top of everything else)
    effects.forEach(e => e.draw()); // Effects on top

    // 4. Arm (Player)
    arm.draw();

    requestAnimationFrame(gameLoop);
}

init();
