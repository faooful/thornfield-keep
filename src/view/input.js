// Mouse, touch and keys. Clicking picks, dragging looks around; holding a key never repeats an action.
(function (UK) {
  'use strict';

  UK.bindInput = (game) => {
    const field = document.getElementById('field'), held = new Set(), touches = new Map();
    let drag = null, pinch = 0;

    const hoverAt = (x, y) => {
      const p = game.view.camera.pick(x, y);
      game.hover = { x: p.x, y: p.y, tx: Math.floor(p.x), ty: Math.floor(p.y), cx: x, cy: y };
    };
    field.addEventListener('pointermove', (e) => {
      if (touches.has(e.pointerId)) touches.set(e.pointerId, [e.clientX, e.clientY]);
      if (touches.size === 2) {
        const [a, b] = [...touches.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]);
        if (pinch && Math.abs(d - pinch) > 60) { game.view.camera.zoom(d > pinch ? 1 : -1); pinch = d; }
        drag = null;
        return;
      }
      hoverAt(e.clientX, e.clientY);
      if (!drag) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      if (!drag.moved && Math.hypot(dx, dy) < 6) return;
      drag.moved = true;
      const k = game.view.camera.dpr / game.view.camera.scale;
      game.view.camera.pan(-(e.clientX - drag.lx) * k, -(e.clientY - drag.ly) * k);
      drag.lx = e.clientX; drag.ly = e.clientY;
    });
    field.addEventListener('pointerdown', (e) => {
      field.setPointerCapture(e.pointerId);
      if (e.pointerType === 'touch') { touches.set(e.pointerId, [e.clientX, e.clientY]); if (touches.size === 2) { const [a, b] = [...touches.values()]; pinch = Math.hypot(a[0] - b[0], a[1] - b[1]); } }
      hoverAt(e.clientX, e.clientY);
      drag = { x: e.clientX, y: e.clientY, lx: e.clientX, ly: e.clientY, moved: false, button: e.button };
    });
    const up = (e) => {
      touches.delete(e.pointerId);
      const d = drag; drag = null;
      if (!d || d.moved || game.mode !== 'play') return;
      if (d.button === 2) { game.choose(null); game.select(null); return; }
      if (d.button === 0) game.click(e.shiftKey);
    };
    field.addEventListener('pointerup', up);
    field.addEventListener('pointercancel', (e) => { touches.delete(e.pointerId); drag = null; });
    field.addEventListener('pointerleave', () => { if (!drag) game.hover = null; });
    field.addEventListener('contextmenu', (e) => e.preventDefault());
    let wheel = 0;
    field.addEventListener('wheel', (e) => {
      e.preventDefault();
      wheel += e.deltaY;
      if (Math.abs(wheel) < 60) return;
      const c = game.view.camera;
      c.zoom(wheel < 0 ? 1 : -1, e.clientX * c.dpr, e.clientY * c.dpr); wheel = 0;
    }, { passive: false });

    const pans = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1], a: [-1, 0], d: [1, 0], w: [0, -1], s: [0, 1] };
    addEventListener('keydown', (e) => {
      if (e.metaKey || e.ctrlKey || e.altKey || !game.ready) return;
      const k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
      if (game.mode !== 'play') { if ((k === 'p' || k === 'Escape') && game.mode === 'paused' && !e.repeat) game.pause(false); return; }
      const onButton = document.activeElement && document.activeElement.tagName === 'BUTTON';
      if (pans[k]) { if (!(onButton && k.startsWith('Arrow'))) e.preventDefault(); held.add(k); return; }
      if (e.repeat) return;
      const tower = Object.keys(UK.TOWERS).find((t) => UK.TOWERS[t].key === k);
      if (tower) game.choose(game.placing === tower ? null : tower);
      else if (k === ' ') { if (onButton && document.activeElement.id !== 'horn') document.activeElement.blur(); e.preventDefault(); game.horn(); }
      else if (k === 'f') game.cycleSpeed();
      else if (k === 'p') game.pause();
      else if (k === 'Escape') { if (game.rally) game.setRally(false); else if (game.placing) game.choose(null); else if (game.selected) game.select(null); else game.pause(); }
      else if ('zxc'.includes(k) && k.length === 1) game.upgrade('zxc'.indexOf(k));
      else if (k === 't') game.nextAim();
      else if (k === 'r') game.setRally();
      else if (k === 'Delete' || k === 'Backspace') { e.preventDefault(); game.sell(); }
      else if (k === '+' || k === '=') game.view.camera.zoom(1);
      else if (k === '-') game.view.camera.zoom(-1);
    });
    addEventListener('keyup', (e) => held.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key));
    addEventListener('blur', () => held.clear());
    // called every frame
    return (dt) => {
      let x = 0, y = 0;
      for (const k of held) { x += pans[k][0]; y += pans[k][1]; }
      if (x || y) { game.view.camera.pan(x * 620 * dt, y * 620 * dt); if (game.hover) hoverAt(game.hover.cx, game.hover.cy); }
    };
  };
})(globalThis.UK = globalThis.UK || {});
