(() => {
  "use strict";
  const $ = (s, c) => (c || document).querySelector(s);
  const $$ = (s, c) => Array.from((c || document).querySelectorAll(s));

  /* ---------- Цели: Яндекс Метрика + dataLayer (для GTM) ----------
     Шаги квиза из кода лендинга недоступны (квиз — iframe на mrqz.me),
     поэтому quiz_step_1, quiz_step_2 и quiz_form_fill отправляет сам Марквиз:
     номер счётчика вписывается в панели квиза (Интеграции → Яндекс.Метрика). */
  const GOALS = {
    ctaClick: "quiz_button_click", // клик по кнопке «Получить предложение»
    step1: "quiz_step_1",          // прошёл 1 вопрос — настраивается в панели Марквиза
    step2: "quiz_step_2",          // прошёл 2 вопрос — настраивается в панели Марквиза
    formFill: "quiz_form_fill",    // заполнил форму квиза — настраивается в панели Марквиза
    submit: "quiz_submit"          // отправил квиз — по событию finished от iframe (ниже)
  };
  const goal = name => {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push({ event: name });
    if (typeof window.ym === "function" && window.YM_ID) window.ym(window.YM_ID, "reachGoal", name);
  };
  $$('a[href="#quiz"]').forEach(el => el.addEventListener("click", () => goal(GOALS.ctaClick)));

  /* ---------- Квиз Марквиз: переключение с заглушки, события и высота iframe ----------
     Впишите ID нового квиза в window.MARQUIZ_ID в index.html — заглушка скроется,
     а UTM-метки страницы автоматически пробросятся в URL квиза. */
  const quizFrame = $("#marquiz");
  const quizStub = $("#quizStub");
  const QUIZ_ID = typeof window.MARQUIZ_ID === "string" ? window.MARQUIZ_ID.trim() : "";
  if (quizFrame && QUIZ_ID) {
    if (quizStub) quizStub.hidden = true;
    quizFrame.hidden = false;
    quizFrame.src = "https://mrqz.me/" + encodeURIComponent(QUIZ_ID) + location.search;
    addEventListener("message", e => {
      if (e.origin !== "https://mrqz.me") return;
      let d = e.data;
      if (typeof d === "string") { try { d = JSON.parse(d); } catch { return; } }
      if (!d || d.id !== QUIZ_ID) return;
      if (d.action === "finished") goal(GOALS.submit);
      if (d.action === "setHeight" && d.height) {
        quizFrame.style.height = Math.min(Math.max(d.height, 360), 1200) + "px";
      }
    });
  }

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

  /* ---------- Видео: само стартует без звука, когда блок на экране; на телефоне лёгкая версия ---------- */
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
