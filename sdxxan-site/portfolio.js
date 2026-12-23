/* Сюда можно вставить адреса. Для email достаточно самой почты,
   для резюме подойдёт ссылка или путь к файлу, например assets/CV.pdf. */
const links = {
  telegram: 'https://t.me/sdxxan',
  email: 'a.sdxxan@gmail.com',
  behance: 'https://www.behance.net/sdxxan',
  cv: 'https://drive.google.com/file/d/1AMyHefvawK1MFCmmauPTUI-XCEtm4Hc9/view?usp=sharing',
};

const mobileLayout = matchMedia('(max-width: 1023px)');
const frames = document.querySelectorAll('main .frame');
const primary = document.querySelector('.intro .contacts');
const bar = document.querySelector('.topbar');
if (primary) bar.querySelector('.topbar-inner').append(primary.cloneNode(true));

// На главной ждём ухода контактов, в кейсе показываем шапку с началом прокрутки.
function updateHeader() {
  const hide = primary
    ? primary.getBoundingClientRect().bottom > 0
    : window.scrollY < bar.offsetHeight / 2;
  if (bar.inert !== hide) bar.inert = hide;
}
window.addEventListener('scroll', updateHeader, { passive: true });
window.addEventListener('resize', updateHeader);
window.addEventListener('pageshow', updateHeader);
document.fonts.ready.then(updateHeader);
updateHeader();

function makeLink(button, url) {
  const anchor = document.createElement('a');
  anchor.className = button.className;
  anchor.dataset.link = button.dataset.link;
  anchor.href = url;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  if (button.hasAttribute('aria-label')) {
    anchor.setAttribute('aria-label', button.getAttribute('aria-label'));
  }
  anchor.append(...button.childNodes);
  button.replaceWith(anchor);
}

const statusText = document.getElementById('status');
let noticeTimer;
function notify(button, text) {
  clearTimeout(noticeTimer);
  for (const old of document.querySelectorAll('[data-notice]')) {
    delete old.dataset.notice;
    old.dataset.tip = old.hasAttribute('data-copy') ? 'Скопировать почту' : '';
  }
  button.dataset.tip = text;
  button.dataset.notice = '';
  statusText.textContent = text;
  noticeTimer = setTimeout(() => {
    delete button.dataset.notice;
    button.dataset.tip = button.hasAttribute('data-copy') ? 'Скопировать почту' : '';
    statusText.textContent = '';
  }, 2000);
}

for (const button of document.querySelectorAll('[data-link]')) {
  const key = button.dataset.link;
  const url = links[key].trim();
  if (!url) {
    button.addEventListener('click', () => notify(button, key === 'cv'
      ? 'Резюме пока не добавлено' : 'Контакт пока не указан'));
  } else if (key === 'email') {
    const address = url.replace(/^mailto:/i, '');
    button.dataset.tip = 'Скопировать почту';
    button.dataset.copy = '';
    button.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(address);
        notify(button, 'Почта скопирована');
      } catch {
        location.href = 'mailto:' + address;
      }
    });
  } else {
    makeLink(button, url);
  }
}

const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

// Вступление на главной. Все строки занимают своё место с первого кадра.
async function revealIntro() {
  const root = document.documentElement;
  root.classList.replace('intro-pending', 'intro-preparing');
  const intro = document.querySelector('.intro');
  const portrait = intro.querySelector('.identity img');
  // На медленном соединении начинаем с доступным шрифтом, не отменяя вступление.
  await Promise.race([
    Promise.allSettled([document.fonts.ready, portrait.decode?.()]),
    new Promise(resolve => setTimeout(resolve, 600)),
  ]);
  // При открытии в фоновой вкладке ждём первого видимого кадра.
  if (document.hidden) {
    await new Promise(resolve => document.addEventListener('visibilitychange', resolve, { once: true }));
  }
  await new Promise(requestAnimationFrame);
  if (reduceMotion.matches || intro.matches(':focus-within') || !intro.animate) return false;
  if (scrollY > 24) return true;
  root.classList.replace('intro-preparing', 'intro-playing');

  const animations = [];
  const originals = [];
  let delay = 0;
  function show(element, step, blur = 5) {
    animations.push(element.animate([
      { opacity: 0.06, filter: 'blur(' + blur + 'px)' },
      { opacity: 1, filter: 'blur(0px)' },
    ], { delay, duration: 700, easing: 'ease', fill: 'backwards' }));
    delay += step;
  }

  function revealText(element, byLetter, step) {
    const walker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
    const nodes = [];
    while (walker.nextNode()) nodes.push(walker.currentNode);
    for (const node of nodes) {
      const line = document.createElement('span');
      const parts = byLetter ? Array.from(node.data) : node.data.split(/(\s+)/);
      for (const part of parts) {
        if (!part.trim()) {
          line.append(part);
          continue;
        }
        const piece = document.createElement('span');
        piece.textContent = part;
        line.append(piece);
      }
      originals.push([line, node]);
      node.replaceWith(line);
      for (const piece of line.children) show(piece, step);
    }
  }

  const heading = intro.querySelector('h1');
  heading.setAttribute('aria-label', heading.innerText.replace(/\s+/g, ' '));
  show(portrait, 90, 9);
  revealText(heading, true, 18);
  revealText(intro.querySelector('.bio'), false, 55);
  for (const contact of primary.children) show(contact, 55);

  // Сразу проясняем текст, если человек начал работать со страницей.
  const finish = () => animations.forEach(animation => animation.finish());
  const listeners = new AbortController();
  const options = { signal: listeners.signal };
  window.addEventListener('scroll', () => { if (scrollY > 24) finish(); }, options);
  document.querySelector('main').addEventListener('focusin', finish, options);
  window.addEventListener('pagehide', finish, options);
  reduceMotion.addEventListener('change', finish, options);
  await Promise.allSettled(animations.map(animation => animation.finished));
  listeners.abort();
  for (const [line, node] of originals) line.replaceWith(node);
  heading.removeAttribute('aria-label');
  return true;
}

// Ждём окончания вступления, затем показываем каждый блок при первом появлении в окне.
async function startReveals() {
  let staged = false;
  if (primary && document.documentElement.classList.contains('intro-pending')) {
    // Подготавливаем первую обложку, пока проявляется текст.
    const cover = frames[0]?.querySelector('.illustration');
    if (cover?.decode) cover.decode().catch(() => {});
    try {
      staged = await revealIntro();
    } finally {
      document.documentElement.classList.remove('intro-preparing', 'intro-playing');
    }
  }
  if (!('IntersectionObserver' in window) || reduceMotion.matches) return;

  const blocks = staged ? document.querySelectorAll('.project .summary, .project .frame') : frames;
  if (staged) document.querySelector('.work').classList.add('staged');
  const reveals = new IntersectionObserver(entries => {
    for (const { target: block, isIntersecting } of entries) {
      if (!isIntersecting) continue;
      reveals.unobserve(block);
      const photo = block.querySelector('.illustration');
      function reveal() {
        block.classList.remove('waiting');
        if (reduceMotion.matches || block.matches(':focus-within')) return;
        if (photo) block.style.setProperty('--preview', 'url("' + photo.currentSrc + '")');
        block.classList.add('appearing');
        const animations = block.getAnimations({ subtree: true });
        Promise.allSettled(animations.map(a => a.finished)).then(() => {
          block.classList.remove('appearing');
          block.style.removeProperty('--preview');
        });
      }
      if (photo?.decode) photo.decode().then(reveal, reveal);
      else reveal();
    }
  });
  for (const block of blocks) {
    block.classList.add('waiting');
    reveals.observe(block);
  }
}
startReveals();

const dialog = document.querySelector('.lightbox');
const space = dialog.querySelector('.image-space');

function openImage(frame) {
  if (mobileLayout.matches) return;
  const source = frame.querySelector('.illustration');
  const image = new Image(source.naturalWidth, source.naturalHeight);
  image.style.borderRadius = getComputedStyle(frame).borderRadius;
  image.alt = source.alt;
  image.src = source.currentSrc || source.src;
  image.draggable = false;
  space.replaceChildren(image);
  const scrollbar = innerWidth - document.documentElement.clientWidth;
  document.documentElement.style.setProperty('--scrollbar-width', scrollbar + 'px');
  dialog.showModal();
  space.scrollTo(0, 0);
}

// На телефоне остаются обычные картинки без кнопок и обработчиков нажатий.
function updateImageControls() {
  if (mobileLayout.matches) {
    if (dialog.open) dialog.close();
    for (const button of document.querySelectorAll('.view-image')) button.remove();
    return;
  }
  for (const frame of frames) {
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'view-image';
    button.setAttribute('aria-haspopup', 'dialog');
    button.setAttribute('aria-label', 'Увеличить. ' + frame.querySelector('img').alt);
    button.addEventListener('click', () => openImage(frame));
    frame.append(button);
  }
}
updateImageControls();
mobileLayout.addEventListener('change', updateImageControls);

dialog.querySelector('.dismiss').addEventListener('click', () => dialog.close());
// На сенсорном экране увеличенный макет прокручивается пальцем.
// На компьютере его можно передвигать и обычной мышью.
let drag = null;
let moved = false;
space.addEventListener('pointerdown', event => {
  moved = false;
  if (event.pointerType !== 'mouse' || event.button !== 0 ||
      !event.target.matches('img.magnified')) return;
  event.target.setPointerCapture(event.pointerId);
  drag = { x: event.clientX, y: event.clientY, left: space.scrollLeft, top: space.scrollTop };
});
space.addEventListener('pointermove', event => {
  if (!drag) return;
  const dx = event.clientX - drag.x;
  const dy = event.clientY - drag.y;
  if (!moved && Math.hypot(dx, dy) < 4) return;
  moved = true;
  space.scrollLeft = drag.left - dx;
  space.scrollTop = drag.top - dy;
});
space.addEventListener('lostpointercapture', () => { drag = null; });
space.addEventListener('click', event => {
  if (moved) return;
  if (event.target === space) {
    dialog.close();
    return;
  }
  // Одно касание увеличивает выбранную часть схемы, второе возвращает весь кадр.
  const image = event.target;
  const rect = image.getBoundingClientRect();
  const x = (event.clientX - rect.left) / rect.width;
  const y = (event.clientY - rect.top) / rect.height;
  if (image.classList.toggle('magnified')) {
    space.scrollLeft = image.clientWidth * x - space.clientWidth / 2;
    space.scrollTop = image.clientHeight * y - space.clientHeight / 2;
  }
});
