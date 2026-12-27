/*
 * 留言板：留言公开展示在「联系我们」下方。
 * 静态站点没有后端，留言写入 MantleDB 的公共命名空间（无需账号、自带 CORS），
 * 所有访客打开页面都能读取并看到内容；读取失败时回退到本机缓存。
 */
(function () {
    'use strict';

    var BASE = 'https://mantledb.sh/v2';
    var NS = 'greatwallmed-guestbook';
    var NOTIFY = 'https://formsubmit.co/ajax/574645820@qq.com';
    var CACHE_KEY = 'gwGuestbookCache';
    var LAST_KEY = 'gwGuestbookLast';
    var SHOW = 20;          // 页面最多展示条数
    var MAX_ENTRIES = 100;  // 服务端每个命名空间的条目上限
    var PRUNE_TO = 90;      // 触及上限前清理到该条数
    var MIN_INTERVAL = 20000;

    var isZh = (document.documentElement.lang || '').toLowerCase().indexOf('zh') === 0;
    var TEXT = isZh ? {
        anonymous: '访客',
        loading: '正在加载留言…',
        offline: '留言服务暂时不可用，当前显示的是本机缓存。',
        empty: '还没有留言，欢迎留下第一条。',
        needName: '请填写您的称呼。',
        needMessage: '留言内容至少 5 个字。',
        sending: '正在提交…',
        posted: '发布成功，感谢您的留言！',
        failed: '提交失败，请稍后重试，或直接电话联系我们。',
        tooFast: '提交太频繁，请稍后再试。',
        count: '共 {n} 条留言，展示最新 {m} 条',
        locale: 'zh-CN'
    } : {
        anonymous: 'Visitor',
        loading: 'Loading messages…',
        offline: 'Message service is temporarily unavailable. Showing locally cached messages.',
        empty: 'No messages yet. Be the first to leave one.',
        needName: 'Please enter your name.',
        needMessage: 'Message must be at least 5 characters.',
        sending: 'Submitting…',
        posted: 'Posted. Thank you for your message!',
        failed: 'Submission failed. Please try again later or call us directly.',
        tooFast: 'Too frequent. Please try again later.',
        count: '{n} messages in total, showing the latest {m}',
        locale: 'en-US'
    };

    var root = document.querySelector('[data-guestbook]');
    if (!root) {
        return;
    }

    var style = document.createElement('style');
    style.textContent = [
        '.guestbook-row{display:grid;gap:.75rem;grid-template-columns:1fr 1fr;margin-bottom:.75rem;}',
        '.guestbook-field{width:100%;padding:.7rem .9rem;border:1px solid #e2e8f0;border-radius:.5rem;font-family:inherit;font-size:.95rem;color:#1e293b;background:#fff;box-sizing:border-box;}',
        '.guestbook-field:focus{outline:none;border-color:#1e40af;box-shadow:0 0 0 3px rgba(30,64,175,.12);}',
        '.guestbook textarea.guestbook-field{resize:vertical;min-height:6rem;margin-bottom:.75rem;line-height:1.7;}',
        '.guestbook-hp{position:absolute;left:-9999px;width:1px;height:1px;opacity:0;pointer-events:none;}',
        '.guestbook-actions{display:flex;flex-wrap:wrap;align-items:center;gap:.75rem;}',
        '.guestbook-status{font-size:.85rem;line-height:1.5;color:#64748b;}',
        '.guestbook-status.ok{color:#16a34a;}',
        '.guestbook-status.error{color:#dc2626;}',
        '.guestbook-list{margin-top:1.5rem;border-top:1px solid #e2e8f0;padding-top:1.25rem;display:grid;gap:.875rem;}',
        '.guestbook-count{font-size:.8125rem;color:#94a3b8;}',
        '.guestbook-item{padding:.9rem 1rem;background:#f8fafc;border:1px solid #eef2f7;border-radius:.6rem;}',
        '.guestbook-meta{display:flex;justify-content:space-between;gap:.75rem;font-size:.8125rem;color:#64748b;margin-bottom:.35rem;}',
        '.guestbook-name{font-weight:600;color:#1e40af;}',
        '.guestbook-text{font-size:.925rem;line-height:1.75;color:#334155;white-space:pre-wrap;word-break:break-word;margin:0;}',
        '.guestbook-empty{font-size:.875rem;color:#94a3b8;text-align:center;padding:.5rem 0;margin:0;}',
        '@media (max-width:640px){.guestbook-row{grid-template-columns:1fr;}}'
    ].join('');
    document.head.appendChild(style);

    var form = root.querySelector('[data-guestbook-form]');
    var listEl = root.querySelector('[data-guestbook-list]');
    var statusEl = root.querySelector('[data-guestbook-status]');
    var submitBtn = form.querySelector('button[type="submit"]');
    var items = [];
    var lastPost = Number(window.localStorage.getItem(LAST_KEY) || 0);

    function setStatus(message, type) {
        statusEl.textContent = message || '';
        statusEl.className = 'guestbook-status' + (type ? ' ' + type : '');
    }

    function formatTime(ts) {
        if (!ts) {
            return '';
        }
        var date = new Date(ts);
        if (isNaN(date.getTime())) {
            return '';
        }
        return date.toLocaleString(TEXT.locale, {
            year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit'
        });
    }

    function render(list) {
        listEl.innerHTML = '';
        if (!list.length) {
            var empty = document.createElement('p');
            empty.className = 'guestbook-empty';
            empty.textContent = TEXT.empty;
            listEl.appendChild(empty);
            return;
        }
        var count = document.createElement('p');
        count.className = 'guestbook-count';
        count.textContent = TEXT.count.replace('{n}', list.length).replace('{m}', Math.min(list.length, SHOW));
        listEl.appendChild(count);

        list.slice(0, SHOW).forEach(function (item) {
            var wrap = document.createElement('div');
            wrap.className = 'guestbook-item';

            var meta = document.createElement('div');
            meta.className = 'guestbook-meta';
            var nameEl = document.createElement('span');
            nameEl.className = 'guestbook-name';
            nameEl.textContent = item.name;
            var dateEl = document.createElement('span');
            dateEl.textContent = formatTime(item.ts);
            meta.appendChild(nameEl);
            meta.appendChild(dateEl);

            var textEl = document.createElement('p');
            textEl.className = 'guestbook-text';
            textEl.textContent = item.message;

            wrap.appendChild(meta);
            wrap.appendChild(textEl);
            listEl.appendChild(wrap);
        });
    }

    function readCache() {
        try {
            var raw = window.localStorage.getItem(CACHE_KEY);
            var parsed = raw ? JSON.parse(raw) : [];
            return Array.isArray(parsed) ? parsed : [];
        } catch (error) {
            return [];
        }
    }

    function writeCache(list) {
        try {
            window.localStorage.setItem(CACHE_KEY, JSON.stringify(list.slice(0, SHOW)));
        } catch (error) {
            /* 忽略存储失败（隐私模式等） */
        }
    }

    function fetchList() {
        return fetch(BASE + '/export/' + NS, { cache: 'no-store' })
            .then(function (response) {
                if (!response.ok) {
                    throw new Error('HTTP ' + response.status);
                }
                return response.json();
            })
            .then(function (data) {
                var entries = (data && data.entries) || {};
                return Object.keys(entries).map(function (path) {
                    var entry = entries[path] || {};
                    return {
                        path: path,
                        name: String(entry.name || TEXT.anonymous),
                        message: String(entry.message || ''),
                        contact: String(entry.contact || ''),
                        ts: Number(entry.ts) || 0
                    };
                }).filter(function (item) {
                    return item.message;
                }).sort(function (a, b) {
                    return b.ts - a.ts;
                });
            });
    }

    function post(path, payload) {
        return fetch(BASE + '/' + NS + '/' + path, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        }).then(function (response) {
            if (!response.ok) {
                throw new Error('HTTP ' + response.status);
            }
        });
    }

    function remove(path) {
        return fetch(BASE + '/' + NS + '/' + path, { method: 'DELETE' }).catch(function () {
            /* 清理失败不影响主流程 */
        });
    }

    // 邮件通知：通过 FormSubmit 免费接口把新留言转到管理员邮箱，
    // 失败不影响留言本身（留言已经写入公开留言板）。
    function notifyByEmail(payload) {
        fetch(NOTIFY, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
            body: JSON.stringify({
                _subject: '网站留言板有新留言：' + payload.name,
                _template: 'table',
                称呼: payload.name,
                联系方式: payload.contact || '（未填写）',
                留言内容: payload.message,
                提交时间: new Date(payload.ts).toLocaleString('zh-CN'),
                来源页面: window.location.href
            })
        }).catch(function () {
            /* 通知失败静默处理 */
        });
    }

    // 条目数接近上限时先删掉最旧的几条，避免新留言写不进去
    function pruneIfNeeded() {
        if (items.length < MAX_ENTRIES - 4) {
            return Promise.resolve();
        }
        var victims = items.slice(PRUNE_TO);
        return Promise.all(victims.map(function (item) {
            return remove(item.path);
        })).then(function () {
            items = items.slice(0, PRUNE_TO);
        });
    }

    function refresh() {
        return fetchList().then(function (list) {
            items = list;
            writeCache(list);
            render(list);
        });
    }

    form.addEventListener('submit', function (event) {
        event.preventDefault();
        if (form.elements.website && form.elements.website.value) {
            return;
        }

        var name = form.elements.name.value.trim();
        var contact = form.elements.contact.value.trim();
        var message = form.elements.message.value.trim();

        if (!name) {
            setStatus(TEXT.needName, 'error');
            return;
        }
        if (message.length < 5) {
            setStatus(TEXT.needMessage, 'error');
            return;
        }
        if (Date.now() - lastPost < MIN_INTERVAL) {
            setStatus(TEXT.tooFast, 'error');
            return;
        }

        var ts = Date.now();
        var path = 'm-' + ts + '-' + Math.random().toString(36).slice(2, 7);
        var payload = {
            name: name.slice(0, 20),
            contact: contact.slice(0, 40),
            message: message.slice(0, 300),
            ts: ts
        };

        submitBtn.disabled = true;
        setStatus(TEXT.sending, '');
        pruneIfNeeded()
            .then(function () {
                return post(path, payload);
            })
            .then(function () {
                form.reset();
                lastPost = ts;
                window.localStorage.setItem(LAST_KEY, String(ts));
                setStatus(TEXT.posted, 'ok');
                notifyByEmail(payload);
                return refresh();
            })
            .catch(function () {
                setStatus(TEXT.failed, 'error');
            })
            .then(function () {
                submitBtn.disabled = false;
            });
    });

    setStatus(TEXT.loading, '');
    refresh().then(function () {
        setStatus('', '');
    }).catch(function () {
        items = readCache();
        render(items);
        setStatus(TEXT.offline, 'error');
    });
})();
