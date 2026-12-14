import { useState, useRef, useLayoutEffect } from 'react';

import { quietMotion } from '../../browser/motion.js';

// Позиция выражена в шагах между центрами карт. React получает только
// выбранный индекс. Кадры движения не требуют нового рендера компонентов.
export function useCardTrack(start, count) {
  const ref = useRef(null),
    dragging = useRef(false),
    controller = useRef(null);
  const [index, setIndex] = useState(start);
  const initial = useRef(start);
  useLayoutEffect(() => {
    const row = ref.current,
      track = row.firstElementChild;
    const buttons = Array.from(track.children, (slot) => slot.firstElementChild);
    const clamp = (n) => Math.min(count - 1, Math.max(0, n));
    let active = initial.current,
      position = active,
      pitch = 0,
      center = 0,
      frame = 0,
      gesture = null,
      block = false;
    function paint() {
      track.style.transform = 'translate3d(' + (center - position * pitch) + 'px,0,0)';
      for (let i = 0; i < count; i++) {
        const el = buttons[i],
          d = i - position,
          a = Math.abs(d);
        if (a >= 2.76) {
          if (el.style.visibility !== 'hidden') el.style.visibility = 'hidden';
          continue;
        }
        const size = 1 - 0.18 * Math.min(1, a) - 0.14 * Math.min(1, Math.max(0, a - 1));
        const shift = -Math.sign(d) * 16 * Math.min(1.6, Math.max(0, a - 1));
        el.style.visibility = 'visible';
        el.style.opacity = Math.min(1, (2.76 - a) / 0.76);
        el.style.transform = 'translate3d(' + shift + '%,0,0) scale(' + size + ')';
        el.lastElementChild.style.opacity = Math.max(0, 1 - a);
      }
    }
    function stop() {
      cancelAnimationFrame(frame);
      frame = 0;
    }
    function measure() {
      stop();
      pitch = track.firstElementChild.getBoundingClientRect().width;
      center = (row.clientWidth - pitch) / 2;
      gesture = null;
      dragging.current = false;
      row.classList.remove('swiping');
      position = active;
      paint();
      row.classList.add('ready');
    }
    // Критическое затухание. Скорость берём из последних событий жеста.
    // Расчёт от времени, поэтому задержка кадра не удлиняет весь переход.
    function goTo(n, velocity = 0) {
      stop();
      active = clamp(n);
      setIndex(active);
      const from = position - active,
        omega = 21;
      if (quietMotion.matches || Math.abs(from) < 0.001) {
        position = active;
        paint();
        return;
      }
      const speed =
        Math.sign(-from) *
        Math.min(Math.max(0, Math.sign(-from) * velocity), omega * Math.abs(from));
      const begin = performance.now();
      function step() {
        const t = (performance.now() - begin) / 1000;
        const distance = (from + (speed + omega * from) * t) * Math.exp(-omega * t);
        if (Math.abs(distance) * pitch < 0.25 || t > 0.5) {
          position = active;
          frame = 0;
        } else {
          position = active + distance;
          frame = requestAnimationFrame(step);
        }
        paint();
      }
      frame = requestAnimationFrame(step);
    }
    function down(e) {
      if (!e.isPrimary || e.button !== 0 || gesture) return;
      block = false;
      // Получаем pointerup и за пределами ленты, сохраняя обычный клик.
      (e.target.closest('button') || row).setPointerCapture(e.pointerId);
      gesture = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        lastX: e.clientX,
        time: e.timeStamp,
        speed: 0,
      };
    }
    function move(e) {
      const g = gesture;
      if (!g || g.id !== e.pointerId || !pitch) return;
      const dx = e.clientX - g.x,
        dy = e.clientY - g.y;
      if (!dragging.current) {
        if (Math.max(Math.abs(dx), Math.abs(dy)) < 6) return;
        if (Math.abs(dy) > Math.abs(dx)) {
          gesture = null;
          block = true;
          return;
        }
        stop();
        g.base = position;
        dragging.current = true;
        block = true;
        row.setPointerCapture(g.id);
        row.classList.add('swiping');
      }
      const dt = e.timeStamp - g.time;
      if (dt > 0) {
        const v = (((g.lastX - e.clientX) / pitch) * 1000) / dt;
        g.speed = dt > 90 ? v : g.speed * 0.55 + v * 0.45;
        g.lastX = e.clientX;
        g.time = e.timeStamp;
      }
      const raw = g.base - dx / pitch,
        extra = raw - clamp(raw);
      position = clamp(raw) + extra / (3.5 + Math.abs(extra) * 5);
      if (!frame && !quietMotion.matches)
        frame = requestAnimationFrame(() => {
          frame = 0;
          paint();
        });
    }
    function end(e) {
      const g = gesture;
      if (!g || g.id !== e.pointerId) return;
      gesture = null;
      if (!dragging.current) return;
      dragging.current = false;
      row.classList.remove('swiping');
      if (e.type !== 'pointerup') {
        goTo(active);
        return;
      }
      const dx = g.x - e.clientX;
      const v = e.timeStamp - g.time > 85 ? 0 : Math.min(7, Math.max(-7, g.speed));
      const drift = position - g.base;
      let next = Math.round(position);
      if (Math.abs(dx) >= 20 && (Math.abs(drift) > 0.26 || Math.abs(v) > 1.05)) {
        const dir = Math.sign(Math.abs(v) > 1.05 ? v : dx);
        const near = Math.round(g.base);
        next = near + dir * Math.max(1, Math.round(dir * (position - near)));
      }
      goTo(next, v);
    }
    function captureLost(e) {
      if (!row.hasPointerCapture(e.pointerId)) end(e);
    }
    function preventTap(e) {
      if (block && e.detail) {
        e.preventDefault();
        e.stopPropagation();
        block = false;
      }
    }
    const events = {
      pointerdown: down,
      pointermove: move,
      pointerup: end,
      pointercancel: end,
      lostpointercapture: captureLost,
    };
    for (const [type, fn] of Object.entries(events)) row.addEventListener(type, fn);
    row.addEventListener('click', preventTap, true);
    controller.current = {
      scrollTo: goTo,
      scrollNext: () => goTo(active + 1),
      scrollPrev: () => goTo(active - 1),
      selectedScrollSnap: () => active,
    };
    const observer = new ResizeObserver(measure);
    observer.observe(row);
    observer.observe(track.firstElementChild);
    measure();
    return () => {
      stop();
      observer.disconnect();
      controller.current = null;
      for (const [type, fn] of Object.entries(events)) row.removeEventListener(type, fn);
      row.removeEventListener('click', preventTap, true);
    };
  }, [count]);
  return { ref, controller, index, dragging };
}
