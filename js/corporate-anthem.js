/*
 * 企业文化 ·《长城之上》沉浸式体验
 * 纯前端实现：点击栏目按钮后进入全屏画卷（山海经意象 + 长城剪影），
 * 同时用 Web Audio 实时合成一段五声音阶原创器乐，并随音乐滚动歌词。
 * 后续若要换成真人录音：把音频放到 audio/anthem.mp3，并在 startPlayback 里改用 <audio>。
 */
(function () {
    'use strict';

    var isZh = (document.documentElement.lang || '').toLowerCase().indexOf('zh') === 0;

    var TEXT = isZh ? {
        kicker: '企业文化',
        title: '长城之上',
        hint: '点击画面或按空格键播放 / 暂停',
        play: '播放',
        pause: '暂停',
        mute: '静音',
        unmute: '取消静音',
        close: '退出沉浸',
        replay: '重新播放',
        noAudio: '当前浏览器不支持音频合成，仅展示画面与歌词。'
    } : {
        kicker: 'Corporate Culture',
        title: 'Above the Great Wall',
        hint: 'Click the scene or press space to play / pause',
        play: 'Play',
        pause: 'Pause',
        mute: 'Mute',
        unmute: 'Unmute',
        close: 'Exit',
        replay: 'Replay',
        noAudio: 'This browser does not support audio synthesis; showing visuals and lyrics only.'
    };

    // 歌词时间轴（秒）。基调意象：长城 + 山海经（鲲、鹏、沧海、星图）
    var LYRICS = isZh ? [
        { t: 5, text: '沧海东来，云起八荒' },
        { t: 12, text: '一脉青山，卧成脊梁' },
        { t: 19, text: '石缝里刻着先民的呼吸' },
        { t: 26, text: '星图落在秦时的城墙' },
        { t: 33, text: '山经有鲲，化鹏而上' },
        { t: 40, text: '越过千秋，仍在仰望' },
        { t: 47, text: '我以砖石缝补风雨' },
        { t: 54, text: '你以长河照亮方向' },
        { t: 63, text: '山海为卷，长城为章' },
        { t: 72, text: '一步一光，走向远方' }
    ] : [
        { t: 5, text: 'From the eastern sea, clouds rise over all lands' },
        { t: 12, text: 'A ridge of green hills lies down as our backbone' },
        { t: 19, text: 'In the seams of stone breathe the first ancestors' },
        { t: 26, text: 'Star charts settle on the walls of Qin' },
        { t: 33, text: 'The Kun of Shanhaijing becomes Peng and soars' },
        { t: 40, text: 'Across a thousand autumns we still look up' },
        { t: 47, text: 'With brick and stone we mend the wind and rain' },
        { t: 54, text: 'With a long river you light the way' },
        { t: 63, text: 'Shanhai is the scroll, the Great Wall the chapter' },
        { t: 72, text: 'Step by step, a light toward the distance' }
    ];

    // ---------- 音乐数据 ----------
    var BPM = 60;
    var BEAT = 60 / BPM;
    var BAR = BEAT * 4;

    var CHORDS = {
        D: [50, 57, 62, 66],
        A: [45, 52, 57, 61],
        Bm: [47, 54, 59, 62],
        G: [43, 50, 55, 59]
    };

    var PROGRESSION = ['D', 'A', 'Bm', 'G', 'D', 'A', 'G', 'D',
        'D', 'A', 'Bm', 'G', 'D', 'A', 'G', 'D',
        'Bm', 'G', 'D', 'A', 'D'];

    // 每小节旋律：[拍, MIDI 音高, 时值(拍)]
    var MELODY = [
        [[0, 69, 1.5], [2, 71, 1], [3, 74, 1]],
        [[0, 76, 1.5], [2, 73, 1], [3, 71, 1]],
        [[0, 74, 1.5], [2, 71, 1], [3, 69, 1]],
        [[0, 71, 2], [2, 74, 2]],
        [[0, 69, 1], [1, 71, 1], [2, 74, 1.5], [3.5, 76, 0.5]],
        [[0, 73, 1], [1, 76, 1], [2, 78, 1.5], [3.5, 76, 0.5]],
        [[0, 74, 1], [1, 71, 1], [2, 69, 1.5], [3.5, 71, 0.5]],
        [[0, 69, 2], [2, 66, 1], [3, 69, 1]],
        [[0, 74, 1], [1, 76, 1], [2, 78, 1.5], [3, 81, 1]],
        [[0, 76, 1], [1, 78, 1], [2, 81, 1.5], [3, 78, 1]],
        [[0, 74, 1], [1, 71, 1], [2, 74, 1.5], [3, 76, 1]],
        [[0, 71, 1], [1, 74, 1], [2, 71, 1.5], [3, 69, 1]],
        [[0, 74, 1], [1, 76, 1], [2, 78, 1], [3, 81, 1]],
        [[0, 78, 1.5], [2, 76, 1], [3, 73, 1]],
        [[0, 71, 1.5], [2, 74, 1], [3, 71, 1]],
        [[0, 69, 3]],
        [[0, 71, 1], [1, 74, 1], [2, 71, 1.5], [3, 69, 1]],
        [[0, 71, 1.5], [2, 69, 1], [3, 66, 1]],
        [[0, 69, 2], [2, 71, 2]],
        [[0, 73, 2], [2, 69, 2]],
        [[0, 62, 4]]
    ];

    var DURATION = PROGRESSION.length * BAR;

    var buttons = document.querySelectorAll('[data-anthem-open]');
    if (!buttons.length) {
        return;
    }

    var root = null;
    var lyricEl = null;
    var progressEl = null;
    var timeEl = null;
    var toggleBtn = null;
    var muteBtn = null;
    var hintEl = null;

    var ctx = null;
    var master = null;
    var delaySend = null;
    var noiseBuffer = null;
    var score = null;
    var scheduler = null;
    var raf = null;
    var index = 0;
    var playing = false;
    var muted = false;
    var ended = false;
    var elapsedBase = 0;
    var startedAt = 0;
    var lineIndex = -1;

    function midi(n) {
        return 440 * Math.pow(2, (n - 69) / 12);
    }

    function clockNow() {
        return ctx ? ctx.currentTime : (window.performance ? window.performance.now() / 1000 : Date.now() / 1000);
    }

    function elapsed() {
        if (!playing) {
            return elapsedBase;
        }
        return elapsedBase + (clockNow() - startedAt);
    }

    function formatTime(sec) {
        var total = Math.max(0, Math.round(sec));
        var m = Math.floor(total / 60);
        var s = total % 60;
        return m + ':' + (s < 10 ? '0' + s : s);
    }

    // ---------- 场景 ----------
    function stars() {
        var out = '';
        var seed = 7;
        for (var i = 0; i < 60; i++) {
            seed = (seed * 9301 + 49297) % 233280;
            var x = (seed / 233280) * 1600;
            seed = (seed * 9301 + 49297) % 233280;
            var y = (seed / 233280) * 430 + 20;
            seed = (seed * 9301 + 49297) % 233280;
            var r = (seed / 233280) * 1.6 + 0.6;
            var d = ((i % 9) * 0.7).toFixed(1);
            out += '<circle cx="' + x.toFixed(0) + '" cy="' + y.toFixed(0) + '" r="' + r.toFixed(1) +
                '" fill="#dce9ff" opacity="0.7" style="animation-delay:' + d + 's"></circle>';
        }
        return out;
    }

    function sceneMarkup() {
        return [
            '<svg class="anthem-svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice" aria-hidden="true">',
            '<defs>',
            '<linearGradient id="anthemSky" x1="0" y1="0" x2="0" y2="1">',
            '<stop offset="0" stop-color="#040a18"/><stop offset="0.38" stop-color="#0a1f40"/>',
            '<stop offset="0.62" stop-color="#14475f"/><stop offset="1" stop-color="#2a7285"/>',
            '</linearGradient>',
            '<radialGradient id="anthemSun">',
            '<stop offset="0" stop-color="#fff3d2"/><stop offset="0.45" stop-color="#ffc37c"/>',
            '<stop offset="1" stop-color="#ff8f4a" stop-opacity="0.12"/>',
            '</radialGradient>',
            '<filter id="anthemBlur" x="-40%" y="-40%" width="180%" height="180%">',
            '<feGaussianBlur stdDeviation="20"></feGaussianBlur></filter>',
            '</defs>',
            '<rect width="1600" height="900" fill="url(#anthemSky)"></rect>',
            '<g class="anthem-stars">' + stars() + '</g>',
            '<circle class="anthem-sun-glow" cx="1180" cy="252" r="210" fill="url(#anthemSun)" opacity="0.6" filter="url(#anthemBlur)"></circle>',
            '<circle class="anthem-sun" cx="1180" cy="252" r="84" fill="#ffeccb" opacity="0.92"></circle>',
            // 云带
            '<g class="anthem-clouds" opacity="0.5">',
            '<path class="anthem-cloud c1" d="M-200,180 C60,150 220,196 420,176 C620,156 760,196 980,178 C1200,160 1380,196 1620,176 L1620,214 C1380,232 1200,198 980,214 C760,230 620,192 420,212 C220,232 60,188 -200,216 Z" fill="#8fc7e6" opacity="0.18"></path>',
            '<path class="anthem-cloud c2" d="M-200,318 C80,292 260,336 480,314 C700,292 860,334 1080,314 C1300,294 1460,332 1660,312 L1660,344 C1460,364 1300,326 1080,346 C860,366 700,324 480,346 C260,368 80,324 -200,350 Z" fill="#a8d8ef" opacity="0.13"></path>',
            '</g>',
            // 远山
            '<path class="anthem-mount far" d="M0,646 L96,566 L176,606 L262,520 L362,600 L472,542 L566,604 L656,548 L764,610 L862,556 L962,614 L1082,560 L1202,618 L1312,566 L1422,622 L1522,578 L1600,626 L1600,900 L0,900 Z" fill="#0f2f4e" opacity="0.9"></path>',
            // 中景山脊（长城所在）
            '<path class="anthem-mount mid" d="M0,704 L142,622 L252,670 L382,596 L502,662 L642,606 L782,670 L902,614 L1042,674 L1182,622 L1322,682 L1462,630 L1600,684 L1600,900 L0,900 Z" fill="#0a2138"></path>',
            // 长城剪影
            '<g class="anthem-wall">',
            '<path d="M-20,660 C160,612 262,636 382,586 C502,536 602,548 722,520 C862,488 982,514 1122,548 C1262,582 1402,606 1620,640" fill="none" stroke="#07182a" stroke-width="17" stroke-linecap="round"></path>',
            '<path d="M-20,660 C160,612 262,636 382,586 C502,536 602,548 722,520 C862,488 982,514 1122,548 C1262,582 1402,606 1620,640" fill="none" stroke="#07182a" stroke-width="17" stroke-dasharray="11 13" transform="translate(0,-13)"></path>',
            '<rect x="238" y="592" width="26" height="46" fill="#07182a"></rect>',
            '<rect x="548" y="512" width="26" height="46" fill="#07182a"></rect>',
            '<rect x="862" y="478" width="26" height="46" fill="#07182a"></rect>',
            '<rect x="1186" y="532" width="26" height="46" fill="#07182a"></rect>',
            '<rect x="1442" y="588" width="26" height="46" fill="#07182a"></rect>',
            '</g>',
            // 鲲：山海经意象，缓缓越过天幕
            '<g class="anthem-whale" opacity="0.5">',
            '<g class="anthem-whale-bob">',
            '<path d="M12,86 C58,44 140,18 226,34 C286,45 336,70 356,96 C330,104 300,100 282,90 C254,128 190,150 128,136 C82,126 44,110 12,86 Z M356,96 C384,72 412,64 426,72 C406,88 392,98 376,104 Z" fill="#08243a"></path>',
            '</g></g>',
            // 鹏鸟
            '<g class="anthem-birds" opacity="0.55">',
            '<path class="bird b1" d="M0,0 q11,-9 22,0 q-11,-4 -22,0" fill="#0a2438"></path>',
            '<path class="bird b2" d="M0,0 q9,-7 18,0 q-9,-3 -18,0" fill="#0a2438"></path>',
            '<path class="bird b3" d="M0,0 q7,-6 14,0 q-7,-3 -14,0" fill="#0a2438"></path>',
            '</g>',
            // 沧海
            '<g class="anthem-sea">',
            '<path class="anthem-wave w1" d="M-400,724 C-200,702 0,748 200,722 C400,696 600,748 800,722 C1000,696 1200,748 1400,722 C1600,696 1800,748 2000,722 L2000,900 L-400,900 Z" fill="#0d2c46"></path>',
            '<path class="anthem-wave w2" d="M-400,772 C-180,748 20,792 240,768 C460,744 660,792 880,768 C1100,744 1300,792 1520,768 C1700,748 1860,788 2000,772 L2000,900 L-400,900 Z" fill="#0a2337" opacity="0.9"></path>',
            '<path class="anthem-wave w3" d="M-400,826 C-180,806 40,844 280,822 C520,800 720,844 960,822 C1200,800 1400,844 1640,822 C1800,806 1920,840 2000,826 L2000,900 L-400,900 Z" fill="#061726" opacity="0.95"></path>',
            '</g>',
            // 前景松影
            '<path d="M0,900 L0,798 L34,834 L62,786 L96,842 L128,802 L156,900 Z" fill="#04101b"></path>',
            '<path d="M1600,900 L1600,806 L1566,840 L1538,792 L1504,848 L1472,808 L1444,900 Z" fill="#04101b"></path>',
            '</svg>'
        ].join('');
    }

    function styleMarkup() {
        return [
            '.anthem-open{display:inline-flex;align-items:center;gap:.6rem;padding:.85rem 1.75rem;border:1px solid rgba(255,255,255,.45);border-radius:9999px;background:rgba(255,255,255,.08);color:#fff;font-size:1rem;font-weight:600;font-family:inherit;cursor:pointer;transition:background-color .3s ease,border-color .3s ease,transform .3s ease;}',
            '.anthem-open:hover{background:rgba(255,255,255,.18);border-color:#fff;transform:translateY(-2px);}',
            '.anthem{position:fixed;inset:0;z-index:1500;background:#040a18;color:#eaf3ff;opacity:0;visibility:hidden;transition:opacity .55s ease,visibility .55s ease;overflow:hidden;}',
            '.anthem.open{opacity:1;visibility:visible;}',
            '.anthem-svg{position:absolute;inset:0;width:100%;height:100%;display:block;}',
            '.anthem-stars circle{animation:anthemTwinkle 4.5s ease-in-out infinite;}',
            '@keyframes anthemTwinkle{0%,100%{opacity:.15;}50%{opacity:.9;}}',
            '.anthem-sun{animation:anthemSunPulse 9s ease-in-out infinite;}',
            '.anthem-sun-glow{animation:anthemSunPulse 9s ease-in-out infinite;animation-delay:-2s;}',
            '@keyframes anthemSunPulse{0%,100%{opacity:.55;transform:scale(1);transform-origin:1180px 252px;}50%{opacity:.82;transform:scale(1.06);transform-origin:1180px 252px;}}',
            '.anthem-cloud.c1{animation:anthemCloudA 58s linear infinite;}',
            '.anthem-cloud.c2{animation:anthemCloudB 74s linear infinite;}',
            '@keyframes anthemCloudA{0%{transform:translateX(-70px);}50%{transform:translateX(70px);}100%{transform:translateX(-70px);}}',
            '@keyframes anthemCloudB{0%{transform:translateX(90px);}50%{transform:translateX(-90px);}100%{transform:translateX(90px);}}',
            '.anthem-mount.far{animation:anthemDriftA 42s ease-in-out infinite;}',
            '.anthem-mount.mid{animation:anthemDriftB 34s ease-in-out infinite;}',
            '@keyframes anthemDriftA{0%,100%{transform:translateX(0);}50%{transform:translateX(-16px);}}',
            '@keyframes anthemDriftB{0%,100%{transform:translateX(0);}50%{transform:translateX(12px);}}',
            '.anthem-whale{animation:anthemSwim 52s linear infinite;}',
            '.anthem-whale-bob{animation:anthemBob 7s ease-in-out infinite;}',
            '@keyframes anthemSwim{0%{transform:translate(-460px,120px);}100%{transform:translate(2000px,40px);}}',
            '@keyframes anthemBob{0%,100%{transform:translateY(0) rotate(-2deg);}50%{transform:translateY(-16px) rotate(2deg);}}',
            '.anthem-birds .bird{transform-box:fill-box;}',
            '.anthem-birds .b1{animation:anthemFlyA 26s linear infinite;}',
            '.anthem-birds .b2{animation:anthemFlyB 33s linear infinite;animation-delay:-6s;}',
            '.anthem-birds .b3{animation:anthemFlyC 21s linear infinite;animation-delay:-11s;}',
            '@keyframes anthemFlyA{0%{transform:translate(320px,300px) scale(1.6);}100%{transform:translate(1500px,190px) scale(1.6);}}',
            '@keyframes anthemFlyB{0%{transform:translate(120px,232px) scale(1.1);}100%{transform:translate(1400px,300px) scale(1.1);}}',
            '@keyframes anthemFlyC{0%{transform:translate(760px,352px) scale(.85);}100%{transform:translate(1600px,258px) scale(.85);}}',
            '.anthem-wave{animation:anthemWave 17s ease-in-out infinite;}',
            '.anthem-wave.w2{animation-duration:23s;animation-direction:reverse;}',
            '.anthem-wave.w3{animation-duration:29s;}',
            '@keyframes anthemWave{0%,100%{transform:translateX(0);}50%{transform:translateX(-120px);}}',
            '.anthem-vignette{position:absolute;inset:0;pointer-events:none;background:radial-gradient(ellipse at 50% 46%,rgba(4,10,24,0) 34%,rgba(4,10,24,.55) 72%,rgba(4,10,24,.92) 100%);}',
            '.anthem-ui{position:absolute;inset:0;display:flex;flex-direction:column;justify-content:space-between;padding:clamp(1.25rem,4vw,3rem);pointer-events:none;}',
            '.anthem-ui > *{pointer-events:auto;}',
            '.anthem-head{display:flex;align-items:baseline;gap:.75rem;}',
            '.anthem-kicker{font-size:.8rem;letter-spacing:.32em;text-transform:uppercase;color:#9fc4e0;}',
            '.anthem-title{font-size:clamp(1.4rem,3.4vw,2.1rem);font-weight:700;letter-spacing:.12em;color:#fff;font-family:"Songti SC","Noto Serif SC",Georgia,serif;}',
            '.anthem-lyric{margin:0;text-align:center;font-family:"Songti SC","Noto Serif SC",Georgia,serif;font-size:clamp(1.35rem,4.4vw,3rem);line-height:1.6;letter-spacing:.16em;color:#f6ecd7;text-shadow:0 4px 28px rgba(0,0,0,.55);opacity:0;transform:translateY(14px);transition:opacity .9s ease,transform .9s ease;padding:0 1rem;}',
            '.anthem-lyric.in{opacity:1;transform:translateY(0);}',
            '.anthem-bar{display:flex;align-items:center;gap:.9rem;flex-wrap:wrap;}',
            '.anthem-btn{width:2.6rem;height:2.6rem;border-radius:50%;border:1px solid rgba(255,255,255,.35);background:rgba(255,255,255,.1);color:#eaf3ff;display:flex;align-items:center;justify-content:center;cursor:pointer;padding:0;transition:background-color .25s ease,border-color .25s ease;}',
            '.anthem-btn:hover{background:rgba(255,255,255,.24);border-color:#fff;}',
            '.anthem-btn.close{margin-left:auto;}',
            '.anthem-progress{flex:1 1 12rem;min-width:6rem;height:4px;border-radius:9999px;background:rgba(255,255,255,.2);overflow:hidden;}',
            '.anthem-progress i{display:block;height:100%;width:0;background:linear-gradient(90deg,#ffd9a0,#7fc9e8);transition:width .3s linear;}',
            '.anthem-time{font-size:.8rem;color:#9fc4e0;font-variant-numeric:tabular-nums;}',
            '.anthem-hint{position:absolute;left:50%;bottom:clamp(5.5rem,12vh,7.5rem);transform:translateX(-50%);font-size:.78rem;color:rgba(234,243,255,.55);white-space:nowrap;}',
            '@media (max-width:640px){.anthem-hint{display:none;}.anthem-lyric{letter-spacing:.08em;}}'
        ].join('');
    }

    function buildOverlay() {
        var style = document.createElement('style');
        style.textContent = styleMarkup();
        document.head.appendChild(style);

        root = document.createElement('div');
        root.className = 'anthem';
        root.setAttribute('role', 'dialog');
        root.setAttribute('aria-modal', 'true');
        root.setAttribute('aria-label', TEXT.kicker + ' ' + TEXT.title);
        root.innerHTML = [
            sceneMarkup(),
            '<div class="anthem-vignette"></div>',
            '<div class="anthem-ui">',
            '  <div class="anthem-head"><span class="anthem-kicker">' + TEXT.kicker + '</span><span class="anthem-title">' + TEXT.title + '</span></div>',
            '  <p class="anthem-lyric"></p>',
            '  <div>',
            '    <p class="anthem-hint">' + TEXT.hint + '</p>',
            '    <div class="anthem-bar">',
            '      <button type="button" class="anthem-btn" data-act="toggle" aria-label="' + TEXT.play + '"></button>',
            '      <button type="button" class="anthem-btn" data-act="mute" aria-label="' + TEXT.mute + '"></button>',
            '      <div class="anthem-progress"><i></i></div>',
            '      <span class="anthem-time">0:00 / ' + formatTime(DURATION) + '</span>',
            '      <button type="button" class="anthem-btn close" data-act="close" aria-label="' + TEXT.close + '"></button>',
            '    </div>',
            '  </div>',
            '</div>'
        ].join('');
        document.body.appendChild(root);

        lyricEl = root.querySelector('.anthem-lyric');
        progressEl = root.querySelector('.anthem-progress i');
        timeEl = root.querySelector('.anthem-time');
        toggleBtn = root.querySelector('[data-act="toggle"]');
        muteBtn = root.querySelector('[data-act="mute"]');
        hintEl = root.querySelector('.anthem-hint');

        root.querySelector('[data-act="close"]').innerHTML = ICON_CLOSE;
        root.querySelector('[data-act="close"]').addEventListener('click', close);
        toggleBtn.addEventListener('click', toggle);
        muteBtn.addEventListener('click', function () {
            muted = !muted;
            if (master) {
                master.gain.setTargetAtTime(muted ? 0 : 0.9, ctx.currentTime, 0.2);
            }
            paintMute();
        });
        root.addEventListener('click', function (event) {
            // 点击画面空白处播放 / 暂停，点击控制条区域不触发
            if (event.target.closest('.anthem-ui')) {
                return;
            }
            toggle();
        });
        document.addEventListener('keydown', function (event) {
            if (!root.classList.contains('open')) {
                return;
            }
            if (event.key === 'Escape') {
                close();
            } else if (event.code === 'Space') {
                event.preventDefault();
                toggle();
            }
        });

        paintToggle();
        paintMute();
    }

    var ICON_PLAY = '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><path d="M8 5l12 7-12 7z"></path></svg>';
    var ICON_PAUSE = '<svg viewBox="0 0 24 24" width="18" height="18" fill="currentColor" aria-hidden="true"><rect x="6" y="5" width="4" height="14"></rect><rect x="14" y="5" width="4" height="14"></rect></svg>';
    var ICON_VOLUME = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z"></path><path d="M17 9a4 4 0 0 1 0 6"></path></svg>';
    var ICON_MUTED = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 9v6h4l5 4V5L8 9H4z"></path><path d="M17 9l4 6M21 9l-4 6"></path></svg>';
    var ICON_CLOSE = '<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"></path></svg>';

    function paintToggle() {
        if (!toggleBtn) {
            return;
        }
        toggleBtn.innerHTML = playing ? ICON_PAUSE : ICON_PLAY;
        toggleBtn.setAttribute('aria-label', playing ? TEXT.pause : (ended ? TEXT.replay : TEXT.play));
    }

    function paintMute() {
        if (!muteBtn) {
            return;
        }
        muteBtn.innerHTML = muted ? ICON_MUTED : ICON_VOLUME;
        muteBtn.setAttribute('aria-label', muted ? TEXT.unmute : TEXT.mute);
    }

    // ---------- 音频合成 ----------
    function ensureAudio() {
        if (ctx) {
            return true;
        }
        try {
            var Ctor = window.AudioContext || window.webkitAudioContext;
            if (!Ctor) {
                if (hintEl) {
                    hintEl.textContent = TEXT.noAudio;
                }
                return false;
            }
            ctx = new Ctor();
            master = ctx.createGain();
            master.gain.value = 0.9;
            master.connect(ctx.destination);

            // 简易空间感：反馈延迟
            var delay = ctx.createDelay(1);
            delay.delayTime.value = 0.33;
            var feedback = ctx.createGain();
            feedback.gain.value = 0.3;
            var wet = ctx.createGain();
            wet.gain.value = 0.32;
            delay.connect(feedback);
            feedback.connect(delay);
            delay.connect(wet);
            wet.connect(master);
            delaySend = delay;

            var length = Math.floor(ctx.sampleRate * 0.4);
            noiseBuffer = ctx.createBuffer(1, length, ctx.sampleRate);
            var data = noiseBuffer.getChannelData(0);
            for (var i = 0; i < length; i++) {
                data[i] = (Math.random() * 2 - 1) * (1 - i / length);
            }

            score = buildScore();
            return true;
        } catch (error) {
            // 部分浏览器 / 无声卡环境不允许创建音频上下文，此时只播放画面与歌词
            ctx = null;
            master = null;
            delaySend = null;
            score = null;
            noiseBuffer = null;
            if (hintEl) {
                hintEl.textContent = TEXT.noAudio;
            }
            return false;
        }
    }

    function buildScore() {
        var list = [];
        PROGRESSION.forEach(function (name, i) {
            var t0 = i * BAR;
            var chord = CHORDS[name];
            chord.forEach(function (note) {
                list.push({ t: t0, kind: 'pad', freq: midi(note + 12), dur: BAR * 0.98 });
            });
            list.push({ t: t0, kind: 'bass', freq: midi(chord[0] - 12), dur: BAR * 0.92 });
            (MELODY[i] || []).forEach(function (n) {
                list.push({ t: t0 + n[0] * BEAT, kind: 'pluck', freq: midi(n[1]), dur: n[2] * BEAT });
            });
            if (i >= 4 && i <= 19) {
                list.push({ t: t0, kind: 'kick' });
                list.push({ t: t0 + 2 * BEAT, kind: 'kick' });
                [0.5, 1.5, 2.5, 3.5].forEach(function (beat) {
                    list.push({ t: t0 + beat * BEAT, kind: 'shaker' });
                });
            }
        });
        list.sort(function (a, b) {
            return a.t - b.t;
        });
        return list;
    }

    function playPad(freq, when, dur) {
        var osc = ctx.createOscillator();
        var gain = ctx.createGain();
        var filter = ctx.createBiquadFilter();
        osc.type = 'sine';
        osc.frequency.value = freq;
        filter.type = 'lowpass';
        filter.frequency.value = 1750;
        gain.gain.setValueAtTime(0, when);
        gain.gain.linearRampToValueAtTime(0.055, when + 1.1);
        gain.gain.linearRampToValueAtTime(0.042, when + dur * 0.72);
        gain.gain.linearRampToValueAtTime(0, when + dur);
        osc.connect(filter);
        filter.connect(gain);
        gain.connect(master);
        osc.start(when);
        osc.stop(when + dur + 0.15);
    }

    function playPluck(freq, when, dur) {
        var osc = ctx.createOscillator();
        var over = ctx.createOscillator();
        var gain = ctx.createGain();
        var overGain = ctx.createGain();
        osc.type = 'triangle';
        osc.frequency.value = freq;
        over.type = 'sine';
        over.frequency.value = freq * 2.005;
        overGain.gain.value = 0.32;
        gain.gain.setValueAtTime(0.0001, when);
        gain.gain.linearRampToValueAtTime(0.17, when + 0.012);
        gain.gain.exponentialRampToValueAtTime(0.0008, when + Math.max(0.7, dur));
        osc.connect(gain);
        over.connect(overGain);
        overGain.connect(gain);
        gain.connect(master);
        if (delaySend) {
            gain.connect(delaySend);
        }
        osc.start(when);
        osc.stop(when + Math.max(1, dur) + 0.4);
        over.start(when);
        over.stop(when + Math.max(1, dur) + 0.4);
    }

    function playBass(freq, when, dur) {
        var osc = ctx.createOscillator();
        var gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.value = freq;
        gain.gain.setValueAtTime(0, when);
        gain.gain.linearRampToValueAtTime(0.16, when + 0.5);
        gain.gain.linearRampToValueAtTime(0, when + dur);
        osc.connect(gain);
        gain.connect(master);
        osc.start(when);
        osc.stop(when + dur + 0.1);
    }

    function playKick(when) {
        var osc = ctx.createOscillator();
        var gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(112, when);
        osc.frequency.exponentialRampToValueAtTime(44, when + 0.26);
        gain.gain.setValueAtTime(0.0001, when);
        gain.gain.exponentialRampToValueAtTime(0.22, when + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.55);
        osc.connect(gain);
        gain.connect(master);
        osc.start(when);
        osc.stop(when + 0.6);
    }

    function playShaker(when) {
        var src = ctx.createBufferSource();
        var gain = ctx.createGain();
        var filter = ctx.createBiquadFilter();
        src.buffer = noiseBuffer;
        filter.type = 'highpass';
        filter.frequency.value = 4200;
        gain.gain.setValueAtTime(0.0001, when);
        gain.gain.exponentialRampToValueAtTime(0.05, when + 0.01);
        gain.gain.exponentialRampToValueAtTime(0.0001, when + 0.16);
        src.connect(filter);
        filter.connect(gain);
        gain.connect(master);
        src.start(when);
        src.stop(when + 0.2);
    }

    function schedule(note, when) {
        if (note.kind === 'pad') {
            playPad(note.freq, when, note.dur);
        } else if (note.kind === 'bass') {
            playBass(note.freq, when, note.dur);
        } else if (note.kind === 'pluck') {
            playPluck(note.freq, when, note.dur);
        } else if (note.kind === 'kick') {
            playKick(when);
        } else if (note.kind === 'shaker') {
            playShaker(when);
        }
    }

    function tick() {
        if (!playing || !ctx || !score) {
            return;
        }
        var horizon = elapsed() + 0.55;
        while (index < score.length && score[index].t < horizon) {
            var note = score[index];
            var when = startedAt + note.t;
            if (when > ctx.currentTime - 0.05) {
                schedule(note, Math.max(when, ctx.currentTime));
            }
            index += 1;
        }
    }

    // ---------- 播放控制 ----------
    function startPlayback(from) {
        ensureAudio();
        elapsedBase = Math.max(0, Math.min(from, DURATION));
        startedAt = clockNow();
        playing = true;
        ended = false;
        index = 0;
        if (ctx && score) {
            try {
                while (index < score.length && score[index].t < elapsedBase) {
                    index += 1;
                }
                if (ctx.state === 'suspended') {
                    ctx.resume();
                }
                master.gain.cancelScheduledValues(ctx.currentTime);
                master.gain.setValueAtTime(muted ? 0 : 0.0001, ctx.currentTime);
                if (!muted) {
                    master.gain.linearRampToValueAtTime(0.9, ctx.currentTime + 0.9);
                }
                if (scheduler) {
                    window.clearInterval(scheduler);
                }
                scheduler = window.setInterval(tick, 120);
                tick();
            } catch (error) {
                // 音频异常不影响歌词与画面推进
                scheduler = null;
            }
        }
        paintToggle();
        loop();
    }

    function pausePlayback() {
        elapsedBase = elapsed();
        playing = false;
        if (scheduler) {
            window.clearInterval(scheduler);
            scheduler = null;
        }
        if (ctx && master) {
            master.gain.cancelScheduledValues(ctx.currentTime);
            master.gain.setTargetAtTime(0, ctx.currentTime, 0.12);
        }
        paintToggle();
    }

    function finish() {
        playing = false;
        ended = true;
        elapsedBase = DURATION;
        if (scheduler) {
            window.clearInterval(scheduler);
            scheduler = null;
        }
        if (ctx && master) {
            master.gain.setTargetAtTime(0, ctx.currentTime, 0.4);
        }
        paintToggle();
    }

    function toggle() {
        if (playing) {
            pausePlayback();
            return;
        }
        if (ended || elapsedBase >= DURATION - 0.2) {
            startPlayback(0);
        } else {
            startPlayback(elapsedBase);
        }
    }

    function loop() {
        if (raf) {
            window.cancelAnimationFrame(raf);
        }
        var step = function () {
            if (!root || !root.classList.contains('open')) {
                return;
            }
            var now = elapsed();
            var pct = Math.min(100, (now / DURATION) * 100);
            if (progressEl) {
                progressEl.style.width = pct + '%';
            }
            if (timeEl) {
                timeEl.textContent = formatTime(Math.min(now, DURATION)) + ' / ' + formatTime(DURATION);
            }
            showLyricAt(now);
            if (now >= DURATION && playing) {
                finish();
            }
            raf = window.requestAnimationFrame(step);
        };
        raf = window.requestAnimationFrame(step);
    }

    function showLyricAt(time) {
        if (!lyricEl) {
            return;
        }
        var next = -1;
        for (var i = 0; i < LYRICS.length; i++) {
            if (time >= LYRICS[i].t) {
                next = i;
            }
        }
        if (next === lineIndex) {
            return;
        }
        lineIndex = next;
        lyricEl.classList.remove('in');
        window.setTimeout(function () {
            lyricEl.textContent = next >= 0 ? LYRICS[next].text : '';
            lyricEl.classList.add('in');
        }, next >= 0 ? 320 : 0);
    }

    function open() {
        if (!root) {
            buildOverlay();
        }
        document.body.style.overflow = 'hidden';
        root.classList.add('open');
        lineIndex = -1;
        elapsedBase = 0;
        startPlayback(0);
        // 即使音频不可用也保证画面与歌词推进
        loop();
    }

    function close() {
        if (!root) {
            return;
        }
        pausePlayback();
        root.classList.remove('open');
        document.body.style.overflow = '';
        if (raf) {
            window.cancelAnimationFrame(raf);
            raf = null;
        }
    }

    buttons.forEach(function (button) {
        button.addEventListener('click', function (event) {
            // 导航栏中的链接不要跳转锚点，直接进入沉浸体验
            event.preventDefault();
            open();
        });
    });
})();
