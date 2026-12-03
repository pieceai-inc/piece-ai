/* =============================================
   Cookie 同意バナー
   - 同意: GA4 の consent を granted に更新し、Microsoft Clarity を読み込む
   - 拒否: 何も読み込まない
   - 選択は Cookie（piece_ai_cookie_consent）に 180 日保存
   GA4 の読み込みと consent の既定値（denied）は各ページの <head> にある
   ============================================= */
(function () {
  var KEY = 'piece_ai_cookie_consent';
  var CLARITY_ID = 'wxje8wmsnh';

  function get() {
    var m = document.cookie.match(new RegExp('(^| )' + KEY + '=([^;]+)'));
    return m ? m[2] : null;
  }
  function set(v) {
    var exp = new Date(Date.now() + 180 * 864e5).toUTCString();
    document.cookie = KEY + '=' + v + '; expires=' + exp + '; path=/; SameSite=Lax';
  }
  function enable() {
    if (typeof window.gtag === 'function') window.gtag('consent', 'update', { analytics_storage: 'granted' });
    var c = window.clarity = window.clarity || function () { (c.q = c.q || []).push(arguments); };
    var s = document.createElement('script');
    s.async = true; s.src = 'https://www.clarity.ms/tag/' + CLARITY_ID;
    document.head.appendChild(s);
  }

  var consent = get();
  if (consent === 'accepted') { enable(); return; }
  if (consent === 'rejected') return;

  var el = document.createElement('div');
  el.className = 'cookie';
  el.setAttribute('role', 'region');
  el.setAttribute('aria-label', 'Cookie');
  el.innerHTML =
    '<div class="cookie__in">' +
      '<p class="cookie__msg"><span class="l-ja">当サイトではアクセス解析（Google Analytics・Microsoft Clarity）のためにCookieを使用しています。</span>' +
      '<span class="l-en">This site uses cookies for analytics (Google Analytics, Microsoft Clarity).</span></p>' +
      '<div class="cookie__btns">' +
        '<button type="button" class="cookie__btn" data-v="rejected"><span class="l-ja">拒否する</span><span class="l-en">Decline</span></button>' +
        '<button type="button" class="cookie__btn cookie__btn--on" data-v="accepted"><span class="l-ja">同意する</span><span class="l-en">Accept</span></button>' +
      '</div>' +
    '</div>';
  el.addEventListener('click', function (e) {
    var b = e.target.closest('[data-v]');
    if (!b) return;
    var v = b.getAttribute('data-v');
    set(v);
    if (v === 'accepted') enable();
    el.classList.remove('is-on');
    setTimeout(function () { el.remove(); }, 700);
  });
  document.body.appendChild(el);
  requestAnimationFrame(function () { requestAnimationFrame(function () { el.classList.add('is-on'); }); });
})();
