/*
 * 返回顶部浮窗：固定在页面右下角，向下滚动一段距离后出现，点击平滑回到顶部。
 * 样式与图标全部内置，不依赖图标字体，任何页面引入即可生效。
 */
(function () {
    'use strict';

    var isZh = (document.documentElement.lang || '').toLowerCase().indexOf('zh') === 0;
    var label = isZh ? '返回顶部' : 'Back to top';

    var style = document.createElement('style');
    style.textContent = [
        '.back-to-top{position:fixed;right:1.5rem;bottom:1.5rem;width:2.75rem;height:2.75rem;border:0;border-radius:50%;background:#1e40af;color:#fff;display:flex;align-items:center;justify-content:center;box-shadow:0 6px 18px rgba(15,23,42,.28);cursor:pointer;opacity:0;visibility:hidden;transform:translateY(.75rem);transition:opacity .25s ease,transform .25s ease,visibility .25s ease,background-color .25s ease;z-index:1200;padding:0;}',
        '.back-to-top.show{opacity:1;visibility:visible;transform:translateY(0);}',
        '.back-to-top:hover{background:#3b82f6;}',
        '.back-to-top:focus-visible{outline:3px solid rgba(96,165,250,.6);outline-offset:2px;}',
        '@media (max-width:480px){.back-to-top{right:1rem;bottom:1rem;width:2.5rem;height:2.5rem;}}'
    ].join('');
    document.head.appendChild(style);

    var button = document.createElement('button');
    button.type = 'button';
    button.className = 'back-to-top';
    button.setAttribute('aria-label', label);
    button.title = label;
    button.innerHTML = '<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 19V5"></path><path d="M5 12l7-7 7 7"></path></svg>';
    document.body.appendChild(button);

    function toggle() {
        if (window.pageYOffset > 280) {
            button.classList.add('show');
        } else {
            button.classList.remove('show');
        }
    }

    button.addEventListener('click', function () {
        var reduce = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        try {
            window.scrollTo({ top: 0, behavior: reduce ? 'auto' : 'smooth' });
        } catch (error) {
            window.scrollTo(0, 0);
        }
        // 兜底：部分浏览器/内嵌环境不支持平滑滚动，稍后强制回到顶部
        window.setTimeout(function () {
            if (window.pageYOffset > 2) {
                window.scrollTo(0, 0);
            }
        }, 900);
    });

    window.addEventListener('scroll', toggle, { passive: true });
    toggle();
})();
