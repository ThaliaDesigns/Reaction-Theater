/* 应用主逻辑 */
(function (G) {
  'use strict';
  const CHEM = G.CHEM;
  const UI = G.UI;

  const S = {
    selected: [],
    conditions: new Set(['room']),
    category: 'all',
    query: '',
    view: 'micro',
    reaction: null,
    anim: null,
    progress: 0,
    playing: false,
    speed: 1,
    hold: 0,
    labels: true
  };

  const cam = { yaw: 0.35, pitch: 0.13, dist: 7.2, target: [0, 0.05, 0] };
  let micro = null, macro = null;
  let dragging = false, lastX = 0, lastY = 0;
  let time = 0, last = 0;
  let fpsCount = 0, fpsTime = 0;
  let hoveredAtom = -1;
  let lastAtoms = [];
  let glCanvas = null;
  let labelCanvas = null, labelCtx = null;
  const atomTrails = [];

  function vsub(a, b) { return [a[0] - b[0], a[1] - b[1], a[2] - b[2]]; }
  function vadd(a, b) { return [a[0] + b[0], a[1] + b[1], a[2] + b[2]]; }
  function vmul(a, s) { return [a[0] * s, a[1] * s, a[2] * s]; }
  function vdot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
  function vcross(a, b) {
    return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  }
  function vnorm(a) {
    const l = Math.hypot(a[0], a[1], a[2]) || 1;
    return [a[0] / l, a[1] / l, a[2] / l];
  }

  function hideTip() {
    const tip = document.getElementById('atomTip');
    if (tip) tip.classList.remove('on');
    if (glCanvas) glCanvas.style.cursor = 'grab';
    hoveredAtom = -1;
  }

  function drawLabels() {
    if (!labelCtx || !labelCanvas) return;
    const w = labelCanvas.clientWidth, h = labelCanvas.clientHeight;
    if (!w || !h) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const pw = Math.floor(w * dpr), ph = Math.floor(h * dpr);
    if (labelCanvas.width !== pw || labelCanvas.height !== ph) {
      labelCanvas.width = pw;
      labelCanvas.height = ph;
    }
    labelCtx.setTransform(dpr, 0, 0, dpr, 0, 0);
    labelCtx.clearRect(0, 0, w, h);
    if (S.view !== 'micro' || !S.labels || !lastAtoms.length || lastAtoms.length > 22) return;
    const c = camera();
    const ww = vnorm(vsub(c.target, c.pos));
    const uu = vnorm(vcross(ww, [0, 1, 0]));
    const vv = vcross(uu, ww);
    const aspect = w / h, focal = 1.65;
    const migrating = !!(S.anim && S.progress > 0.28 && S.progress < 0.84);
    if (!migrating) atomTrails.length = 0;
    labelCtx.font = '600 9.5px "Inter","Noto Sans SC",sans-serif';
    labelCtx.textAlign = 'center';
    labelCtx.textBaseline = 'middle';
    for (let i = 0; i < lastAtoms.length; i++) {
      const a = lastAtoms[i];
      if (!a || a.r < 0.12) continue;
      const rel = vsub(a.p, c.pos);
      const z = vdot(rel, ww);
      if (z < 1.2) continue;
      const x = vdot(rel, uu) / z, y = vdot(rel, vv) / z;
      const sx = (x * focal / aspect * 0.5 + 0.5) * w;
      const sy = (1 - (y * focal * 0.5 + 0.5)) * h;
      const rpx = (a.r / z) * focal * (h * 0.5);
      if (rpx < 7 || sx < -30 || sx > w + 30 || sy < -20 || sy > h + 20) continue;

      // 运动拖尾（只在原子迁移阶段显示）
      if (migrating) {
        let tr = atomTrails[i];
        if (!tr) { tr = atomTrails[i] = []; }
        const last = tr[tr.length - 1];
        if (!last || Math.hypot(sx - last[0], sy - last[1]) > 1.2) {
          tr.push([sx, sy]);
          if (tr.length > 7) tr.shift();
        }
        if (tr.length > 1) {
          const c = a.color;
          for (let j = 1; j < tr.length; j++) {
            const al = 0.028 * j;
            labelCtx.strokeStyle = 'rgba(' + Math.round(c[0] * 255) + ',' + Math.round(c[1] * 255) + ',' + Math.round(c[2] * 255) + ',' + al.toFixed(3) + ')';
            labelCtx.lineWidth = Math.max(1, rpx * 0.24);
            labelCtx.beginPath();
            labelCtx.moveTo(tr[j - 1][0], tr[j - 1][1]);
            labelCtx.lineTo(tr[j][0], tr[j][1]);
            labelCtx.stroke();
          }
        }
      }

      const label = a.el;
      labelCtx.font = '600 9px "Inter","Noto Sans SC",sans-serif';
      const tw = labelCtx.measureText(label).width;
      const bw = tw + 8, bh = 13;
      const bx = sx - bw / 2, by = sy - rpx - 7 - bh;
      labelCtx.beginPath();
      if (labelCtx.roundRect) labelCtx.roundRect(bx, by, bw, bh, 4);
      else labelCtx.rect(bx, by, bw, bh);
      labelCtx.fillStyle = 'rgba(4, 10, 19, 0.72)';
      labelCtx.fill();
      labelCtx.lineWidth = 1;
      labelCtx.strokeStyle = 'rgba(110, 200, 255, 0.28)';
      labelCtx.stroke();
      labelCtx.fillStyle = 'rgba(200, 235, 255, 0.95)';
      labelCtx.fillText(label, sx, by + bh / 2 + 0.5);
    }
  }

  function updateHover(e) {
    if (S.view !== 'micro' || !lastAtoms.length || dragging) { hideTip(); return; }
    const rect = glCanvas.getBoundingClientRect();
    const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    const ny = 1 - ((e.clientY - rect.top) / rect.height) * 2;
    const c = camera();
    const ww = vnorm(vsub(c.target, c.pos));
    const uu = vnorm(vcross(ww, [0, 1, 0]));
    const vv = vcross(uu, ww);
    const aspect = rect.width / rect.height;
    const rd = vnorm(vadd(vadd(vmul(uu, nx * aspect), vmul(vv, ny)), vmul(ww, 1.65)));
    let best = -1, bestT = 1e9;
    for (let i = 0; i < lastAtoms.length; i++) {
      const a = lastAtoms[i];
      if (a.r < 0.08) continue;
      const oc = vsub(c.pos, a.p);
      const b = vdot(oc, rd);
      const cc = vdot(oc, oc) - a.r * a.r;
      const disc = b * b - cc;
      if (disc > 0) {
        const t = -b - Math.sqrt(disc);
        if (t > 0.05 && t < bestT) { bestT = t; best = i; }
      }
    }
    hoveredAtom = best;
    const tip = document.getElementById('atomTip');
    if (!tip) return;
    if (best < 0) {
      tip.classList.remove('on');
      glCanvas.style.cursor = 'grab';
      return;
    }
    const atom = lastAtoms[best];
    const el = CHEM.ELEMENTS[atom.el] || { name: atom.el, z: '—' };
    tip.innerHTML = '<b>' + el.name + '</b>' + atom.el + '<span> · 原子序数 ' + el.z + '</span>';
    const stage = document.getElementById('stage');
    const sr = stage.getBoundingClientRect();
    let x = e.clientX - sr.left + 16;
    let y = e.clientY - sr.top + 16;
    tip.classList.add('on');
    const tr = tip.getBoundingClientRect();
    if (x + tr.width > sr.width - 8) x = e.clientX - sr.left - tr.width - 12;
    if (y + tr.height > sr.height - 8) y = e.clientY - sr.top - tr.height - 12;
    tip.style.left = Math.max(8, x) + 'px';
    tip.style.top = Math.max(8, y) + 'px';
    glCanvas.style.cursor = 'pointer';
  }

  function rotY(p, ry) {
    const c = Math.cos(ry), s = Math.sin(ry);
    return [p[0] * c + p[2] * s, p[1], -p[0] * s + p[2] * c];
  }
  function rotX(p, rx) {
    const c = Math.cos(rx), s = Math.sin(rx);
    return [p[0], p[1] * c - p[2] * s, p[1] * s + p[2] * c];
  }

  const idleGeo = CHEM.getGeometry('H2O');
  function idleSample(t) {
    const ry = t * 0.5, rx = Math.sin(t * 0.33) * 0.25;
    const atoms = idleGeo.atoms.map(a => {
      const el = CHEM.ELEMENTS[a[0]];
      const S = 1.25;
      let p = rotY(rotX([a[1] * S, a[2] * S, a[3] * S], rx), ry);
      p = [p[0], p[1] + Math.sin(t * 0.9) * 0.06, p[2]];
      return { el: a[0], p: p, r: el.r * 0.78, color: el.color, glow: 0.05 + 0.04 * Math.sin(t * 2) };
    });
    const bonds = idleGeo.bonds.map(([i, j]) => ({
      a: atoms[i].p, b: atoms[j].p, r: 0.085,
      color: [0.62, 0.68, 0.78], alpha: 0.85, glow: 0
    }));
    return { atoms: atoms, bonds: bonds, pulse: 0 };
  }

  function camera() {
    const cp = [
      Math.sin(cam.yaw) * Math.cos(cam.pitch) * cam.dist,
      Math.sin(cam.pitch) * cam.dist + 0.15,
      Math.cos(cam.yaw) * Math.cos(cam.pitch) * cam.dist
    ];
    return { pos: cp, target: cam.target };
  }

  function resetReaction() {
    S.reaction = null;
    S.anim = null;
    S.progress = 0;
    S.playing = false;
    S.hold = 0;
    UI.setPlaying(false);
    document.getElementById('stage').classList.remove('playing');
    UI.setHint(true);
    UI.setProgress(0);
    UI.clearResult();
    UI.setMeta('', false);
    UI.setStatus('就绪');
    if (macro) macro.setEffects({ liquid: 0.55, bubbles: 0, precipitate: null, flame: null, smoke: 0, steam: 0, glow: 0, dissolve: 0, electric: false, solution: null }, false);
  }

  function doReact(options) {
    const preview = options && options.preview === true;
    if (!preview && G.ReactionDuel && !G.ReactionDuel.beforeExperiment()) return;
    if (!S.selected.length) {
      UI.showError('请先从左侧物质库选择一种或两种物质。');
      UI.setStatus('请选择物质', 'error');
      return;
    }
    const res = CHEM.react(S.selected, Array.from(S.conditions));
    if (!preview && G.ReactionDuel) G.ReactionDuel.submitExperiment({
      reactants: S.selected.slice(), conditions: Array.from(S.conditions)
    });
    if (!res.ok) {
      UI.showError(res.reason);
      UI.flashConditions(res.missing);
      UI.setStatus('没有发生反应', 'error');
      S.reaction = null;
      S.anim = null;
      S.playing = false;
      UI.setPlaying(false);
      document.getElementById('stage').classList.remove('playing');
      UI.setHint(false);
      UI.setMeta('', false);
      return;
    }

    S.reaction = res;
    S.anim = new G.ReactionAnimation(res, { maxAtoms: 32, maxBonds: 48 });
    S.progress = 0;
    S.playing = true;
    S.hold = 0;
    cam.yaw = 0.35; cam.pitch = 0.13; cam.dist = 8.2;

    UI.showResult(res);
    UI.setHint(false);
    UI.setPlaying(true);
    UI.setProgress(0);
    UI.setStatus('正在反应', 'working');
    UI.setMeta(S.view === 'micro' ? '微观 · 原子重排' : '宏观 · 实验现象', true);

    if (macro) macro.setEffects(res.effects, false);
    if (S.view === 'macro' && macro) macro.draw();
  }

  function setView(v) {
    S.view = v;
    const stage = document.getElementById('stage');
    stage.classList.toggle('macro', v === 'macro');
    Array.from(document.querySelectorAll('#viewTabs button')).forEach(b =>
      b.classList.toggle('active', b.dataset.view === v));
    UI.setMeta(S.reaction ? (v === 'micro' ? '微观 · 原子重排' : '宏观 · 实验现象') : '', !!S.reaction);
    if (v !== 'micro') { atomTrails.length = 0; hideTip(); }
    if (v === 'macro' && macro) macro.draw();
  }

  function togglePlay() {
    if (!S.anim) return;
    if (S.progress >= 1) { S.progress = 0; S.hold = 0; }
    S.playing = !S.playing;
    UI.setPlaying(S.playing);
  }

  // Keep the experiment's existing renderer and chemistry UI as the answer
  // surface. Room messages never replace the chemistry engine or animation.
  function clearSelectionFilter() {
    S.category = 'all';
    S.query = '';
    const input = document.getElementById('search');
    if (input) input.value = '';
    document.querySelectorAll('#catTabs button').forEach(button => {
      button.classList.toggle('active', button.dataset.cat === 'all');
    });
  }

  G.ReactionLab = Object.freeze({
    getSelection() {
      return {reactants: S.selected.slice(), conditions: Array.from(S.conditions)};
    },
    resetForChallenge() {
      S.selected = [];
      S.conditions = new Set(['room']);
      clearSelectionFilter();
      UI.renderList(); UI.renderTray(); UI.syncConditions();
      resetReaction();
    },
    playReaction(reactants, conditions) {
      if (!Array.isArray(reactants) || !Array.isArray(conditions)) return;
      S.selected = Array.from(new Set(reactants)).filter(id => CHEM.getSpecies(id)).slice(0, 2);
      const knownConditions = new Set(CHEM.CONDITIONS.map(condition => condition.id));
      S.conditions = new Set(['room', ...conditions.filter(id => knownConditions.has(id))]);
      clearSelectionFilter();
      UI.renderList(); UI.renderTray(); UI.syncConditions();
      doReact({preview: true});
    }
  });

  function init() {
    try {
      const glCanvas = document.getElementById('gl');
      const macroCanvas = document.getElementById('macro');
      micro = new G.MicroRenderer(glCanvas);
      macro = new G.MacroRenderer(macroCanvas);
    } catch (err) {
      showFatal(err && err.message ? err.message : String(err));
      return;
    }

    UI.init(S, {
      onSelect: function (id) {
        const i = S.selected.indexOf(id);
        if (i >= 0) S.selected.splice(i, 1);
        else if (S.selected.length >= 2) {
          UI.setStatus('最多选择两种物质', 'error');
          return;
        } else S.selected.push(id);
        UI.renderList();
        UI.renderTray();
        resetReaction();
      },
      onClear: function () {
        S.selected.length = 0;
        UI.renderList();
        UI.renderTray();
        resetReaction();
      },
      onToggleCondition: function (id) {
        if (id === 'room') return;
        if (S.conditions.has(id)) S.conditions.delete(id);
        else S.conditions.add(id);
        UI.syncConditions();
      },
      onReact: doReact,
      onView: setView,
      onPlay: togglePlay,
      onSpeed: function (v) {
        S.speed = v;
        Array.from(document.querySelectorAll('#speedBtns button')).forEach(b =>
          b.classList.toggle('active', parseFloat(b.dataset.speed) === v));
      },
      onScrub: function (p) {
        if (!S.anim) return;
        S.progress = p;
        S.playing = false;
        S.hold = 0;
        UI.setPlaying(false);
        UI.setProgress(p);
      }
    });

    glCanvas = document.getElementById('gl');
    glCanvas.style.cursor = 'grab';
    labelCanvas = document.getElementById('labels');
    labelCtx = labelCanvas ? labelCanvas.getContext('2d') : null;
    const labelBtn = document.getElementById('labelBtn');
    if (labelBtn) {
      labelBtn.addEventListener('click', () => {
        S.labels = !S.labels;
        labelBtn.classList.toggle('on', S.labels);
      });
    }
    glCanvas.addEventListener('pointerdown', e => {
      dragging = true; lastX = e.clientX; lastY = e.clientY;
      hideTip();
      glCanvas.style.cursor = 'grabbing';
      glCanvas.setPointerCapture(e.pointerId);
    });
    glCanvas.addEventListener('pointermove', e => {
      if (dragging) {
        const dx = e.clientX - lastX, dy = e.clientY - lastY;
        lastX = e.clientX; lastY = e.clientY;
        cam.yaw -= dx * 0.006;
        cam.pitch = Math.max(-0.45, Math.min(1.05, cam.pitch + dy * 0.005));
        return;
      }
      updateHover(e);
    });
    glCanvas.addEventListener('pointerup', e => {
      dragging = false;
      glCanvas.style.cursor = 'grab';
      try { glCanvas.releasePointerCapture(e.pointerId); } catch (_) {}
      updateHover(e);
    });
    glCanvas.addEventListener('pointerleave', () => { if (!dragging) hideTip(); });
    glCanvas.addEventListener('pointercancel', () => { dragging = false; hideTip(); });
    glCanvas.addEventListener('wheel', e => {
      e.preventDefault();
      cam.dist = Math.max(5.2, Math.min(16, cam.dist * Math.exp(e.deltaY * 0.0012)));
    }, { passive: false });

    macro.setEffects({ liquid: 0.55, bubbles: 0, precipitate: null, flame: null, smoke: 0, steam: 0, glow: 0, dissolve: 0, electric: false, solution: null }, false);
    setView('micro');
    resetReaction();

    // 演示链接：?r=H2,O2&c=ignite&view=macro&p=0.6
    const params = new URLSearchParams(location.search);
    if (params.get('debug')) {
      const hud = document.getElementById('debugHud');
      if (hud) hud.style.display = 'block';
    }
    const rParam = params.get('r');
    if (rParam) {
      S.selected = rParam.split(',').map(s => s.trim()).filter(id => CHEM.getSpecies(id));
      const cParam = params.get('c');
      if (cParam) cParam.split(',').forEach(x => { x = x.trim(); if (x && x !== 'room') S.conditions.add(x); });
      UI.renderList();
      UI.renderTray();
      UI.syncConditions();
      doReact();
      if (params.get('view') === 'macro') setView('macro');
      if (params.get('warm')) {
        macro.draw();
        for (let i = 0; i < 180; i++) macro.update(0.05);
        if (S.view === 'macro') macro.draw();
      }
      const p = parseFloat(params.get('p'));
      if (!isNaN(p) && S.anim) {
        S.progress = Math.max(0, Math.min(1, p));
        S.playing = false;
        UI.setPlaying(false);
        UI.setProgress(S.progress);
      }
    }

    last = performance.now();
    requestAnimationFrame(loop);
  }

  function loop(now) {
    const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
    last = now;
    time += dt;

    if (S.anim && S.playing) {
      S.progress += dt * S.speed / S.anim.duration;
      if (S.progress >= 1) {
        S.progress = 1;
        S.hold += dt;
        if (S.hold > 1.2) { S.progress = 0; S.hold = 0; }
      }
      UI.setProgress(S.progress);
    }

    if (S.view === 'micro') {
      if (!S.anim && !dragging) cam.yaw += dt * 0.10;
      let sample;
      if (S.anim) sample = S.anim.sample(S.progress);
      else sample = idleSample(time);
      lastAtoms = sample.atoms;
      micro.setScene(sample.atoms, sample.bonds);
      micro.render(camera(), time, sample.pulse, hoveredAtom);
      drawLabels();
    } else {
      if (hoveredAtom >= 0) hideTip();
      drawLabels();
      macro.update(dt);
      macro.draw();
    }

    fpsCount++;
    fpsTime += dt;
    if (fpsTime > 0.5) {
      UI.setFps(Math.round(fpsCount / fpsTime));
      fpsCount = 0; fpsTime = 0;
    }

    const dbg = document.getElementById('debug');
    if (dbg && macro) {
      const g = macro.geom();
      const surface = g.baseY - (g.h - 30) * macro.liquidLevel;
      const info = {
        atoms: S.anim ? S.anim.atoms.length : 0,
        bonds: S.anim ? S.anim.rBonds.length + S.anim.pBonds.length : 0,
        view: S.view,
        progress: +S.progress.toFixed(2),
        bubbles: macro.bubbles.length,
        precip: macro.precip.length,
        amount: macro.precipAmount,
        level: +macro.liquidLevel.toFixed(2),
        surface: Math.round(surface),
        firstY: macro.precip.length ? Math.round(macro.precip[0].y) : 0,
        baseY: Math.round(g.baseY),
        t: +macro.t.toFixed(1)
      };
      const s = JSON.stringify(info);
      dbg.textContent = s;
      const hud = document.getElementById('debugHud');
      if (hud) hud.textContent = s;
    }

    requestAnimationFrame(loop);
  }

  function showFatal(msg) {
    const el = document.getElementById('errorOverlay');
    const txt = document.getElementById('errorText');
    if (txt) txt.textContent = msg || '未知错误';
    if (el) el.classList.add('on');
  }

  window.addEventListener('error', function (e) {
    if (!document.getElementById('errorOverlay').classList.contains('on')) {
      console.error(e.error || e.message);
    }
  });

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(typeof window !== 'undefined' ? window : globalThis);
