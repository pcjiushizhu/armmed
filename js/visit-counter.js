/*
 * 访问量统计
 * 累计访问 / 今日访问：优先使用公开计数接口（abacus.jasoncameron.dev），
 * 接口不可用时自动退回本浏览器 localStorage 计数，页面不显示任何错误。
 * 用法：在页脚放置带 data-visit-counter 的容器，
 *      内部用 data-visit-total / data-visit-today 标记要填数字的元素。
 */
(function () {
    'use strict';

    var box = document.querySelector('[data-visit-counter]');
    if (!box) {
        return;
    }

    var totalEl = box.querySelector('[data-visit-total]');
    var todayEl = box.querySelector('[data-visit-today]');
    var isZh = (document.documentElement.lang || '').toLowerCase().indexOf('zh') === 0;

    var NS = 'greatwallmed-cn';
    var API = 'https://abacus.jasoncameron.dev/hit/' + NS + '/';
    var LS_TOTAL = 'gwVisitsTotal';
    var LS_TODAY = 'gwVisitsToday';
    var LS_DATE = 'gwVisitsDate';

    function pad(n) {
        return n < 10 ? '0' + n : '' + n;
    }

    function todayKey() {
        var d = new Date();
        return '' + d.getFullYear() + pad(d.getMonth() + 1) + pad(d.getDate());
    }

    function format(n) {
        var value = Number(n);
        if (!isFinite(value)) {
            return '--';
        }
        return value.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ',');
    }

    function render(total, today, fromRemote) {
        if (totalEl) {
            totalEl.textContent = format(total);
        }
        if (todayEl) {
            todayEl.textContent = format(today);
        }
        box.setAttribute('title', fromRemote
            ? (isZh ? '统计服务：abacus.jasoncameron.dev' : 'Counter service: abacus.jasoncameron.dev')
            : (isZh ? '统计服务暂不可用，当前显示本机访问次数' : 'Counter service unavailable, showing local visits'));
    }

    // 本机计数（接口不可用时的兜底）
    function bumpLocal() {
        try {
            var key = todayKey();
            var total = parseInt(window.localStorage.getItem(LS_TOTAL) || '0', 10) + 1;
            var storedDate = window.localStorage.getItem(LS_DATE);
            var today = storedDate === key
                ? parseInt(window.localStorage.getItem(LS_TODAY) || '0', 10) + 1
                : 1;
            window.localStorage.setItem(LS_TOTAL, total);
            window.localStorage.setItem(LS_TODAY, today);
            window.localStorage.setItem(LS_DATE, key);
            return { total: total, today: today };
        } catch (e) {
            return null;
        }
    }

    function hit(url) {
        if (typeof window.fetch !== 'function') {
            return Promise.reject(new Error('fetch unsupported'));
        }
        var options = { cache: 'no-store' };
        var controller = null;
        if (typeof window.AbortController === 'function') {
            controller = new window.AbortController();
            options.signal = controller.signal;
            window.setTimeout(function () {
                controller.abort();
            }, 4000);
        }
        return window.fetch(url, options).then(function (res) {
            if (!res.ok) {
                throw new Error('bad status ' + res.status);
            }
            return res.json();
        });
    }

    var day = todayKey();
    Promise.all([
        hit(API + 'site'),
        hit(API + 'day-' + day)
    ]).then(function (results) {
        var total = results[0] && results[0].value;
        var today = results[1] && results[1].value;
        if (total === undefined || today === undefined) {
            throw new Error('bad payload');
        }
        render(total, today, true);
    }).catch(function () {
        var local = bumpLocal();
        if (local) {
            render(local.total, local.today, false);
        }
    });
})();
