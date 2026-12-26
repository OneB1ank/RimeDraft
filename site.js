'use strict';

const one = (selector, root = document) => root.querySelector(selector);
const all = (selector, root = document) => [...root.querySelectorAll(selector)];
const toggle = one('#toggle');
const menu = one('#nav');
const isSmall = matchMedia('(max-width: 760px)');
const navLinks = all('a', menu);

function setMenu(isOpen) {
  toggle.setAttribute('aria-expanded', String(isOpen));
  toggle.setAttribute('aria-label', isOpen ? '关闭导航' : '打开导航');
}
function resizeMenu() {
  toggle.hidden = !isSmall.matches;
  setMenu(false);
}
resizeMenu();
isSmall.addEventListener('change', resizeMenu);
toggle.addEventListener('click', event => {
  const open = toggle.getAttribute('aria-expanded') !== 'true';
  setMenu(open);
  if (open && event.detail === 0) navLinks[0].focus();
});
document.addEventListener('click', event => {
  if (!toggle.contains(event.target)) setMenu(false);
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
    setMenu(false);
    toggle.focus();
  }
});
document.addEventListener('focusin', event => {
  if (!event.target.closest('.bar')) setMenu(false);
});

const sections = navLinks.map(link => one(link.hash));
function highlightSection() {
  const marker = one('.topbar').offsetHeight + 85;
  const atEnd = scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
  const index = atEnd ? sections.length - 1 : sections.findLastIndex(s => s.getBoundingClientRect().top <= marker);
  navLinks.forEach((link, i) => {
    if (i === index) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
}
addEventListener('scroll', highlightSection, { passive: true });
addEventListener('resize', highlightSection);

// The links still lead to readable sections and full-resolution images without JS.
const gallery = one('#preview');
const tabs = all('.tabs a');
const panels = tabs.map(tab => one(tab.hash));
const shots = all('.shot');
const viewer = one('#viewer');
const explain = one('#explain');
const canShow = typeof viewer.showModal === 'function';
const selectedShot = new Map();
one('.tabs').setAttribute('role', 'tablist');

function showShot(panel, shot) {
  selectedShot.set(panel, shot);
  all('.shot', panel).forEach(item => { item.hidden = item !== shot; });
  all('.switches a', panel).forEach(link => {
    link.setAttribute('aria-pressed', String(link.hash === '#' + shot.id));
  });
}
function showPanel(panel) {
  panels.forEach((item, index) => {
    const active = item === panel;
    tabs[index].tabIndex = active ? 0 : -1;
    tabs[index].setAttribute('aria-selected', String(active));
    item.hidden = !active;
  });
  showShot(panel, selectedShot.get(panel) || one('.shot', panel));
}
function setFragment(id) {
  history.replaceState(null, '', '#' + id);
}

tabs.forEach((tab, index) => {
  const panel = panels[index];
  tab.setAttribute('role', 'tab');
  tab.setAttribute('aria-controls', panel.id);
  panel.setAttribute('role', 'tabpanel');
  panel.tabIndex = 0;
  tab.addEventListener('click', event => {
    event.preventDefault();
    showPanel(panel);
    setFragment(panel.id);
  });
  tab.addEventListener('keydown', event => {
    const n = tabs.length;
    const dest = {ArrowLeft: (index - 1 + n) % n, ArrowRight: (index + 1) % n, Home: 0, End: n - 1, ' ': index}[event.key];
    if (dest === undefined) return;
    event.preventDefault();
    tabs[dest].focus({ preventScroll: true });
    tabs[dest].click();
  });
  all('.switches a', panel).forEach(link => {
    const shot = one(link.hash);
    link.setAttribute('role', 'button');
    link.setAttribute('aria-controls', shot.id);
    link.addEventListener('keydown', event => {
      if (event.key === ' ') {
        event.preventDefault();
        link.click();
      }
    });
    link.addEventListener('click', event => {
      event.preventDefault();
      showShot(panel, shot);
      setFragment(shot.id);
    });
  });
});

function reveal(id) {
  const target = document.getElementById(id);
  if (!target) return;
  if (target.matches('details')) target.open = true;
  const panel = target.closest('.scene');
  if (panel) {
    showPanel(panel);
    if (target.matches('.shot')) showShot(panel, target);
  }
  (panel ? gallery : target).scrollIntoView({ block: 'start' });
}

showPanel(panels[0]);
document.addEventListener('click', event => {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const link = event.target.closest('a[href^="#"]');
  if (!link) return;
  const target = document.getElementById(link.hash.slice(1));
  if (!target) return;
  if (target.matches('details')) target.open = true;
  if (target.matches('.scene, .shot, details')) {
    event.preventDefault();
    if (explain.open) explain.close();
    if (location.hash !== link.hash) history.pushState(null, '', link.hash);
    reveal(target.id);
  }
});
window.addEventListener('hashchange', () => reveal(location.hash.slice(1)));
if (location.hash) reveal(location.hash.slice(1));
highlightSection();

let slide = 0;
const viewport = one('.view-image');
const picture = one('#full-image');
const zoom = one('#zoom');
picture.addEventListener('load', () => { zoom.disabled = false; });
function setZoom(isZoomed, x = .5, y = .5) {
  viewport.classList.toggle('zoomed', isZoomed);
  zoom.setAttribute('aria-pressed', String(isZoomed));
  zoom.textContent = isZoomed ? '还原' : '放大';
  if (isZoomed) {
    picture.style.setProperty('--natural', picture.naturalWidth + 'px');
    viewport.scrollLeft = x * picture.clientWidth - viewport.clientWidth / 2;
    viewport.scrollTop = y * picture.clientHeight - viewport.clientHeight / 2;
  } else {
    viewport.scrollTo(0, 0);
  }
}
function zoomed() {
  return viewport.classList.contains('zoomed');
}
zoom.addEventListener('click', () => {
  // On a narrow display, start at the recommendation or the evidence column.
  const targets = {
    'shot-hud-third': [.26, .23],
    'shot-hud-four-detail': [.15, .23],
    'shot-overview': [.41, .43],
    'shot-guide': [.36, .44],
    'shot-base-links': [.88, .42],
    'shot-evidence': [.88, .53],
    'shot-formation': [.87, .68]
  };
  const shot = shots[slide];
  const focus = shot.classList.contains('fountain') ? [.5, .13] : [.5, .42];
  const [x, y] = viewport.clientWidth < 650 ? targets[shot.id] || focus : focus;
  setZoom(!zoomed(), x, y);
});
let drag;
picture.addEventListener('pointerdown', event => {
  drag = null;
  if (!zoomed() || event.pointerType !== 'mouse' || event.button !== 0) return;
  picture.setPointerCapture(event.pointerId);
  drag = { x: event.clientX, y: event.clientY, left: viewport.scrollLeft, top: viewport.scrollTop };
});
picture.addEventListener('pointermove', event => {
  if (!drag || !picture.hasPointerCapture(event.pointerId)) return;
  const x = drag.x - event.clientX;
  const y = drag.y - event.clientY;
  if (Math.abs(x) + Math.abs(y) > 4) {
    drag.moved = true;
    viewport.classList.add('dragging');
    viewport.scrollTo(drag.left + x, drag.top + y);
  }
});
picture.addEventListener('lostpointercapture', () => viewport.classList.remove('dragging'));
picture.addEventListener('click', event => {
  if (drag?.moved) return;
  const rect = picture.getBoundingClientRect();
  setZoom(!zoomed(), (event.clientX - rect.left) / rect.width, (event.clientY - rect.top) / rect.height);
});

function showSlide(index) {
  slide = (index + shots.length) % shots.length;
  setZoom(false);
  const shot = shots[slide];
  const original = one('img', shot);
  picture.src = original.src;
  picture.alt = original.alt;
  zoom.disabled = !picture.complete;
  one('#full').href = original.src;
  one('#view-title').textContent = one('a[aria-controls="' + shot.id + '"]').textContent;
  one('#view-caption').textContent = (slide + 1) + ' / ' + shots.length + '　' + one('figcaption span', shot).textContent;
}
function step(delta) {
  showSlide(slide + delta);
}
if (canShow) {
  shots.forEach((shot, index) => {
    const link = one('.enlarge', shot);
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', event => {
      if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      showSlide(index);
      viewer.showModal();
    });
  });
  one('.back', viewer).addEventListener('click', () => step(-1));
  one('.next', viewer).addEventListener('click', () => step(1));
  viewer.addEventListener('keydown', event => {
    if (event.key === 'ArrowRight') step(1);
    if (event.key === 'ArrowLeft') step(-1);
  });
  let start;
  viewer.addEventListener('touchstart', event => {
    start = event.touches.length === 1 ? event.touches[0] : null;
  }, { passive: true });
  viewer.addEventListener('touchend', event => {
    if (!start || zoomed() || window.visualViewport?.scale > 1) return;
    const dx = event.changedTouches[0].clientX - start.clientX;
    const dy = event.changedTouches[0].clientY - start.clientY;
    if (Math.abs(dx) > 55 && Math.abs(dx) > 2 * Math.abs(dy)) step(dx < 0 ? 1 : -1);
    start = null;
  }, { passive: true });
  for (const modal of [viewer, explain]) {
    one('.dismiss', modal).addEventListener('click', () => modal.close());
    modal.addEventListener('click', event => {
      if (event.target !== modal) return;
      const rect = modal.getBoundingClientRect();
      if (event.clientX < rect.left || event.clientX > rect.right ||
          event.clientY < rect.top || event.clientY > rect.bottom) modal.close();
    });
  }
}

// Patch 16.24, Ashe, round 3. The percentages are the HUD's smoothed single-augment rates.
const example = {
  veil: {
    rating: '避坑', games: '54,063', delta: '−4.4 点',
    reason: '施放大招后可以短暂免疫伤害。在这个版本的样本里，艾希选它的胜率比英雄整体低 4.4 个百分点。'
  },
  hourglass: {
    rating: '首选', games: '889,094', delta: '+17.4 点',
    reason: '搭配「缩小引擎」的双卡记录有 70,481 场，胜率 64.51%。三张强化同时持有时胜率为 77.53%，但只有 405 场，所以这里主要参考双卡表现。'
  },
  blades: {
    rating: '备选', games: '11,015', delta: '−2.1 点',
    reason: '放弃大招，换取技能急速和伤害等收益。选了这张牌后，联动查询会排除依赖大招的强化，例如「你摸不到」。'
  }
};
if (canShow) {
  all('.augment').forEach(card => {
    card.setAttribute('aria-haspopup', 'dialog');
    card.addEventListener('click', event => {
      event.preventDefault();
      const key = card.dataset.augment;
      const info = example[key];
      explain.dataset.key = key;
      one('.picked img', explain).src = one('img', card).src;
      one('#explain-title').textContent = one('strong', card).textContent;
      one('.picked span', explain).textContent = info.rating;
      const [rate, games, delta] = all('dd', explain);
      rate.textContent = one('.rate b', card).textContent;
      games.textContent = info.games;
      delta.textContent = info.delta;
      one('.reason', explain).textContent = info.reason;
      explain.showModal();
    });
  });
}

const copy = one('#copy');
copy.hidden = !navigator.clipboard?.writeText;
copy.addEventListener('click', async () => {
  const command = one('.command code');
  const notice = one('#copy-status');
  try {
    await navigator.clipboard.writeText(command.textContent);
    notice.textContent = '已复制校验命令。';
  } catch {
    const range = document.createRange();
    range.selectNodeContents(command);
    getSelection().removeAllRanges();
    getSelection().addRange(range);
    notice.textContent = '请复制已选中的命令。';
  }
});

// Keep the ordinary releases link usable when GitHub is down or rate-limited.
const repo = 'https://github.com/OneB1ank/RimeDraft';
const releaseNote = one('#release-note');
const asset = one('#asset');
// The preview is the exact Windows run used for the two HUD screenshots.
function showPreview() {
  if (Date.now() >= Date.parse('2026-12-31T15:27:38Z')) {
    releaseNote.textContent = '请在 GitHub 查看正式版。预览构建仅保留 5 天。';
    return;
  }
  asset.href = repo + '/actions/runs/51966512825';
  one('span', asset).textContent = '前往 GitHub 获取预览版';
  one('#tag').textContent = '预览版';
  releaseNote.textContent = '登录 GitHub 后，在 Artifacts 下下载 RimeDraft-windows-x64。此构建保留至 2026 年 12 月 31 日 15:27 UTC。';
  one('#first-step').textContent = '下载预览版压缩包，解压后找到 RimeDraft-Portable-0.2.0.exe。';
  one('#all-releases').href = repo + '/releases';
  one('#all-releases').firstChild.textContent = '正式发布页';
  one('#build-hash').hidden = false;
}
async function checkRelease() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    const response = await fetch('https://api.github.com/repos/OneB1ank/RimeDraft/releases?per_page=10', {
      credentials: 'omit', referrerPolicy: 'no-referrer', signal: controller.signal
    });
    if (!response.ok) return showPreview();
    const releases = await response.json();
    const release = releases.find(item => !item.draft && !item.prerelease);
    if (!release) {
      showPreview();
      return;
    }
    // Accept only final, versioned assets from the project repository.
    const version = /^v(\d+\.\d+\.\d+)$/.exec(release.tag_name)?.[1];
    if (!version || !Array.isArray(release.assets)) return;
    const filename = 'RimeDraft-Portable-' + version + '.exe';
    const prefix = repo + '/releases/download/v' + version + '/';
    const match = name => release.assets.find(file =>
      file.state === 'uploaded' && file.size > 0 && file.name === name && file.browser_download_url === prefix + name
    );
    const exe = match(filename);
    const checksum = match('SHA256SUMS.txt');
    if (!exe || !checksum) return;
    one('#first-step').textContent = '下载便携版和 SHA256SUMS.txt。';
    one('#tag').textContent = 'v' + version;
    releaseNote.textContent = '便携版 ' + (exe.size / 1048576).toFixed(1) + ' MiB · 使用前请核对 SHA-256 校验值。';
    asset.href = prefix + filename;
    one('span', asset).textContent = '下载 Windows 便携版';
    one('#all-releases').href = repo + '/releases';
    one('#all-releases').firstChild.textContent = '版本记录';
    one('#checksums').href = prefix + 'SHA256SUMS.txt';
    one('#checksums').firstChild.textContent = '下载校验文件';
  } catch {
    // The verified run and checksum remain usable through the artifact retention window.
    showPreview();
  } finally {
    clearTimeout(timeout);
  }
}
checkRelease();
