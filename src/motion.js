// Movement that needs script. Nothing runs for people who ask for reduced motion.
if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
  const ending = document.querySelector('.site-end');
  if (ending && ending.getBoundingClientRect().top > innerHeight) {
    ending.classList.add('waiting');
    new IntersectionObserver(([entry], watcher) => {
      if (!entry.isIntersecting) return;
      ending.classList.replace('waiting', 'arrived');
      watcher.disconnect();
    }, { threshold: 0.15 }).observe(ending);
  }

  // Questions slide open and closed.
  document.querySelectorAll('details.faq-item').forEach(item => {
    const summary = item.querySelector('summary');
    let running;
    summary?.addEventListener('click', event => {
      event.preventDefault();
      const from = item.offsetHeight;
      const opening = !item.open || item.dataset.closing === '1';
      running?.cancel();
      delete item.dataset.closing;
      if (opening) item.open = true; else item.dataset.closing = '1';
      const closed = summary.offsetHeight + item.offsetHeight - item.clientHeight;
      const to = opening ? item.scrollHeight + item.offsetHeight - item.clientHeight : closed;
      item.style.overflow = 'hidden';
      running = item.animate({ height: [from + 'px', to + 'px'] }, { duration: 320, easing: 'cubic-bezier(.2,.7,.2,1)' });
      running.onfinish = () => {
        if (!opening) item.open = false;
        delete item.dataset.closing;
        item.style.overflow = '';
      };
    });
  });

  // The home price counts up the first time it is seen.
  const rate = document.querySelector('.home-price-rate');
  const figure = rate && [...rate.childNodes].find(node => node.nodeType === 3 && /£\d+/.test(node.textContent));
  if (rate && figure) {
    const price = Number(figure.textContent.match(/\d+/)[0]);
    new IntersectionObserver(([entry], watcher) => {
      if (!entry.isIntersecting) return;
      watcher.disconnect();
      const start = performance.now();
      const step = now => {
        const done = Math.min(1, (now - start) / 900);
        figure.textContent = '£' + Math.round(price * (1 - (1 - done) ** 3));
        if (done < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    }, { threshold: 1 }).observe(rate);
  }
}
