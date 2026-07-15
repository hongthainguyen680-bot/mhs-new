(() => {
  'use strict';

  const menuButton = document.querySelector('.menu-toggle');
  const nav = document.querySelector('.main-nav');
  const menuIcon = menuButton?.querySelector('use');

  function closeMenu() {
    if (!nav || !menuButton) return;
    nav.classList.remove('open');
    document.body.classList.remove('menu-open');
    menuButton.setAttribute('aria-expanded', 'false');
    menuButton.setAttribute('aria-label', 'Mở menu');
    menuIcon?.setAttribute('href', '#i-menu');
  }

  menuButton?.addEventListener('click', () => {
    const isOpen = nav.classList.toggle('open');
    document.body.classList.toggle('menu-open', isOpen);
    menuButton.setAttribute('aria-expanded', String(isOpen));
    menuButton.setAttribute('aria-label', isOpen ? 'Đóng menu' : 'Mở menu');
    menuIcon?.setAttribute('href', isOpen ? '#i-close' : '#i-menu');
  });

  nav?.querySelectorAll('a').forEach(link => link.addEventListener('click', closeMenu));
  window.addEventListener('resize', () => {
    if (window.innerWidth > 820) closeMenu();
  });

  // Slider dùng chung cho thương hiệu và ca sửa thực tế.
  const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  function initCarousel(root) {
    const track = root.querySelector('[data-carousel-track]');
    const prev = root.querySelector('.carousel-btn.prev');
    const next = root.querySelector('.carousel-btn.next');
    const dots = root.parentElement?.querySelector('[data-carousel-dots]');
    const cards = track ? Array.from(track.children) : [];
    const intervalMs = Number(root.dataset.autoplay) || 4000;
    let timer = null;
    let resumeTimer = null;
    let positions = [0];
    let currentIndex = 0;

    if (!track || cards.length < 2) return;

    const cardStep = () => {
      const first = cards[0];
      const styles = getComputedStyle(track);
      const gap = parseFloat(styles.columnGap || styles.gap || '0');
      return first.getBoundingClientRect().width + gap;
    };

    function calculatePositions() {
      const step = cardStep();
      const maxScroll = Math.max(0, track.scrollWidth - track.clientWidth);
      const count = Math.max(1, Math.ceil(maxScroll / step) + 1);
      positions = Array.from({ length: count }, (_, index) => Math.min(index * step, maxScroll));
      currentIndex = Math.min(currentIndex, positions.length - 1);
      renderDots();
      updateDots();
    }

    function renderDots() {
      if (!dots) return;
      dots.innerHTML = '';
      positions.forEach((_, index) => {
        const button = document.createElement('button');
        button.type = 'button';
        button.setAttribute('aria-label', `Đến slide ${index + 1}`);
        button.addEventListener('click', () => goTo(index, true));
        dots.appendChild(button);
      });
      dots.hidden = positions.length <= 1;
    }

    function updateDots() {
      if (!dots) return;
      Array.from(dots.children).forEach((dot, index) => {
        const active = index === currentIndex;
        dot.classList.toggle('active', active);
        dot.setAttribute('aria-current', active ? 'true' : 'false');
      });
    }

    function syncIndexFromScroll() {
      const left = track.scrollLeft;
      currentIndex = positions.reduce((best, position, index) =>
        Math.abs(position - left) < Math.abs(positions[best] - left) ? index : best, 0);
      updateDots();
    }

    function goTo(index, userInitiated = false) {
      if (!positions.length) return;
      currentIndex = (index + positions.length) % positions.length;
      track.scrollTo({ left: positions[currentIndex], behavior: prefersReducedMotion ? 'auto' : 'smooth' });
      updateDots();
      if (userInitiated) pauseTemporarily();
    }

    function stop() {
      if (timer) window.clearInterval(timer);
      timer = null;
    }

    function start() {
      stop();
      if (prefersReducedMotion || positions.length <= 1) return;
      timer = window.setInterval(() => goTo(currentIndex + 1), intervalMs);
    }

    function pauseTemporarily() {
      stop();
      if (resumeTimer) window.clearTimeout(resumeTimer);
      resumeTimer = window.setTimeout(start, 6500);
    }

    prev?.addEventListener('click', () => goTo(currentIndex - 1, true));
    next?.addEventListener('click', () => goTo(currentIndex + 1, true));
    track.addEventListener('scroll', syncIndexFromScroll, { passive: true });
    track.addEventListener('pointerdown', pauseTemporarily, { passive: true });
    root.addEventListener('mouseenter', stop);
    root.addEventListener('mouseleave', start);
    root.addEventListener('focusin', stop);
    root.addEventListener('focusout', start);

    const observer = new IntersectionObserver(entries => {
      if (entries[0]?.isIntersecting) start(); else stop();
    }, { threshold: 0.2 });
    observer.observe(root);

    let resizeTimer;
    window.addEventListener('resize', () => {
      window.clearTimeout(resizeTimer);
      resizeTimer = window.setTimeout(() => {
        calculatePositions();
        goTo(currentIndex);
        start();
      }, 160);
    });

    calculatePositions();
    start();
  }

  document.querySelectorAll('[data-carousel]').forEach(initCarousel);

  // Form dùng chung cho nhiều landing page iHat.
  // Dữ liệu được gửi dạng JSON tới Google Apps Script; ảnh được chuyển Base64.
  const form = document.getElementById('repair-form');
  const status = document.getElementById('form-status');
  let isRepairFormSubmitting = false;

  function normalizePhone(value) {
    let phone = String(value || '').replace(/\D/g, '');
    if (phone.startsWith('84') && phone.length >= 11) phone = '0' + phone.substring(2);
    return phone;
  }

  function getQueryParam(name) {
    return new URLSearchParams(window.location.search).get(name) || '';
  }

  function fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => {
        const result = String(reader.result || '');
        resolve(result.includes(',') ? result.split(',')[1] : result);
      };
      reader.onerror = () => reject(new Error('Không thể đọc ảnh đã chọn.'));
      reader.readAsDataURL(file);
    });
  }

  function showFormStatus(message, type = '') {
    if (!status) return;
    status.textContent = message;
    status.className = `form-status ${type}`.trim();
  }

  form?.addEventListener('submit', async (event) => {
    event.preventDefault();
    event.stopPropagation();
    event.stopImmediatePropagation();

    if (isRepairFormSubmitting) return;
    isRepairFormSubmitting = true;
    showFormStatus('');

    const endpoint = form.dataset.endpoint?.trim();
    if (!endpoint) {
      showFormStatus('Form chưa được kết nối Google Apps Script.', 'error');
      isRepairFormSubmitting = false;
      return;
    }

    const formData = new FormData(form);
    const name = String(formData.get('name') || '').trim();
    const phone = normalizePhone(formData.get('phone'));
    const service = String(formData.get('service') || '').trim();
    const photoFile = formData.get('photo');

    if (name.length < 2) {
      showFormStatus('Vui lòng nhập họ và tên.', 'error');
      form.querySelector('[name="name"]')?.focus();
      isRepairFormSubmitting = false;
      return;
    }
    if (!/^0\d{9}$/.test(phone)) {
      showFormStatus('Vui lòng nhập số điện thoại Việt Nam gồm 10 số.', 'error');
      form.querySelector('[name="phone"]')?.focus();
      isRepairFormSubmitting = false;
      return;
    }
    if (!service) {
      showFormStatus('Vui lòng chọn dịch vụ.', 'error');
      isRepairFormSubmitting = false;
      return;
    }

    const allowedTypes = ['image/jpeg', 'image/png', 'image/webp'];
    if (photoFile && photoFile.size > 0) {
      if (!allowedTypes.includes(photoFile.type)) {
        showFormStatus('Chỉ chấp nhận ảnh JPG, PNG hoặc WebP.', 'error');
        isRepairFormSubmitting = false;
        return;
      }
      if (photoFile.size > 5 * 1024 * 1024) {
        showFormStatus('Ảnh không được vượt quá 5 MB.', 'error');
        isRepairFormSubmitting = false;
        return;
      }
    }

    const submitButton = form.querySelector('button[type="submit"]');
    const originalText = submitButton?.textContent || 'GỬI YÊU CẦU';

    try {
      if (submitButton) {
        submitButton.disabled = true;
        submitButton.textContent = 'ĐANG GỬI…';
      }

      let photo = null;
      if (photoFile && photoFile.size > 0) {
        photo = {
          name: photoFile.name,
          mimeType: photoFile.type,
          base64: await fileToBase64(photoFile)
        };
      }

      const payload = {
        name,
        phone,
        service,
        brand: String(formData.get('brand') || '').trim(),
        model: String(formData.get('model') || '').trim(),
        issue: String(formData.get('issue') || '').trim(),
        location: String(formData.get('location') || '').trim(),
        note: String(formData.get('note') || '').trim(),
        pageTitle: document.title,
        pageUrl: window.location.href,
        pageType: document.body.dataset.pageType || service,
        source: getQueryParam('utm_source') || 'Trực tiếp',
        medium: getQueryParam('utm_medium'),
        campaign: getQueryParam('utm_campaign') || document.body.dataset.campaign || '',
        content: getQueryParam('utm_content'),
        photo
      };

      const response = await fetch(endpoint, {
        method: 'POST',
        redirect: 'follow',
        headers: { 'Content-Type': 'text/plain;charset=utf-8' },
        body: JSON.stringify(payload)
      });

      if (!response.ok) throw new Error(`Máy chủ trả về lỗi ${response.status}.`);
      const result = await response.json();
      if (!result.success) throw new Error(result.message || 'Không thể lưu thông tin.');

      if (result.duplicate) {
        showFormStatus('Thông tin này đã được tiếp nhận. Vui lòng không gửi lại nhiều lần.', 'success');
      } else {
        showFormStatus(`Đã gửi thành công${result.customerCode ? ` — Mã: ${result.customerCode}` : ''}. iHat sẽ liên hệ lại sớm!`, 'success');
      }
      console.log('Apps Script response:', result);
      form.reset();
      if (typeof window.gtag === 'function') {
        window.gtag('event', 'generate_lead', { service, customer_code: result.customerCode || '' });
      }
    } catch (error) {
      console.error(error);
      showFormStatus('Chưa gửi được thông tin. Vui lòng gọi 0928 76 55 86 hoặc nhắn Zalo.', 'error');
    } finally {
      isRepairFormSubmitting = false;
      if (submitButton) {
        submitButton.disabled = false;
        submitButton.textContent = originalText;
      }
    }
  });

  // Nút về đầu trang dùng JavaScript để hoạt động ổn định trên mọi trình duyệt.
  const backToTop = document.getElementById('back-to-top');
  backToTop?.addEventListener('click', () => {
    window.scrollTo({
      top: 0,
      left: 0,
      behavior: prefersReducedMotion ? 'auto' : 'smooth'
    });
  });

  const year = document.getElementById('year');
  if (year) year.textContent = new Date().getFullYear();
})();
