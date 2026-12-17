/* Small screens: turns the main navigation into a menu behind a button.
   Without JS the links are still in the footer. */
(function () {
  'use strict';
  var bar = document.querySelector('.bar'), nav = bar && bar.querySelector('nav');
  if (!nav) return;
  nav.id = 'mainNav';
  var btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'menu-btn';
  btn.setAttribute('aria-controls', 'mainNav');
  btn.textContent = 'Menu';
  bar.appendChild(btn);

  function set(open) {
    nav.classList.toggle('open', open);
    btn.setAttribute('aria-expanded', String(open));
    btn.textContent = open ? 'Close' : 'Menu';
  }
  set(false);
  btn.addEventListener('click', function () { set(btn.getAttribute('aria-expanded') !== 'true'); });
  nav.addEventListener('click', function (e) { if (e.target.closest('a')) set(false); });
  document.addEventListener('click', function (e) { if (!bar.contains(e.target)) set(false); });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && nav.classList.contains('open')) { set(false); btn.focus(); }
  });
  bar.addEventListener('focusout', function (e) {
    if (e.relatedTarget && !bar.contains(e.relatedTarget)) set(false);
  });
})();
