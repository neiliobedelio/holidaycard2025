// Shooting Gallery Logic

const scoreEl = document.getElementById('score');
const levelEl = document.getElementById('level');
const missEl = document.getElementById('misses');
const gameOverEl = document.getElementById('game-over');
const finalScoreEl = document.getElementById('final-score');
const restartBtn = document.getElementById('restart-btn');

let score = 0;
let level = 1;
let misses = 0;
const MAX_MISSES = 6;
let targets = [];
let snowballs = [];
let effects = [];
let lights;
let arm = new Arm();

class Target {
    constructor(type, speedMultiplier = 1) {
        this.type = type;
        if (type === 'penguin') {
            this.frames = [assets.penguin, assets.penguin2];
        } else {
            this.frames = [assets.snowglobe, assets.snowglobe2];
        }
        this.currentFrame = 0;
        this.frameTimer = 0;

        this.y = canvas.height * SHELF_DEPTH_Y - 20;
        this.width = 100;
        this.height = 100;

        this.x = Math.random() * (canvas.width - 100) + 50;

        this.speed = (Math.random() * 100 + 50) * (Math.random() < 0.5 ? 1 : -1) * speedMultiplier;
        this.range = 200;
        this.startX = this.x;

        this.active = true;
        this.hit = false;
    }

    update(dt) {
        if (this.hit) return;

        this.x += this.speed * dt;

        if (this.x < 50 || this.x > canvas.width - 50 || Math.abs(this.x - this.startX) > this.range) {
            this.speed *= -1;
        }

        this.frameTimer += dt;
        if (this.frameTimer > 0.2) {
            this.frameTimer = 0;
            this.currentFrame = (this.currentFrame + 1) % 2;
        }
    }

    draw() {
        const img = this.frames[this.currentFrame];
        if (!img || !img.complete || !this.active) return;

        const w = this.width;
        const h = this.height;

        ctx.save();
        if (this.hit) {
            ctx.globalAlpha = 0.5;
            ctx.translate(this.x, this.y);
            ctx.rotate(Math.PI / 4);
            ctx.drawImage(img, -w / 2, -h / 2, w, h);
        } else {
            ctx.drawImage(img, this.x - w / 2, this.y - h / 2, w, h);
        }
        ctx.restore();
    }
}

function init() {
    resize();
    lights = new ChristmasLights();
    window.addEventListener('resize', resize);
    window.addEventListener('mousedown', throwSnowball);
    restartBtn.addEventListener('click', restartGame);

    startLevel(1);
    requestAnimationFrame(gameLoop);
}

function resize() {
    canvas.width = window.innerWidth;
    canvas.height = window.innerHeight;
    if (targets) targets.forEach(t => t.y = canvas.height * SHELF_DEPTH_Y - 20);
    if (lights) lights.generateLights();
}

function startLevel(lvl) {
    level = lvl;
    levelEl.textContent = level;

    if (level > 3) {
        winGame();
        return;
    }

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
    }

    spawnTargets(count, speedMult);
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

    targets.forEach(target => {
        if (!target.active || target.hit) return;
        const dx = snowball.x - target.x;
        if (Math.abs(dx) < hitRadius + 20) {
            hitTargets.push(target);
        }
    });

    if (hitTargets.length > 0) {
        let pointsPerHit = 100;
        if (hitTargets.length > 1) {
            pointsPerHit *= 2;
        }

        hitTargets.forEach(target => {
            target.active = false;
            target.hit = true;
            effects.push(new Explosion(target.x, target.y));
            effects.push(new FloatingText(target.x, target.y, `+${pointsPerHit}`));
        });

        score += pointsPerHit * hitTargets.length;
        scoreEl.textContent = score;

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
    gameOverEl.querySelector('h1').textContent = "GAME OVER";
    gameOverEl.querySelector('p').innerHTML = `Final Score: <span id="final-score">${score}</span>`;
}

function winGame() {
    gameActive = false;
    gameOverEl.classList.remove('hidden');
    gameOverEl.querySelector('h1').textContent = "YOU WIN!";
    gameOverEl.querySelector('p').innerHTML = `Final Score: <span id="final-score">${score}</span><br>All levels cleared!`;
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
        arm.update();
        snowballs.forEach(s => s.update(dt));
        snowballs = snowballs.filter(s => s.active);
        targets.forEach(t => t.update(dt));
        effects.forEach(e => e.update(dt));
    }

    lights.draw();
    targets.forEach(t => t.draw());
    snowballs.forEach(s => s.draw());
    effects.forEach(e => e.draw());
    arm.draw();

    requestAnimationFrame(gameLoop);
}

// Start
init();
