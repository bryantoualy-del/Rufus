/* Rufus only — keep one viewport contract through rotation and iOS browser/keyboard changes. */
(() => {
  'use strict';
  const root = document.documentElement;
  const nav = document.querySelector('.mobile-main-nav');
  const strike = document.querySelector('.cockpit-strike');
  const hud = document.getElementById('mobileHud');
  if (!nav || !strike || !hud) return;
  let frame = 0, settle;
  const set = (key, n) => {
    const value = Math.max(0, Math.round(n)) + 'px';
    if (root.style.getPropertyValue(key) !== value) root.style.setProperty(key, value);
  };
  const measure = () => {
    frame = 0;
    const vv = window.visualViewport;
    const normalScale = !vv || Math.abs(vv.scale - 1) < .02;
    // Do not resize the layout to the pinched viewport.
    set('--rufus-viewport-height', normalScale && vv ? vv.height : innerHeight);
    set('--rufus-visual-bottom', normalScale && vv ? innerHeight - vv.offsetTop - vv.height : 0);
    set('--rufus-mobile-dock-height', nav.getBoundingClientRect().height);
    set('--rufus-mobile-strike-height', strike.getBoundingClientRect().height);
    set('--rufus-mobile-hud-h', hud.getBoundingClientRect().height);
  };
  const schedule = () => { if (!frame) frame = requestAnimationFrame(measure); };
  addEventListener('resize', schedule, {passive:true});
  addEventListener('orientationchange', () => {
    schedule();clearTimeout(settle);settle=setTimeout(schedule,300);
  }, {passive:true});
  window.visualViewport?.addEventListener('resize', schedule, {passive:true});
  window.visualViewport?.addEventListener('scroll', schedule, {passive:true});
  const observer = new ResizeObserver(schedule);
  [nav,strike,hud].forEach(node => observer.observe(node));
  measure();
})();
