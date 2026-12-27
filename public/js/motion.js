// Intro timing, scroll motion and section color. Nothing here is needed to use the page.
const still = window.matchMedia("(prefers-reduced-motion: reduce)");
const root = document.documentElement;
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

// Full HD on computers, smaller files on phones and slow connections.
const link = navigator.connection;
const hd = window.innerWidth * window.devicePixelRatio > 1300 && !link?.saveData && !/2g|3g/.test(link?.effectiveType ?? "");
const load = (v) => { if (!v.src) { v.preload = "auto"; v.src = hd ? v.dataset.src : v.dataset.src.replace(".mp4", "-sm.mp4"); } };

/* ---------- Intro: fast clips, the issue, the promise, then the tennis match ---------- */
const BEATS = [["clips", 0], ["issue", 3.95], ["promise", 7.55], ["all", 10.8]];

export function startIntro() {
  const hero = document.querySelector(".hero");
  const intro = document.querySelector("#introVideo");
  const match = document.querySelector("#matchVideo");
  const btn = document.querySelector("#introBtn");
  const rally = startRally();
  let done = false, paused = false, visible = true, failsafe;

  const run = () => {
    const go = visible && !paused;
    const video = done ? match : intro;
    if (go) video.play().catch(() => { if (!done) finish(); });
    else video.pause();
    rally(go && done);
    hero.classList.toggle("paused", !go);
    btn.textContent = !done ? "Skip intro" : paused ? "Play video" : "Pause video";
  };
  const finish = () => {
    if (done) return;
    done = true;
    clearTimeout(failsafe);
    intro.pause();
    if (!still.matches) load(match);
    hero.dataset.beat = "all";
    hero.classList.add("match");
    run();
  };
  // The words follow the video's own clock, so they can't drift from the cuts.
  const tick = () => {
    if (done) return;
    const beat = BEATS.findLast(([, at]) => intro.currentTime >= at)[0];
    if (beat === "all") return finish();
    if (hero.dataset.beat !== beat) hero.dataset.beat = beat;
    if (beat === "issue") load(match);
    requestAnimationFrame(tick);
  };

  btn.addEventListener("click", () => {
    if (!done) return finish();
    paused = !paused;
    load(match);
    run();
  });
  intro.addEventListener("ended", finish);
  hero.classList.add("ready");

  if (still.matches || location.hash) {
    paused = still.matches;
    finish();
  } else {
    hero.dataset.beat = "clips";
    load(intro);
    // If the clips can't start or get stuck, go straight to the finished header.
    const wait = () => { if (!done) { clearTimeout(failsafe); failsafe = setTimeout(finish, 4000); } };
    wait();
    intro.addEventListener("waiting", wait);
    intro.addEventListener("playing", () => clearTimeout(failsafe));
    intro.addEventListener("playing", tick, { once: true });
  }
  new IntersectionObserver(([e]) => {
    visible = e.isIntersecting;
    if (!visible && !done) finish();
    else run();
  }).observe(hero);
}

// Three example athletes take turns. A ball crosses the court on every change.
function startRally() {
  const shots = [...document.querySelectorAll(".shot")];
  const ball = document.querySelector(".fly");
  let n = 0, timer;
  const next = () => {
    const w = ball.parentElement.clientWidth, h = ball.parentElement.clientHeight, dir = n % 2 ? -1 : 1;
    const at = (x, y, s, r) => ({ transform: `translate3d(${w * (dir > 0 ? x : 1 - x)}px, ${h * y}px, 0) rotate(${r * dir}deg) scale(${s})` });
    ball.animate([{ opacity: 0, ...at(-1.1, 0.75, 0.5, 0) }, { opacity: 1, offset: 0.08, ...at(-0.8, 0.45, 0.6, 120) }, { offset: 0.5, ...at(0.3, 0.12, 1.5, 480) }, { opacity: 1, offset: 0.9, ...at(1.2, 0.6, 0.8, 840) }, { opacity: 0, ...at(1.4, 0.8, 0.7, 960) }], { duration: 1100, easing: "linear" });
    setTimeout(() => {
      shots[n].classList.remove("on");
      n = (n + 1) % shots.length;
      shots[n].classList.add("on");
    }, 480);
  };
  return (go) => {
    clearInterval(timer);
    if (go) timer = setInterval(next, 6000);
  };
}

/* ---------- Scroll ---------- */
const PATHS = {
  // A spiral thrown across the frame.
  football: (p, w, h) => [w * (1.05 - p * 1.15), h * (0.44 - Math.sin(p * Math.PI) * 0.26), p * 900 - 25, 1],
  // Three bounces, each lower than the last.
  basketball: (p, w, h) => [w * (0.3 + p * 0.6), h * (0.4 - Math.abs(Math.cos(p * Math.PI * 2.5)) * 0.28 * (1 - p * 0.45)), p * 620, 1],
  // Hit straight at you.
  baseball: (p, w, h) => [w * (0.5 + p * 0.28), h * (0.46 - Math.sin(p * Math.PI * 0.8) * 0.26), p * 800, 0.2 + p * 1.15],
};

export function startScroll() {
  root.classList.add("js");
  const nav = document.querySelector(".top");
  const openers = [...document.querySelectorAll(".opener")].map((el) => ({ el, video: el.querySelector("video"), ball: el.querySelector(".ball") }));
  const drift = [...document.querySelectorAll("[data-drift]")].map((el) => ({ el, box: el.parentElement }));
  const themed = [...document.querySelectorAll("[data-theme]")].map((el) => ({ el, color: el.dataset.theme }));
  const links = [...nav.querySelectorAll("nav a")];
  let vh = 0, here = null, theme = "", atTop = null, y = window.scrollY, last = 0, running = false;

  // Positions are read once here, so scrolling never has to ask the browser to lay out the page.
  const measure = () => {
    vh = window.innerHeight;
    for (const o of [...openers, ...themed]) {
      const r = o.el.getBoundingClientRect();
      Object.assign(o, { top: r.top + window.scrollY, w: r.width, h: r.height });
      if (o.ball) o.half = o.ball.offsetHeight / 2;
    }
    for (const d of drift) {
      const r = d.box.getBoundingClientRect();
      Object.assign(d, { top: r.top + window.scrollY, h: r.height });
    }
  };

  const draw = () => {
    const now = window.scrollY;
    if (atTop !== now < vh * 0.6) root.classList.toggle("at-top", (atTop = now < vh * 0.6));
    const { el: section, color } = themed.findLast((s) => s.top - now < vh * 0.45) ?? themed[0];
    if (section !== here) {
      here = section;
      for (const a of links) {
        if (a.hash === `#${section.id}`) a.setAttribute("aria-current", "true");
        else a.removeAttribute("aria-current");
      }
    }
    if (color !== theme) {
      theme = color;
      nav.style.backgroundColor = color;
      document.body.style.backgroundColor = color;
    }
    for (const { top, w, h, half, video, ball } of openers) {
      const t = top - y;
      if (t + h < -200 || t > vh + 200) continue;
      const p = still.matches ? 0.5 : clamp((vh - t) / (vh + h), 0, 1);
      video.style.transform = `translate3d(0, ${(p - 0.5) * 20}%, 0)`;
      if (ball) {
        const [bx, by, turn, scale] = PATHS[ball.dataset.ball](p, w, h);
        ball.style.transform = `translate3d(${bx}px, ${by - half}px, 0) rotate(${turn}deg) scale(${scale})`;
      }
    }
    if (still.matches) return;
    for (const { el, top, h } of drift) if (top - y < vh && top + h > y) el.style.transform = `translate3d(${(top - y) * 0.16}px, 0, 0)`;
  };

  // The motion glides toward the scroll position, so a clicky mouse wheel still looks smooth.
  const frame = (t) => {
    const gap = window.scrollY - y;
    const step = 1 - Math.exp(-Math.min(t - last, 50) / 70);
    last = t;
    y = still.matches || Math.abs(gap) < 0.4 || Math.abs(gap) > vh * 2 ? window.scrollY : y + gap * step;
    draw();
    running = y !== window.scrollY;
    if (running) requestAnimationFrame(frame);
  };
  const queue = () => {
    if (running) return;
    running = true;
    last = performance.now();
    requestAnimationFrame(frame);
  };
  window.addEventListener("scroll", queue, { passive: true });
  const remeasure = () => { measure(); queue(); };
  window.addEventListener("resize", remeasure);
  new ResizeObserver(remeasure).observe(document.querySelector("main"));
  measure();
  draw();

  // Clips download about a screen early, but only play while you can see them.
  const clips = document.querySelectorAll(".sport video");
  if (!still.matches) {
    const early = new IntersectionObserver((entries) => {
      for (const { target: v, isIntersecting } of entries) {
        if (!isIntersecting) continue;
        early.unobserve(v);
        load(v);
      }
    }, { rootMargin: "1400px 0px" });
    const play = new IntersectionObserver((entries) => {
      for (const { target: v, isIntersecting } of entries) {
        if (isIntersecting) v.play().catch(() => {});
        else v.pause();
      }
    });
    clips.forEach((v) => { early.observe(v); play.observe(v); });
  }

  const seen = new IntersectionObserver((entries) => {
    for (const e of entries) if (e.isIntersecting) { e.target.classList.add(e.target.id === "flight" ? "go" : "in"); seen.unobserve(e.target); }
  }, { threshold: 0.12 });
  document.querySelectorAll(".opener h2, .night h2, .big-say, .ledger, .result, .band, .clip").forEach((el) => { el.classList.add("rise"); seen.observe(el); });
  seen.observe(document.querySelector("#flight"));
}
