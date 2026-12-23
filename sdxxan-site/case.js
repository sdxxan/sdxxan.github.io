const contents = document.querySelector('.contents');
const menuLinks = [...contents.querySelectorAll('#sections a')];
const sections = menuLinks.map(link => document.querySelector(link.hash));
let scrollFrame = 0;

function markCurrent(link) {
  if (link.hasAttribute('aria-current')) return;
  contents.querySelector('[aria-current]')?.removeAttribute('aria-current');
  link.setAttribute('aria-current', 'location');
}

// Разделы разной высоты. Последний может полностью поместиться внизу экрана.
function highlightSection() {
  if (mobileLayout.matches || scrollFrame) return;
  const edge = parseFloat(getComputedStyle(sections[0]).scrollMarginTop) + 2;
  const atEnd = window.scrollY + innerHeight >= document.documentElement.scrollHeight - 2;
  let current = 0;
  if (atEnd) {
    current = sections.length - 1;
  } else {
    for (let i = 1; i < sections.length; i++) {
      if (sections[i].getBoundingClientRect().top > edge) break;
      current = i;
    }
  }
  markCurrent(menuLinks[current]);
}

function stopScroll() {
  if (!scrollFrame) return;
  cancelAnimationFrame(scrollFrame);
  scrollFrame = 0;
  highlightSection();
}

// Подсветка остаётся на выбранном пункте до остановки.
function scrollToSection(section, link) {
  stopScroll();
  const margin = parseFloat(getComputedStyle(section).scrollMarginTop);
  const destination = () => Math.min(
    section.getBoundingClientRect().top + window.scrollY - margin,
    document.documentElement.scrollHeight - innerHeight
  );
  const target = destination();
  const delta = target - window.scrollY;
  if (Math.abs(delta) < 1) return;
  markCurrent(link);

  // Для дальних переходов показываем только последние 72 px движения.
  const screens = Math.abs(delta) / innerHeight;
  const far = screens > 1.5;
  const start = far ? target - Math.sign(delta) * 72 : window.scrollY;
  const duration = far ? 360 : 270 + 350 * Math.sqrt(screens);
  let elapsed = 0;
  let previous;

  function step(now) {
    // Если браузер задержал кадр при загрузке иллюстрации, не перескакиваем целый раздел.
    if (previous !== undefined) elapsed += Math.min(now - previous, 50);
    previous = now;
    const progress = Math.min(1, elapsed / duration);
    const eased = far ? 1 - (1 - progress) ** 3 : (1 - Math.cos(Math.PI * progress)) / 2;
    const top = start + (destination() - start) * eased;
    window.scrollTo({ top, behavior: 'instant' });
    if (progress < 1) scrollFrame = requestAnimationFrame(step);
    else stopScroll();
  }
  scrollFrame = requestAnimationFrame(step);
}

menuLinks.forEach((link, index) => {
  link.addEventListener('click', event => {
    if (mobileLayout.matches || reduceMotion.matches || event.defaultPrevented ||
        event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (location.hash !== link.hash) history.pushState(null, '', link.hash);
    scrollToSection(sections[index], link);
  });
});

// Передаём управление пользователю при ручной прокрутке или смене страницы.
for (const event of ['wheel', 'touchstart', 'pointerdown', 'resize', 'popstate', 'hashchange', 'pagehide']) {
  window.addEventListener(event, stopScroll, { passive: true });
}
window.addEventListener('keydown', event => {
  if (['ArrowDown', 'ArrowUp', 'PageUp', 'PageDown', 'Home', 'End', ' ', 'Tab', 'Escape'].includes(event.key)) {
    stopScroll();
  }
});
reduceMotion.addEventListener('change', stopScroll);
window.addEventListener('scroll', highlightSection, { passive: true });
window.addEventListener('resize', highlightSection);
window.addEventListener('pageshow', highlightSection);
document.fonts.ready.then(highlightSection);
highlightSection();
