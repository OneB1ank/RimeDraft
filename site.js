'use strict';

const one = (selector, root = document) => root.querySelector(selector);
const all = (selector, root = document) => [...root.querySelectorAll(selector)];
const toggle = one('#toggle');
const menu = one('#nav');
const isSmall = matchMedia('(max-width: 880px)');
const bar = one('.topbar');
bar.classList.add('enhanced');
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

const sectionLinks = [...navLinks, one('.tools .small')];
const sections = sectionLinks.map(link => one(link.hash));
let currentSection;
function activeSection(marker) {
  if (scrollY + innerHeight >= document.documentElement.scrollHeight - 2) return one('#faq');
  return sections.reduce((nearest, section) => {
    const top = section.getBoundingClientRect().top;
    return top <= marker && top > nearest.getBoundingClientRect().top ? section : nearest;
  }, document.body);
}
function highlightSection() {
  const section = activeSection(bar.offsetHeight + 90);
  if (section === currentSection) return;
  currentSection = section;
  sectionLinks.forEach((link, i) => {
    if (sections[i] === section) link.setAttribute('aria-current', 'location');
    else link.removeAttribute('aria-current');
  });
}
addEventListener('scroll', highlightSection, { passive: true });
addEventListener('resize', highlightSection);

// Each scene carries its own example and gallery link. Rotation is always user-initiated.
const hero = one('.hero');
const scenes = all('.portraits button');
const descriptions = {
  ashe: one('.lead').textContent,
  fate: '锁定英雄，查核心出装和各品阶的强化。',
  ornn: '回到泉水，看看手里的金币能补哪件装备。'
};
let activeScene = 0;
const lead = one('.lead');
const prefersStill = matchMedia('(prefers-reduced-motion: reduce)');
function selectScene(index) {
  const previous = activeScene;
  activeScene = (index + scenes.length) % scenes.length;
  const selected = scenes[activeScene];
  const key = selected.dataset.scene;
  hero.dataset.scene = key;
  scenes.forEach(button => button.setAttribute('aria-pressed', String(button === selected)));
  lead.textContent = descriptions[key];
  if (previous !== activeScene && !prefersStill.matches && lead.animate) {
    lead.getAnimations().forEach(animation => animation.cancel());
    lead.animate([{ opacity: .2, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }],
                 { duration: 400, easing: 'ease-out' });
  }
  one('#tour').href = '#' + selected.dataset.demo;
  showPanel(document.getElementById(selected.dataset.demo));
  one('.counter b').textContent = String(activeScene + 1).padStart(2, '0');
  one('.counter').style.setProperty('--progress', (activeScene + 1) / scenes.length * 100 + '%');
}
one('.chooser').hidden = false;
one('.switch-prev').addEventListener('click', () => selectScene(activeScene - 1));
scenes.forEach((button, index) => {
  button.disabled = false;
  // The expanded panel opens the same feature as the preview link.
  button.addEventListener('click', () => {
    if (index === activeScene) one('#tour').click();
    else selectScene(index);
  });
  button.addEventListener('keydown', event => {
    if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    event.preventDefault();
    const dest = {ArrowLeft: index - 1, ArrowRight: index + 1, Home: 0, End: scenes.length - 1};
    selectScene(dest[event.key]);
    scenes[activeScene].focus({ preventScroll: true });
  });
});
one('.switch-next').addEventListener('click', () => selectScene(activeScene + 1));

function onSwipe(element, handler) {
  let start;
  element.addEventListener('touchstart', event => {
    start = event.touches.length === 1 ? event.touches[0] : null;
  }, { passive: true });
  element.addEventListener('touchcancel', () => { start = null; }, { passive: true });
  element.addEventListener('touchend', event => {
    if (!start || event.touches.length || window.visualViewport?.scale > 1) return;
    const dx = event.changedTouches[0].clientX - start.clientX;
    const dy = event.changedTouches[0].clientY - start.clientY;
    if (Math.abs(dx) > 55 && Math.abs(dx) > 2 * Math.abs(dy)) handler(dx < 0 ? 1 : -1);
    start = null;
  }, { passive: true });
}
onSwipe(hero, delta => selectScene(activeScene + delta));

// The links still lead to readable sections and full-resolution images without JS.
const gallery = one('#preview');
const tabs = all('.tabs a');
const panels = tabs.map(tab => one(tab.hash));
const shots = all('.shot');
const viewer = one('#viewer');
const canShow = typeof viewer.showModal === 'function';
const selectedShot = new Map();
one('.tabs').setAttribute('role', 'tablist');

// Frame a detail in place; opening the viewer always gives the uncropped screenshot.
function setDetail(shot, enabled) {
  shot.classList.toggle('focused', enabled);
  const tool = one('.focus-tool', shot);
  one('use', tool).setAttribute('href', enabled ? '#restore' : '#magnify');
  one('span', tool).textContent = enabled ? '查看全貌' : '细看' + shot.dataset.detail;
  if (enabled) tool.setAttribute('aria-describedby', shot.id + '-note');
  else tool.removeAttribute('aria-describedby');
}
shots.forEach(shot => {
  const tool = one('#focus-tool').content.firstElementChild.cloneNode(true);
  const image = one('img', shot);
  image.id = shot.id + '-image';
  one('.detail-note', shot).id = shot.id + '-note';
  tool.setAttribute('aria-controls', image.id);
  one('figcaption a', shot).before(tool);
  setDetail(shot, false);
  tool.addEventListener('click', () => setDetail(shot, !shot.classList.contains('focused')));
});

function showShot(panel, shot) {
  const previous = selectedShot.get(panel);
  if (previous === shot) return;
  selectedShot.set(panel, shot);
  const examples = all('.examples p', panel);
  all('.shot', panel).forEach((item, index) => {
    examples[index].hidden = item.hidden = item !== shot;
  });
  all('.switches a', panel).forEach(link => {
    link.setAttribute('aria-pressed', String(link.hash === '#' + shot.id));
  });
  // Keep the current magnification when comparing two examples in the same tab.
  setDetail(shot, previous?.classList.contains('focused') || false);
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
  const choices = all('.switches a', panel);
  onSwipe(one('.shots', panel), delta => {
    const index = choices.findIndex(link => link.getAttribute('aria-pressed') === 'true');
    choices[(index + delta + choices.length) % choices.length].click();
  });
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
  choices.forEach(link => {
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
  if (panel) tabs[panels.indexOf(panel)].focus({ preventScroll: true });
  if (target.matches('details')) one('summary', target).focus({ preventScroll: true });
}

showPanel(panels[0]);
document.addEventListener('click', event => {
  if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
  const link = event.target.closest('a[href^="#"]');
  if (!link) return;
  const target = document.getElementById(link.hash.slice(1));
  if (!target) return;
  if (target.matches('.scene, .shot, details')) {
    event.preventDefault();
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
// Keep focus on the zoom control while a new slide loads. Disabling the
// focused button would send subsequent arrow keys outside the dialog.
function syncZoomControl() {
  zoom.setAttribute('aria-disabled', String(!picture.complete || !picture.naturalWidth));
}
picture.addEventListener('load', syncZoomControl);
picture.addEventListener('error', syncZoomControl);
function setZoom(isZoomed, x = .5, y = .5) {
  if (isZoomed && zoom.getAttribute('aria-disabled') === 'true') return;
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
    'shot-hud-four-detail': [.86, .23],
    'shot-overview': [.41, .43],
    'shot-guide': [.36, .44],
    'shot-base-links': [.30, .40],
    'shot-evidence': [.88, .53],
    'shot-formation': [.55, .75]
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
  syncZoomControl();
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
    if (event.key !== 'ArrowRight' && event.key !== 'ArrowLeft') return;
    event.preventDefault();
    step(event.key === 'ArrowRight' ? 1 : -1);
  });
  onSwipe(viewer, delta => { if (!zoomed()) step(delta); });
  one('.dismiss', viewer).addEventListener('click', () => viewer.close());
  viewer.addEventListener('click', event => {
    if (event.target !== viewer) return;
    const rect = viewer.getBoundingClientRect();
    if (event.clientX < rect.left || event.clientX > rect.right ||
        event.clientY < rect.top || event.clientY > rect.bottom) viewer.close();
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

// Keep the verified HTML download available offline and when GitHub rate-limits requests.
const repo = 'https://github.com/OneB1ank/RimeDraft';
const releaseNote = one('#release-note');
const asset = one('#asset');
async function checkRelease() {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 6000);
  try {
    const response = await fetch('https://api.github.com/repos/OneB1ank/RimeDraft/releases?per_page=10', {
      credentials: 'omit', referrerPolicy: 'no-referrer', signal: controller.signal
    });
    if (!response.ok) return;
    const releases = await response.json();
    const release = releases.find(item => !item.draft && !item.prerelease);
    if (!release) return;
    // Accept only final, versioned assets from the project repository.
    const version = /^v(\d+\.\d+\.\d+)$/.exec(release.tag_name)?.[1];
    if (!version || !Array.isArray(release.assets)) return;
    const bundled = one('#tag').textContent.slice(1);
    if (version.localeCompare(bundled, 'en', { numeric: true }) <= 0) return;
    const filename = 'RimeDraft-Portable-' + version + '.exe';
    const prefix = repo + '/releases/download/v' + version + '/';
    const match = name => release.assets.find(file =>
      file.state === 'uploaded' && file.size > 0 && file.name === name && file.browser_download_url === prefix + name
    );
    const exe = match(filename);
    const checksum = match('SHA256SUMS.txt');
    if (!exe || !checksum) return;
    one('#tag').textContent = 'v' + version;
    releaseNote.textContent = '便携版 ' + (exe.size / 1048576).toFixed(1) + ' MiB · 使用前请核对 SHA-256 校验值。';
    asset.href = prefix + filename;
    one('#quick-download').href = asset.href;
    one('#checksums').href = prefix + 'SHA256SUMS.txt';
  } catch {
    // The bundled release and its matching checksum stay available.
  } finally {
    clearTimeout(timeout);
  }
}
checkRelease();
