// Boss Battle Logic

const gameOverEl = document.getElementById('game-over');
const finalScoreEl = document.getElementById('final-score');
const restartBtn = document.getElementById('restart-btn');

let score = 0;
let snowballs = [];
let bossSnowballs = [];
let effects = [];
let obstacles = [];
let lights;
let player = new Player();
let boss = null;
let playerHealth = 100;

// Override bossMode
bossMode = true;

class Obstacle {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.width = 240;
        this.height = 160;
        this.health = 3;
    }

    draw() {
        if (!assets.obstacle.complete) return;
        ctx.drawImage(assets.obstacle, this.x - this.width / 2, this.y - this.height / 2, this.width, this.height);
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
        this.maxY = canvas.height * 0.8;

        this.maxHealth = 100;
        this.health = this.maxHealth;
        this.state = 'idle'; // idle, moving, attacking, stagger, hiding
        this.stateTimer = 0;
        this.moveTimer = 0;
        this.attackTimer = 0;
        this.hideTimer = 0;
        this.speed = 100;
        this.targetX = this.x;
        this.active = true;
        this.shake = 0;
        this.scale = 1.0;

        // Animation
        this.frames = [assets.boss, assets.boss2, assets.boss3];
        this.currentFrame = 0;
        this.frameTimer = 0;
        this.animationSpeed = 0.5;

        this.jumpHeight = 0;
        this.isJumping = false;
        this.jumpStartX = 0;
        this.jumpTargetX = 0;
        this.jumpTimer = 0;
        this.jumpDuration = 0;

        this.advanceSpeed = (this.maxY - this.initialY) / 60; // Slower advance

        this.baseAttackInterval = 2.5;
        this.minAttackInterval = 0.5;
    }

    update(dt) {
        if (!this.active) return;

        // Enrage Logic (Health <= 30%)
        const healthPct = this.health / this.maxHealth;
        const isEnraged = healthPct <= 0.3;
        const speedMult = isEnraged ? 1.5 : 1.0;

        // 1. Advance (unless hiding)
        if (this.state !== 'hiding') {
            this.y += this.advanceSpeed * speedMult * dt;
        }

        const proximity = Math.max(0, Math.min(1, (this.y - this.initialY) / (this.maxY - this.initialY)));

        this.scale = 1.0 + (proximity * 2.0);
        this.width = this.baseWidth * this.scale;
        this.height = this.baseHeight * this.scale;

        if (proximity >= 1.0) {
            this.active = false;
            gameActive = false;
            gameOverEl.classList.remove('hidden');
            gameOverEl.querySelector('h1').textContent = "GAME OVER";
            gameOverEl.querySelector('p').innerHTML = `The Luchador pinned you!<br>Final Score: ${score}`;
            return;
        }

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
            return;
        }

        // Hiding Logic
        if (this.state === 'hiding') {
            if (this.stateTimer > 3.0) { // Hide for 3 seconds
                this.state = 'idle';
                this.stateTimer = 0;
                // Jump out of hiding
                this.isJumping = true;
                this.jumpStartX = this.x;
                this.jumpTargetX = canvas.width / 2; // Jump back to center-ish
                this.jumpTimer = 0;
                this.jumpDuration = 0.8 / speedMult; // Faster jump
            }
            return;
        }

        // Decide to hide
        this.hideTimer += dt;
        if (this.hideTimer > 5.0 && obstacles.length > 0 && !this.isJumping) {
            if (Math.random() < 0.01 * speedMult) { // Higher chance to hide if enraged
                this.hideTimer = 0;
                // Find random obstacle
                const obs = obstacles[Math.floor(Math.random() * obstacles.length)];
                // Jump to it
                this.isJumping = true;
                this.jumpStartX = this.x;
                this.jumpTargetX = obs.x;
                this.jumpTimer = 0;
                this.jumpDuration = 1.0 / speedMult;
                this.state = 'moving_to_hide';
            }
        }

        // Movement
        this.moveTimer += dt;
        if (!this.isJumping && this.state === 'idle' && this.moveTimer > (2.0 - proximity) / speedMult) {
            this.moveTimer = 0;
            const margin = this.width / 2 + 20;
            this.jumpTargetX = Math.random() * (canvas.width - margin * 2) + margin;
            this.jumpStartX = this.x;
            this.isJumping = true;
            this.jumpTimer = 0;
            this.jumpDuration = (0.5 + (Math.abs(this.jumpTargetX - this.jumpStartX) / 1000)) / speedMult;
            this.jumpDuration /= (1 + proximity);
        }

        if (this.isJumping) {
            this.jumpTimer += dt;
            const t = Math.min(1, this.jumpTimer / this.jumpDuration);
            this.x = this.jumpStartX + (this.jumpTargetX - this.jumpStartX) * t;
            const maxJumpHeight = 150 * this.scale;
            this.jumpHeight = Math.sin(t * Math.PI) * maxJumpHeight;

            if (t >= 1) {
                this.isJumping = false;
                this.jumpHeight = 0;
                if (this.state === 'moving_to_hide') {
                    this.state = 'hiding';
                    this.stateTimer = 0;
                }
            }
        }

        // Animation
        this.frameTimer += dt;
        let currentAnimSpeed = this.animationSpeed / speedMult;

        // Calculate time until next attack
        const currentInterval = (this.baseAttackInterval - (this.baseAttackInterval - this.minAttackInterval) * proximity) / speedMult;
        const timeToAttack = currentInterval - this.attackTimer;

        let shouldAnimate = false;

        if (this.state === 'stagger') {
            currentAnimSpeed = 0.1;
            shouldAnimate = true;
        } else if (timeToAttack < 1.0 && this.state !== 'hiding') {
            // Windup animation before attack (1 second before)
            currentAnimSpeed = 0.2 / speedMult;
            shouldAnimate = true;
        }

        if (shouldAnimate) {
            if (this.frameTimer > currentAnimSpeed) {
                this.frameTimer = 0;
                this.currentFrame = (this.currentFrame + 1) % 3;
            }
        } else {
            // Static Frame 1 (Index 0)
            this.currentFrame = 0;
        }

        // Attack
        this.attackTimer += dt;
        // currentInterval is already calculated above for animation logic

        if (this.attackTimer > currentInterval && this.state !== 'hiding') {
            this.attackTimer = 0;
            this.attack(proximity);
        }
    }

    attack(proximity) {
        let count = 1;
        if (proximity > 0.3) count = 2;
        if (proximity > 0.6) count = 3;
        if (proximity > 0.8) count = 5;

        for (let i = 0; i < count; i++) {
            setTimeout(() => {
                if (!this.active || this.state === 'hiding') return;
                const spread = 80 * this.scale;
                const offsetX = (i - (count - 1) / 2) * (spread / Math.max(1, count - 1));
                bossSnowballs.push(new BossSnowball(this.x + offsetX, this.y));
            }, i * 150);
        }
    }

    takeDamage(amount) {
        this.health -= amount;
        this.shake = 10;
        this.state = 'stagger';
        this.stateTimer = 0;

        const pct = Math.max(0, (this.health / this.maxHealth) * 100);
        document.getElementById('boss-life-bar').style.width = `${pct}%`;

        if (this.health <= 0) {
            this.die();
        }
    }

    die() {
        this.active = false;
        effects.push(new Explosion(this.x, this.y));
        effects.push(new FloatingText(this.x, this.y, "KO!"));
        setTimeout(winGame, 2000);
    }

    draw() {
        const img = this.frames[this.currentFrame];
        if (!img || !img.complete || !this.active) return;

        let drawX = this.x;
        let drawY = this.y - this.jumpHeight;

        if (this.shake > 0) {
            drawX += (Math.random() - 0.5) * 10;
        }

        // If hiding, draw partially behind obstacle?
        // Actually, we'll handle Z-ordering in gameLoop
        ctx.drawImage(img, drawX - this.width / 2, drawY - this.height / 2, this.width, this.height);
    }
}

class BossSnowball {
    constructor(x, y) {
        this.x = x;
        this.y = y;
        this.targetX = player.x;
        this.targetY = canvas.height;
        this.speed = 400;
        this.active = true;

        const dx = this.targetX - this.x;
        const dy = this.targetY - this.y;
        const dist = Math.sqrt(dx * dx + dy * dy);

        this.vx = (dx / dist) * this.speed;
        this.vy = (dy / dist) * this.speed;

        soundManager.playThrow(); // Boss throw sound
    }

    update(dt) {
        if (!this.active) return;
        this.x += this.vx * dt;
        this.y += this.vy * dt;

        if (this.y > canvas.height) {
            this.active = false;
        }

        if (this.y > canvas.height - 100 && Math.abs(this.x - player.x) < 50) {
            this.active = false;
            playerTakeDamage(10);
            soundManager.playHit(); // Player hit sound
        }
    }

    draw() {
        if (!assets.bossSnowball.complete) return;

        // Scale based on progress from boss (top) to player (bottom)
        const progress = (this.y - boss.y) / (canvas.height - boss.y);
        const scale = 0.5 + (progress * 1.5); // Start at 0.5x, end at 2.0x
        const size = 60 * scale;

        ctx.drawImage(assets.bossSnowball, this.x - size / 2, this.y - size / 2, size, size);
    }
}

function init() {
    resize();
    lights = new ChristmasLights();
    window.addEventListener('resize', resize);
    window.addEventListener('mousedown', () => {
        soundManager.resume();
        soundManager.playBGM();
        throwSnowball();
    });
    window.addEventListener('touchend', () => {
        soundManager.resume();
        soundManager.playBGM();
        throwSnowball();
    });
    restartBtn.addEventListener('click', restartGame);

    startBossLevel();
    requestAnimationFrame(gameLoop);
}

function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    if (lights) lights.generateLights();
}

function startBossLevel() {
    boss = new Boss();
    bossSnowballs = [];
    snowballs = [];
    obstacles = [];
    playerHealth = 100;
    score = 0;

    // Spawn Obstacles
    obstacles.push(new Obstacle(canvas.width * 0.2, canvas.height * 0.6));
    obstacles.push(new Obstacle(canvas.width * 0.8, canvas.height * 0.6));
    obstacles.push(new Obstacle(canvas.width * 0.5, canvas.height * 0.5));

    document.getElementById('player-life-bar').style.width = '100%';
    document.getElementById('boss-life-bar').style.width = '100%';
}

function playerTakeDamage(amount) {
    playerHealth -= amount;
    const pct = Math.max(0, playerHealth);
    document.getElementById('player-life-bar').style.width = `${pct}%`;

    // Visual Hit Feedback
    const flash = document.createElement('div');
    flash.style.position = 'absolute';
    flash.style.top = '0';
    flash.style.left = '0';
    flash.style.width = '100%';
    flash.style.height = '100%';
    flash.style.backgroundColor = 'rgba(255, 0, 0, 0.3)';
    flash.style.pointerEvents = 'none';
    flash.style.zIndex = '1000';
    document.body.appendChild(flash);

    // Screen Shake
    document.body.style.transform = `translate(${Math.random() * 20 - 10}px, ${Math.random() * 20 - 10}px)`;

    setTimeout(() => {
        flash.remove();
        document.body.style.transform = 'none';
    }, 100);

    if (playerHealth <= 0) {
        gameActive = false;
        gameOverEl.classList.remove('hidden');
        gameOverEl.querySelector('h1').textContent = "GAME OVER";
        gameOverEl.querySelector('p').innerHTML = `The Luchador defeated you!`;
    }
}

function winGame() {
    gameActive = false;
    soundManager.playWin();
    gameOverEl.classList.remove('hidden');

    const h1 = gameOverEl.querySelector('h1');
    h1.textContent = "VICTORY!";
    h1.style.fontSize = "4em";
    h1.style.color = "#f1c40f";
    h1.style.textShadow = "4px 4px #c0392b";

    const p = gameOverEl.querySelector('p');
    p.innerHTML = "You've defeated the mighty Luchacabra!<br><br>May you have a Fun and Festive New Year!";
    p.style.fontSize = "1.5em";
    p.style.lineHeight = "1.5";
}

function throwSnowball() {
    if (!gameActive) return;
    snowballs.push(new Snowball(player.x, canvas.height - 100));
    soundManager.playThrow();
}

function checkCollision(snowball) {
    if (boss && boss.active) {
        // Check Obstacles first
        let hitObstacleIndex = -1;
        obstacles.forEach((obs, index) => {
            const dx = snowball.x - obs.x;
            const dy = snowball.y - obs.y;
            if (Math.abs(dx) < obs.width / 2 && Math.abs(dy) < obs.height / 2) {
                hitObstacleIndex = index;
            }
        });

        if (hitObstacleIndex !== -1) {
            snowball.active = false;
            const obs = obstacles[hitObstacleIndex];
            obs.health--;

            effects.push(new Explosion(snowball.x, snowball.y, 1.0)); // Standard size for obstacles
            soundManager.playHit(); // Hit obstacle sound

            if (obs.health <= 0) {
                obstacles.splice(hitObstacleIndex, 1);
                effects.push(new FloatingText(obs.x, obs.y, "BOOM!"));
                // Big explosion for destruction
                effects.push(new Explosion(obs.x, obs.y, 2.0));
                soundManager.playExplosion();
            } else {
                effects.push(new FloatingText(snowball.x, snowball.y, "CRACK!"));
            }
            return;
        }

        const dx = snowball.x - boss.x;
        const visualBossY = boss.y - (boss.jumpHeight || 0);
        const dy = snowball.y - visualBossY;

        if (Math.abs(dx) < boss.width / 2 && Math.abs(dy) < boss.height / 2) {
            snowball.active = false;
            if (boss.state === 'hiding') {
                effects.push(new FloatingText(snowball.x, snowball.y, "BLOCKED!"));
                soundManager.playHit();
            } else {
                boss.takeDamage(5);
                effects.push(new Explosion(snowball.x, snowball.y, boss.scale)); // Scale explosion with boss
                effects.push(new FloatingText(snowball.x, snowball.y, "HIT!"));
                effects.push(new FloatingText(player.x, player.y - 120, "Meep Meep!")); // Roadrunner sound text
                soundManager.playHit();
            }
            return;
        }
    }
}

function restartGame() {
    gameActive = true;
    gameOverEl.classList.add('hidden');
    snowballs = [];
    effects = [];
    startBossLevel();
}

function gameLoop(timestamp) {
    if (!lastTime) lastTime = timestamp;
    let dt = (timestamp - lastTime) / 1000;
    lastTime = timestamp;

    if (dt > 0.1) dt = 0.1;

    ctx.clearRect(0, 0, canvas.width, canvas.height);

    drawBackground();

    if (gameActive) {
        lights.update(dt);
        player.update();
        snowballs.forEach(s => s.update(dt));
        snowballs = snowballs.filter(s => s.active);
        if (boss) boss.update(dt);
        bossSnowballs.forEach(s => s.update(dt));
        bossSnowballs = bossSnowballs.filter(s => s.active);
        effects.forEach(e => e.update(dt));
        effects = effects.filter(e => e.active);
    }

    lights.draw();

    // Z-Ordering for Boss and Obstacles
    const renderList = [];
    if (boss && boss.active) renderList.push({ type: 'boss', obj: boss, y: boss.y });
    obstacles.forEach(obs => renderList.push({ type: 'obstacle', obj: obs, y: obs.y }));

    // Sort by Y (painter's algorithm)
    renderList.sort((a, b) => a.y - b.y);

    renderList.forEach(item => {
        item.obj.draw();
    });

    snowballs.forEach(s => s.draw());
    bossSnowballs.forEach(s => s.draw());
    effects.forEach(e => e.draw());
    player.draw();

    requestAnimationFrame(gameLoop);
}

// Start
init();
