/*
 * 产品购买（微信 / 支付宝收款码）
 * 纯静态站点无法直连官方支付接口，这里用收款码弹窗：显示商品、金额与对应收款码，
 * 客户扫码支付后按页面提示联系客服确认订单。
 * 收款码图片放在 images/pay_wechat.png 与 images/pay_alipay.png，缺失时显示占位提示。
 */
(function () {
    'use strict';

    var isZh = (document.documentElement.lang || '').toLowerCase().indexOf('zh') === 0;
    var TEXT = isZh ? {
        order: '订单商品',
        amount: '应付金额',
        wechat: '微信支付',
        alipay: '支付宝',
        tip: '请使用微信或支付宝扫码支付，完成后截图联系客服确认订单：',
        close: '关闭',
        qrMissing: '收款码待上传：请将图片放到 images/pay_wechat.png 或 images/pay_alipay.png',
        currency: '¥'
    } : {
        order: 'Product',
        amount: 'Amount due',
        wechat: 'WeChat Pay',
        alipay: 'Alipay',
        tip: 'Scan the QR code with WeChat or Alipay, then send the receipt to our team to confirm the order:',
        close: 'Close',
        qrMissing: 'QR code not uploaded yet: put it at images/pay_wechat.png or images/pay_alipay.png',
        currency: '¥'
    };
    var QR = {
        wechat: 'images/pay_wechat.png',
        alipay: 'images/pay_alipay.png'
    };

    var style = document.createElement('style');
    style.textContent = [
        '.pay-modal{position:fixed;inset:0;background:rgba(15,23,42,.6);display:none;align-items:center;justify-content:center;z-index:2000;padding:1rem;}',
        '.pay-modal.active{display:flex;}',
        '.pay-dialog{position:relative;background:#fff;border-radius:1rem;width:100%;max-width:26rem;padding:2rem 1.5rem 1.5rem;box-shadow:0 24px 48px rgba(15,23,42,.25);text-align:center;}',
        '.pay-close{position:absolute;top:.5rem;right:.75rem;border:0;background:none;font-size:1.75rem;line-height:1;color:#94a3b8;cursor:pointer;}',
        '.pay-close:hover{color:#1e293b;}',
        '.pay-product{font-size:1.125rem;font-weight:600;color:#1e40af;margin-bottom:.25rem;}',
        '.pay-amount{font-size:1.75rem;font-weight:700;color:#dc2626;margin-bottom:1.25rem;}',
        '.pay-tabs{display:flex;gap:.5rem;justify-content:center;margin-bottom:1.25rem;}',
        '.pay-tab{flex:1;padding:.625rem .75rem;border:1px solid #e2e8f0;background:#f8fafc;border-radius:.5rem;font-size:.95rem;font-weight:600;color:#475569;cursor:pointer;}',
        '.pay-tab.active{border-color:#1e40af;background:#eff6ff;color:#1e40af;}',
        '.pay-qr{width:12rem;height:12rem;margin:0 auto 1rem;border:1px solid #e2e8f0;border-radius:.75rem;display:flex;align-items:center;justify-content:center;overflow:hidden;background:#fff;}',
        '.pay-qr img{width:100%;height:100%;object-fit:contain;}',
        '.pay-qr-hint{padding:1rem;font-size:.8rem;line-height:1.5;color:#94a3b8;}',
        '.pay-tip{font-size:.8rem;line-height:1.6;color:#64748b;}',
        '.pay-tip a{color:#1e40af;text-decoration:none;}',
        '.btn-buy{background-color:#16a34a;border:0;cursor:pointer;font-family:inherit;font-size:inherit;}',
        '.btn-buy:hover{background-color:#15803d;}',
        '@media (max-width:480px){.pay-dialog{padding:1.75rem 1rem 1.25rem;}.pay-qr{width:10rem;height:10rem;}}'
    ].join('');
    document.head.appendChild(style);

    var modal = document.createElement('div');
    modal.className = 'pay-modal';
    modal.innerHTML = [
        '<div class="pay-dialog" role="dialog" aria-modal="true">',
        '  <button type="button" class="pay-close" aria-label="' + TEXT.close + '">&times;</button>',
        '  <p class="pay-product"></p>',
        '  <p class="pay-amount"></p>',
        '  <div class="pay-tabs">',
        '    <button type="button" class="pay-tab active" data-channel="wechat">' + TEXT.wechat + '</button>',
        '    <button type="button" class="pay-tab" data-channel="alipay">' + TEXT.alipay + '</button>',
        '  </div>',
        '  <div class="pay-qr"></div>',
        '  <p class="pay-tip">' + TEXT.tip + '<br><a href="tel:18322134439">18322134439</a> · <a href="mailto:574645820@qq.com">574645820@qq.com</a></p>',
        '</div>'
    ].join('');
    document.body.appendChild(modal);

    var dialog = modal.querySelector('.pay-dialog');
    var productEl = modal.querySelector('.pay-product');
    var amountEl = modal.querySelector('.pay-amount');
    var qrBox = modal.querySelector('.pay-qr');
    var tabs = modal.querySelectorAll('.pay-tab');
    var channel = 'wechat';

    function formatPrice(value) {
        var num = Number(value);
        if (!isFinite(num)) {
            return TEXT.currency + '--';
        }
        return TEXT.currency + num.toLocaleString(isZh ? 'zh-CN' : 'en-US');
    }

    function showQr() {
        qrBox.innerHTML = '';
        var img = document.createElement('img');
        img.alt = channel === 'wechat' ? 'WeChat Pay QR code' : 'Alipay QR code';
        img.onerror = function () {
            qrBox.innerHTML = '<p class="pay-qr-hint">' + TEXT.qrMissing + '</p>';
        };
        img.src = QR[channel];
        qrBox.appendChild(img);
    }

    function setChannel(next) {
        channel = next;
        tabs.forEach(function (tab) {
            tab.classList.toggle('active', tab.getAttribute('data-channel') === channel);
        });
        showQr();
    }

    function open(name, price) {
        productEl.textContent = name;
        amountEl.textContent = TEXT.amount + ' ' + formatPrice(price);
        setChannel('wechat');
        modal.classList.add('active');
        document.body.style.overflow = 'hidden';
    }

    function close() {
        modal.classList.remove('active');
        document.body.style.overflow = '';
    }

    tabs.forEach(function (tab) {
        tab.addEventListener('click', function () {
            setChannel(tab.getAttribute('data-channel'));
        });
    });

    modal.addEventListener('click', function (event) {
        if (!dialog.contains(event.target)) {
            close();
        }
    });
    modal.querySelector('.pay-close').addEventListener('click', close);
    document.addEventListener('keydown', function (event) {
        if (event.key === 'Escape' && modal.classList.contains('active')) {
            close();
        }
    });

    // 事件委托：轮播会自动克隆卡片，克隆出的购买按钮同样需要可点击
    document.addEventListener('click', function (event) {
        var button = event.target.closest ? event.target.closest('[data-buy]') : null;
        if (!button) {
            return;
        }
        open(button.getAttribute('data-name') || '', button.getAttribute('data-price') || '0');
    });
})();
