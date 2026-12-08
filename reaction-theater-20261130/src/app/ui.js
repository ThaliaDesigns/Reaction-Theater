/* 界面层 */
(function (G) {
  'use strict';
  const UI = {};
  const CATS = [
    { id: 'all', label: '全部' },
    { id: 'element', label: '单质' },
    { id: 'oxide', label: '氧化物' },
    { id: 'acid', label: '酸' },
    { id: 'base', label: '碱' },
    { id: 'salt', label: '盐' },
    { id: 'organic', label: '有机物' },
    { id: 'other', label: '其他' }
  ];
  const STATE_LABEL = { g: '气', l: '液', s: '固', aq: '溶' };
  const TYPE_LABEL = {
    combustion: '燃烧反应', displacement: '置换反应', metathesis: '复分解反应',
    neutralization: '中和反应', decomposition: '分解反应', synthesis: '化合反应', reaction: '化学反应'
  };

  let S, CB, els = {};

  UI.init = function (state, callbacks) {
    S = state; CB = callbacks;
    els = {
      list: document.getElementById('speciesList'),
      tabs: document.getElementById('catTabs'),
      search: document.getElementById('search'),
      count: document.getElementById('speciesCount'),
      tray: document.getElementById('trayItems'),
      selCount: document.getElementById('selCount'),
      clear: document.getElementById('clearBtn'),
      conditions: document.getElementById('conditions'),
      condCount: document.getElementById('condCount'),
      react: document.getElementById('reactBtn'),
      result: document.getElementById('result'),
      status: document.getElementById('status'),
      fps: document.getElementById('fps'),
      hint: document.getElementById('stageHint'),
      meta: document.getElementById('stageMeta'),
      stage: document.getElementById('stage'),
      play: document.getElementById('playBtn'),
      scrub: document.getElementById('scrub'),
      speed: document.getElementById('speedBtns'),
      view: document.getElementById('viewTabs')
    };

    els.tabs.innerHTML = CATS.map(c =>
      '<button type="button" data-cat="' + c.id + '"' + (c.id === S.category ? ' class="active"' : '') + '>' + c.label + '</button>'
    ).join('');

    els.conditions.innerHTML = G.CHEM.CONDITIONS.map(c =>
      '<button type="button" class="cond" data-cond="' + c.id + '"><span class="ico">' + c.icon + '</span>' + c.label + '</button>'
    ).join('');

    els.tabs.addEventListener('click', e => {
      const b = e.target.closest('button[data-cat]');
      if (!b) return;
      S.category = b.dataset.cat;
      Array.from(els.tabs.children).forEach(x => x.classList.toggle('active', x === b));
      UI.renderList();
    });

    els.search.addEventListener('input', () => {
      S.query = els.search.value.trim().toLowerCase();
      UI.renderList();
    });

    els.list.addEventListener('click', e => {
      const b = e.target.closest('.species');
      if (!b) return;
      CB.onSelect(b.dataset.id);
    });

    els.tray.addEventListener('click', e => {
      const chip = e.target.closest('.chip');
      if (!chip) return;
      CB.onSelect(chip.dataset.id);
    });

    els.clear.addEventListener('click', () => CB.onClear());

    els.conditions.addEventListener('click', e => {
      const b = e.target.closest('.cond');
      if (!b) return;
      CB.onToggleCondition(b.dataset.cond);
    });

    els.react.addEventListener('click', () => CB.onReact());

    els.view.addEventListener('click', e => {
      const b = e.target.closest('button[data-view]');
      if (!b) return;
      CB.onView(b.dataset.view);
    });

    els.play.addEventListener('click', () => CB.onPlay());

    els.scrub.addEventListener('input', () => CB.onScrub(parseInt(els.scrub.value, 10) / 1000));

    els.speed.addEventListener('click', e => {
      const b = e.target.closest('button[data-speed]');
      if (!b) return;
      CB.onSpeed(parseFloat(b.dataset.speed));
    });

    els.result.addEventListener('click', e => {
      if (e.target.closest('.equation')) {
        const text = els.result.dataset.eq;
        if (text && navigator.clipboard) {
          navigator.clipboard.writeText(text)
            .then(() => UI.setStatus('已复制方程式'))
            .catch(() => UI.setStatus('复制失败，请手动选择'));
        }
      }
    });

    UI.syncConditions();
    UI.renderList();
    UI.renderTray();
  };

  UI.renderList = function () {
    const list = G.CHEM.speciesList();
    const q = S.query;
    const items = list.filter(sp => {
      if (S.category !== 'all' && sp.cat !== S.category) return false;
      if (!q) return true;
      return sp.name.toLowerCase().indexOf(q) >= 0 ||
        sp.formula.toLowerCase().indexOf(q) >= 0 ||
        sp.id.toLowerCase().indexOf(q) >= 0;
    });
    els.count.textContent = items.length + ' 种';
    if (!items.length) {
      els.list.innerHTML = '<div class="tray-empty" style="grid-column:1/-1;text-align:center;padding:30px 0">没有匹配的物质</div>';
      return;
    }
    els.list.innerHTML = items.map(sp => {
      const on = S.selected.indexOf(sp.id) >= 0;
      const col = 'rgb(' + sp.color.map(x => Math.round(x * 255)).join(',') + ')';
      return '<button type="button" class="species' + (on ? ' on' : '') + '" data-id="' + sp.id + '" title="' + sp.name + ' · ' + sp.formula + '">' +
        '<span class="sp-formula">' + G.CHEM.formulaHTML(sp.formula) + '</span>' +
        '<span class="sp-name">' + sp.name + '</span>' +
        '<span class="sp-dot" style="background:' + col + '"></span>' +
        '</button>';
    }).join('');
  };

  UI.renderTray = function () {
    els.selCount.textContent = S.selected.length + ' / 2';
    if (!S.selected.length) {
      els.tray.innerHTML = '<div class="tray-empty">点击上方物质加入反应</div>';
      return;
    }
    els.tray.innerHTML = S.selected.map(id => {
      const sp = G.CHEM.getSpecies(id);
      if (!sp) return '';
      return '<span class="chip" data-id="' + id + '">' + G.CHEM.formulaHTML(sp.formula) +
        '<span class="x">×</span></span>';
    }).join('');
  };

  UI.syncConditions = function () {
    const list = Array.from(els.conditions.children);
    list.forEach(b => {
      const id = b.dataset.cond;
      b.classList.toggle('on', S.conditions.has(id));
      if (id === 'room') b.title = '常温条件始终成立';
    });
    const labels = G.CHEM.CONDITIONS.filter(c => S.conditions.has(c.id)).map(c => c.label);
    els.condCount.textContent = labels.join(' · ') || '常温';
  };

  UI.flashConditions = function (ids) {
    if (!ids) return;
    Array.from(els.conditions.children).forEach(b => {
      if (ids.indexOf(b.dataset.cond) >= 0) {
        b.classList.remove('flash');
        void b.offsetWidth;
        b.classList.add('flash');
      }
    });
  };

  UI.showResult = function (res) {
    const type = TYPE_LABEL[res.type] || '化学反应';
    const source = res.source === 'curated' ? '精编反应库' : '规则引擎推导';
    const coeffText = res.coeffs.join(' : ');
    els.result.dataset.eq = res.equationText;
    els.result.innerHTML =
      '<div class="card equation-card">' +
        '<div class="card-label">化学方程式</div>' +
        '<div class="equation" title="点击复制">' + res.equationHTML + '</div>' +
        '<div class="eq-meta"><span>配平 ' + coeffText + '</span><span>' + source + ' · ' + type + '</span></div>' +
      '</div>' +
      '<div class="card">' +
        '<div class="card-label">实验现象</div>' +
        '<ul class="phenomena">' + res.phenomena.map(p => '<li>' + p + '</li>').join('') + '</ul>' +
      '</div>' +
      (res.note ? '<div class="card note-card"><div class="card-label">教学注解</div><p>' + res.note + '</p></div>' : '');
    els.result.scrollTop = 0;
  };

  UI.showError = function (reason) {
    els.result.dataset.eq = '';
    els.result.innerHTML =
      '<div class="card error-card">' +
        '<div class="card-label">没有发生反应</div>' +
        '<p>' + reason + '</p>' +
        '<div class="tip">提示：换一种物质，或尝试打开「点燃 / 加热 / 高温 / 催化剂」等条件。</div>' +
      '</div>';
  };

  UI.clearResult = function () {
    els.result.dataset.eq = '';
    els.result.innerHTML = '<div class="empty-result"><div class="empty-icon">◌</div><p>选择物质并设定条件后<br>这里会显示配平后的化学方程式、<br>实验现象与教学注解。</p></div>';
  };

  UI.setHint = function (show) {
    els.hint.classList.toggle('hide', !show);
    els.hint.classList.toggle('gone', !show);
  };

  UI.setPlaying = function (playing) {
    els.stage.classList.add('playing');
    els.play.classList.toggle('paused', !playing);
    els.play.innerHTML = playing
      ? '<svg viewBox="0 0 20 20" width="16" height="16"><rect x="5" y="4" width="3.4" height="12" rx="1" fill="currentColor"/><rect x="11.6" y="4" width="3.4" height="12" rx="1" fill="currentColor"/></svg>'
      : '<svg viewBox="0 0 20 20" width="16" height="16"><path d="M6 4 L15 10 L6 16 Z" fill="currentColor"/></svg>';
  };

  UI.setProgress = function (p) {
    const v = Math.round(p * 1000);
    if (document.activeElement !== els.scrub) els.scrub.value = v;
    const pct = (p * 100).toFixed(2) + '%';
    els.scrub.style.background =
      'linear-gradient(90deg, var(--accent) ' + pct + ', rgba(120,170,255,0.16) ' + pct + ')';
  };

  UI.setMeta = function (text, on) {
    els.meta.textContent = text;
    els.meta.classList.toggle('on', !!on);
  };

  UI.setStatus = function (text, kind) {
    els.status.innerHTML = '<span class="dot"></span>' + text;
    els.status.className = 'status' + (kind ? ' ' + kind : '');
  };

  UI.setFps = function (v) {
    els.fps.textContent = v + ' fps';
  };

  G.UI = UI;
})(typeof window !== 'undefined' ? window : globalThis);
