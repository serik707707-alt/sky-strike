const canvas = document.getElementById("gameCanvas");
const ctx = canvas.getContext("2d");
const scoreEl = document.getElementById("score");
const finalScoreEl = document.getElementById("finalScore");
const startOverlay = document.getElementById("startOverlay");
const endOverlay = document.getElementById("endOverlay");
const healthDots = [...document.querySelectorAll("#healthDots i")];
const missionStatus = document.getElementById("missionStatus");

const keys = {};
let running = false;
let score = 0;
let health = 3;
let plane;
let bullets = [];
let tanks = [];
let particles = [];
let clouds = [];
let lastShot = 0;
let lastTime = 0;
let spawnTimer = 0;
let elapsed = 0;
let muted = false;

function resizeCanvas() {
  const rect = canvas.getBoundingClientRect();
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.round(rect.width * dpr);
  canvas.height = Math.round(rect.height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  canvas.logicalWidth = rect.width;
  canvas.logicalHeight = rect.height;
  if (plane) {
    plane.x = Math.min(plane.x, rect.width - 45);
    plane.y = Math.min(plane.y, rect.height - 45);
  }
}

function resetGame() {
  resizeCanvas();
  const w = canvas.logicalWidth;
  const h = canvas.logicalHeight;
  plane = { x: w * 0.5, y: h * 0.72, w: 62, h: 44, speed: 300, tilt: 0 };
  bullets = [];
  tanks = [];
  particles = [];
  score = 0;
  health = 3;
  elapsed = 0;
  spawnTimer = 0;
  updateHud();
  clouds = Array.from({ length: 8 }, (_, i) => ({
    x: Math.random() * w,
    y: 40 + Math.random() * h * 0.6,
    w: 60 + Math.random() * 110,
    speed: 8 + Math.random() * 12,
    alpha: 0.08 + Math.random() * 0.12
  }));
}

function updateHud() {
  scoreEl.textContent = String(score).padStart(4, "0");
  healthDots.forEach((dot, i) => dot.classList.toggle("empty", i >= health));
}

function spawnTank() {
  const w = canvas.logicalWidth;
  const h = canvas.logicalHeight;
  tanks.push({
    x: 55 + Math.random() * (w - 110),
    y: 100 + Math.random() * (h * 0.48),
    w: 48,
    h: 34,
    hp: score > 500 ? 2 : 1,
    speed: 22 + Math.random() * 24,
    dir: Math.random() > 0.5 ? 1 : -1,
    flash: 0
  });
}

function shoot() {
  if (!running) return;
  const now = performance.now();
  if (now - lastShot < 180) return;
  lastShot = now;
  bullets.push({ x: plane.x - 22, y: plane.y - 8, vy: -520, w: 5, h: 16 });
  bullets.push({ x: plane.x + 22, y: plane.y - 8, vy: -520, w: 5, h: 16 });
  tone(150, 0.025, "square", 0.025);
}

let audioCtx;
function tone(freq, duration, type = "sine", volume = 0.04) {
  if (muted) return;
  try {
    audioCtx ||= new (window.AudioContext || window.webkitAudioContext)();
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    gain.gain.setValueAtTime(volume, audioCtx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, audioCtx.currentTime + duration);
    osc.connect(gain); gain.connect(audioCtx.destination);
    osc.start(); osc.stop(audioCtx.currentTime + duration);
  } catch (_) {}
}

function drawBackground(dt) {
  const w = canvas.logicalWidth;
  const h = canvas.logicalHeight;
  ctx.fillStyle = "#657469";
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = "#59685d";
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, h * 0.64);
  for (let x = 0; x <= w; x += 80) {
    ctx.lineTo(x, h * (0.57 + Math.sin(x * 0.013) * 0.05));
  }
  ctx.lineTo(w, h);
  ctx.fill();

  ctx.fillStyle = "rgba(26,40,32,.28)";
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, h * 0.76);
  for (let x = 0; x <= w; x += 55) {
    ctx.lineTo(x, h * (0.72 + Math.sin(x * 0.021 + 2) * 0.035));
  }
  ctx.lineTo(w, h);
  ctx.fill();

  clouds.forEach(cloud => {
    cloud.x -= cloud.speed * dt;
    if (cloud.x + cloud.w < -20) cloud.x = w + 30;
    ctx.fillStyle = `rgba(235,238,226,${cloud.alpha})`;
    ctx.beginPath();
    ctx.ellipse(cloud.x, cloud.y, cloud.w * 0.5, 10, 0, 0, Math.PI * 2);
    ctx.ellipse(cloud.x - cloud.w * .22, cloud.y - 6, cloud.w * .24, 8, 0, 0, Math.PI * 2);
    ctx.fill();
  });

  ctx.fillStyle = "rgba(20,30,24,.12)";
  for (let y = h * .43; y < h; y += 46) {
    ctx.fillRect(0, y, w, 1);
  }
}

function drawPlane() {
  const p = plane;
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.rotate(p.tilt);

  ctx.fillStyle = "rgba(8,12,9,.22)";
  ctx.beginPath(); ctx.ellipse(4, 10, 34, 15, 0, 0, Math.PI * 2); ctx.fill();

  ctx.fillStyle = "#d7dccb";
  ctx.beginPath();
  ctx.moveTo(0, -38); ctx.lineTo(10, -6); ctx.lineTo(44, 8);
  ctx.lineTo(40, 16); ctx.lineTo(8, 10); ctx.lineTo(0, 24);
  ctx.lineTo(-8, 10); ctx.lineTo(-40, 16); ctx.lineTo(-44, 8);
  ctx.lineTo(-10, -6); ctx.closePath(); ctx.fill();

  ctx.fillStyle = "#9da99d";
  ctx.beginPath(); ctx.moveTo(-6,-20);ctx.lineTo(6,-20);ctx.lineTo(3,4);ctx.lineTo(-3,4);ctx.fill();
  ctx.fillStyle = "#202820";
  ctx.fillRect(-4, -15, 8, 18);
  ctx.fillStyle = "#c7ff3d";
  ctx.fillRect(-31, 9, 9, 3); ctx.fillRect(22, 9, 9, 3);
  ctx.restore();
}

function drawTank(tank) {
  ctx.save();
  ctx.translate(tank.x, tank.y);
  ctx.scale(tank.dir, 1);
  ctx.fillStyle = tank.flash > 0 ? "#c7ff3d" : "#273329";
  ctx.fillRect(-24, 4, 48, 24);
  ctx.fillStyle = "#111713";
  ctx.fillRect(-28, 21, 56, 9);
  for (let x = -22; x <= 18; x += 13) {
    ctx.beginPath(); ctx.arc(x, 26, 6, 0, Math.PI * 2); ctx.fill();
  }
  ctx.fillStyle = tank.flash > 0 ? "#eefbce" : "#465443";
  ctx.beginPath(); ctx.arc(0, 7, 14, Math.PI, 0); ctx.fill();
  ctx.fillStyle = "#1b231c";
  ctx.fillRect(-3, -17, 6, 25);
  ctx.restore();
  tank.flash = Math.max(0, tank.flash - 0.08);
}

function burst(x, y) {
  for (let i = 0; i < 16; i++) {
    particles.push({
      x, y,
      vx: (Math.random() - .5) * 220,
      vy: (Math.random() - .5) * 220,
      life: .4 + Math.random() * .5,
      size: 2 + Math.random() * 5
    });
  }
  tone(70, 0.12, "sawtooth", 0.06);
}

function rectsOverlap(a, b) {
  return Math.abs(a.x - b.x) < (a.w + b.w) / 2 &&
         Math.abs(a.y - b.y) < (a.h + b.h) / 2;
}

function update(dt) {
  const w = canvas.logicalWidth;
  const h = canvas.logicalHeight;
  elapsed += dt;

  let dx = 0, dy = 0;
  if (keys.ArrowLeft || keys.KeyA) dx -= 1;
  if (keys.ArrowRight || keys.KeyD) dx += 1;
  if (keys.ArrowUp || keys.KeyW) dy -= 1;
  if (keys.ArrowDown || keys.KeyS) dy += 1;
  if (dx && dy) { dx *= .707; dy *= .707; }
  plane.x += dx * plane.speed * dt;
  plane.y += dy * plane.speed * dt;
  plane.x = Math.max(42, Math.min(w - 42, plane.x));
  plane.y = Math.max(55, Math.min(h - 42, plane.y));
  plane.tilt += ((dx * .14) - plane.tilt) * .12;
  if (keys.Space) shoot();

  bullets.forEach(b => b.y += b.vy * dt);
  bullets = bullets.filter(b => b.y > -30);

  spawnTimer -= dt;
  const interval = Math.max(.55, 1.25 - elapsed * .012);
  if (spawnTimer <= 0) {
    spawnTank();
    spawnTimer = interval;
  }

  tanks.forEach(t => {
    t.x += t.dir * t.speed * dt;
    if (t.x < 28 || t.x > w - 28) t.dir *= -1;
  });

  for (let bi = bullets.length - 1; bi >= 0; bi--) {
    for (let ti = tanks.length - 1; ti >= 0; ti--) {
      if (rectsOverlap(bullets[bi], tanks[ti])) {
        tanks[ti].hp--;
        tanks[ti].flash = 1;
        bullets.splice(bi, 1);
        if (tanks[ti].hp <= 0) {
          burst(tanks[ti].x, tanks[ti].y);
          tanks.splice(ti, 1);
          score += 100;
          updateHud();
        } else {
          score += 25;
          updateHud();
        }
        break;
      }
    }
  }

  tanks.forEach(t => {
    if (rectsOverlap(t, plane)) {
      t.flash = 1;
      t.hp = 0;
      burst(t.x, t.y);
      health--;
      updateHud();
      tone(50, 0.2, "sawtooth", 0.08);
    }
  });
  tanks = tanks.filter(t => t.hp > 0);

  particles.forEach(p => {
    p.x += p.vx * dt; p.y += p.vy * dt;
    p.life -= dt;
  });
  particles = particles.filter(p => p.life > 0);

  if (elapsed > 35 || score >= 1500) endGame(true);
  if (health <= 0) endGame(false);
}

function draw() {
  drawBackground(0);
  drawPlane();
  tanks.forEach(drawTank);

  bullets.forEach(b => {
    ctx.fillStyle = "#dfffa1";
    ctx.fillRect(b.x - b.w / 2, b.y, b.w, b.h);
    ctx.fillStyle = "rgba(199,255,61,.25)";
    ctx.fillRect(b.x - 3, b.y + 12, 6, 24);
  });

  particles.forEach(p => {
    ctx.globalAlpha = Math.min(1, p.life * 2);
    ctx.fillStyle = p.size > 4 ? "#c7ff3d" : "#eef0d9";
    ctx.fillRect(p.x, p.y, p.size, p.size);
  });
  ctx.globalAlpha = 1;
}

function loop(time) {
  const dt = Math.min((time - lastTime) / 1000 || 0, 0.033);
  lastTime = time;
  if (running) {
    update(dt);
  } else {
    drawBackground(dt);
  }
  if (running) draw();
  requestAnimationFrame(loop);
}

function startGame() {
  resetGame();
  running = true;
  lastTime = performance.now();
  startOverlay.classList.add("hidden");
  endOverlay.classList.add("hidden");
  missionStatus.textContent = "МИССИЯ БЕЛСЕНДІ";
  tone(220, 0.08, "sine", 0.04);
}

function endGame(won) {
  running = false;
  document.getElementById("endTag").textContent = won ? "MISSION COMPLETE" : "MISSION FAILED";
  document.getElementById("endTitle").textContent = won ? "Жеңіс!" : "Жеңіліс";
  document.getElementById("endText").textContent = won ? "Барлық танктер жойылды" : "Ұшаққа залал келді";
  finalScoreEl.textContent = String(score).padStart(4, "0");
  endOverlay.classList.remove("hidden");
  missionStatus.textContent = won ? "МИССИЯ АЯҚТАЛДЫ" : "БАЙЛАНЫС ЖОҚ";
  tone(won ? 440 : 70, 0.25, won ? "sine" : "sawtooth", 0.05);
}

window.addEventListener("keydown", e => {
  if (["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Space"].includes(e.code)) e.preventDefault();
  keys[e.code] = true;
});
window.addEventListener("keyup", e => { keys[e.code] = false; });
window.addEventListener("resize", resizeCanvas);

document.getElementById("startButton").addEventListener("click", startGame);
document.getElementById("restartButton").addEventListener("click", startGame);
document.getElementById("soundButton").addEventListener("click", e => {
  muted = !muted;
  e.currentTarget.classList.toggle("off", muted);
});

resizeCanvas();
resetGame();
draw();
requestAnimationFrame(loop);
