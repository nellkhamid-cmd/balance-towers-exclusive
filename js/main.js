(() => {
  "use strict";
  const $ = (s, c) => (c || document).querySelector(s);
  const $$ = (s, c) => Array.from((c || document).querySelectorAll(s));

  const QUIZ_ID = "6b33ac075999e7000fca32a7";

  /* ---------- Цели Яндекс Метрики + dataLayer (для GTM) ----------
     1) Со стороны страницы отправляются:
        - quiz_button_click — клик по кнопке «Получить предложение»
        - quiz_submit       — отправка заявки в квизе (по postMessage finished от фрейма Marquiz)
     2) Внутренние цели квиза отправляет сам Marquiz в счётчик, указанный в панели квиза
        (Интеграции → Яндекс Метрика):
        - marquiz-form   — дошёл до экрана заполнения контактов (контакты в квизе)
        - marquiz-finish — отправил квиз (основная цель отправки квиза)
        - marquiz-start, marquiz-step1, marquiz-step2 — старт и вопросы квиза. */
  const GOALS = {
    ctaClick: "quiz_button_click",
    submit: "quiz_submit"
  };

  const goal = name => {
    if (!name) return;
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ event: name });
    if (typeof window.ym === "function" && window.YM_ID) {
      window.ym(window.YM_ID, "reachGoal", name);
    }
  };

  $$('a[href="#quiz"]').forEach(el => el.addEventListener("click", () => goal(GOALS.ctaClick)));

  /* ---------- Встроенный квиз Marquiz + запасной iframe ----------
     На хостинге квиз монтирует официальный виджет script.marquiz.ru/v2.js
     (пробрасывает UTM-метки, _ym_uid Метрики, cookies и referrer).
     При открытии из локальной папки (file://) или если скрипт заблокирован за 6 с —
     вставляем прямой iframe, чтобы квиз гарантированно открылся. */
  const frameBox = $("#quizFrame");
  const isFile = location.protocol === "file:";
  const mountFallbackIframe = () => {
    if (!frameBox || frameBox.classList.contains("is-ready")) return;
    Array.from(frameBox.children).forEach(n => {
      if (!n.classList.contains("quiz__wait")) n.remove();
    });
    const extra = isFile ? location.search : (location.search ? location.search + "&" : "?") + "href=" + encodeURIComponent(location.href);
    const src = "https://quiz.marquiz.ru/" + QUIZ_ID + (extra ? (extra.startsWith("?") ? extra : "?" + extra) : "") + (extra ? "&" : "?") + "mode=inline";
    frameBox.insertAdjacentHTML(
      "afterbegin",
      '<iframe class="quiz__marquiz" id="marquiz" src="' + src + '" title="Квиз: получите подборку топовых квартир за два вопроса" loading="lazy" allow="autoplay; clipboard-write"></iframe>'
    );
    frameBox.classList.add("is-ready");
  };

  if (frameBox) {
    if (isFile) {
      mountFallbackIframe();
    } else if ("MutationObserver" in window) {
      const checkReady = () => {
        if (frameBox.querySelector("iframe")) {
          frameBox.classList.add("is-ready");
          return true;
        }
        return false;
      };
      if (!checkReady()) {
        const mo = new MutationObserver(() => {
          if (checkReady()) mo.disconnect();
        });
        mo.observe(frameBox, { childList: true, subtree: true });
        setTimeout(() => {
          mo.disconnect();
          if (!frameBox.classList.contains("is-ready")) mountFallbackIframe();
        }, 6000);
      }
    }
  }

  /* ---------- События postMessage от фрейма Marquiz ---------- */
  let submitSent = false;
  addEventListener("message", e => {
    if (!/^https:\/\/(mrqz\.me|quiz\.marquiz\.ru)$/.test(e.origin)) return;
    let d = e.data;
    if (typeof d === "string") {
      try { d = JSON.parse(d); } catch { return; }
    }
    if (!d || d.id !== QUIZ_ID) return;
    if (d.action === "finished" && !submitSent) {
      submitSent = true;
      goal(GOALS.submit);
    }
    if (d.action === "setHeight" && d.height) {
      const fallbackIframe = $("#marquiz");
      if (fallbackIframe) {
        fallbackIframe.style.height = Math.min(Math.max(d.height, 360), 1200) + "px";
      }
    }
  });

  /* ---------- Мягкое появление при прокрутке ---------- */
  const items = $$("[data-fade]");
  items.forEach(el => {
    const sibs = Array.from(el.parentElement.children).filter(n => n.hasAttribute("data-fade"));
    el.style.setProperty("--d", Math.min(sibs.indexOf(el), 5));
  });
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(entries => entries.forEach(e => {
      if (!e.isIntersecting) return;
      e.target.classList.add("is-in");
      io.unobserve(e.target);
    }), { rootMargin: "0px 0px -8% 0px" });
    items.forEach(el => io.observe(el));
  } else {
    items.forEach(el => el.classList.add("is-in"));
  }

  /* ---------- Фиксированная шапка и мобильная плашка ---------- */
  const bar = $("#bar"), dock = $("#dock");
  const nav = () => {
    const past = $(".hero").getBoundingClientRect().bottom <= 64;
    bar.classList.toggle("is-on", past);
    bar.inert = !past;
    const show = $(".hero").getBoundingClientRect().bottom <= 0 && $("#quiz").getBoundingClientRect().top > innerHeight;
    dock.classList.toggle("is-on", show);
    dock.inert = !show;
  };
  addEventListener("scroll", nav, { passive: true });
  addEventListener("resize", nav);
  nav();

  /* ---------- Видео: автозапуск без звука рядом с экраном ---------- */
  const video = $("#video"), calm = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (video && !calm && "IntersectionObserver" in window) {
    video.muted = true;
    const load = () => {
      if (!video.src) {
        video.src = Math.min(innerWidth, innerHeight) < 800 ? video.dataset.srcSd : video.dataset.srcHd;
        video.preload = "auto";
      }
    };
    new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { load(); o.disconnect(); } }, { rootMargin: "100% 0px" }).observe(video);
    new IntersectionObserver(e => {
      if (e[0].isIntersecting) { load(); video.play().catch(() => {}); } else video.pause();
    }, { threshold: .25 }).observe(video);
  }
})();
