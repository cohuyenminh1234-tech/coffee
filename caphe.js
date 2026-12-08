/**
 * Rainy Beans & Paws | Cà Phê Ngày Mưa
 * Đồ án môn: Công cụ xử lý ảnh - Nhóm 15 (Nguyễn Văn Sâm)
 * GVHD: Thầy Đậu Ngọc Hiệp, Cô Đào Thị Minh Thanh
 */

// ==========================================================================
// 1. HIỆU ỨNG MƯA RƠI & BỘ ĐIỀU CHỈNH CƯỜNG ĐỘ
// ==========================================================================
let currentRainMode = 'medium';

function createRain(mode = 'medium') {
  const rainContainer = document.getElementById('rain');
  if (!rainContainer) return;
  rainContainer.innerHTML = '';

  let dropCount = 45;
  let minDuration = 0.6;
  let maxDuration = 1.2;

  if (mode === 'none') {
    return;
  } else if (mode === 'light') {
    dropCount = 20;
    minDuration = 0.9;
    maxDuration = 1.6;
  } else if (mode === 'heavy') {
    dropCount = 85;
    minDuration = 0.45;
    maxDuration = 0.85;
  }

  const fragment = document.createDocumentFragment();
  for (let i = 0; i < dropCount; i++) {
    const drop = document.createElement('div');
    drop.classList.add('drop');
    drop.style.left = `${Math.random() * 100}vw`;
    drop.style.animationDuration = `${minDuration + Math.random() * (maxDuration - minDuration)}s`;
    drop.style.animationDelay = `${Math.random() * 2}s`;
    drop.style.opacity = (0.25 + Math.random() * 0.75).toString();
    if (mode === 'heavy') {
      drop.style.height = `${22 + Math.random() * 12}px`;
    }
    fragment.appendChild(drop);
  }
  rainContainer.appendChild(fragment);
}

function setRainIntensity(mode) {
  currentRainMode = mode;
  createRain(mode);

  document.querySelectorAll('.rain-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.rain === mode);
  });

  const modeNames = {
    medium: 'Mưa vừa ấm cúng',
    light: 'Mưa phùn lất phất',
    heavy: 'Mưa rào rả rích',
    none: 'Trời tạm ngớt mưa'
  };
  showToast(`🌧️ Đã chuyển: ${modeNames[mode] || mode}`);
}


// ==========================================================================
// 2. ÂM THANH LO-FI & MƯA RƠI (PLAYLIST 2 BÀI THẬT + WEB AUDIO SYNTH)
//    - Tự động phát ngay khi người dùng chạm/click vào bất kỳ đâu trên trang
//    - Hỗ trợ đổi bài ⏭️ giữa 2 bản nhạc Lo-Fi MP3 cực chill
// ==========================================================================
let isAudioPlaying = false;
let audioEngine = 'none'; // 'file' hoặc 'synth'
let audioCtx = null;
let rainGainNode = null;
let rainSourceNode = null;
let lofiChordInterval = null;
let lofiMasterGain = null;

// Playlist 2 bài nhạc MP3 chất lượng cao vừa được tải lên
const playlist = [
  { title: '🌧️ Rainy Paws & Lo-Fi Beats', file: './rain-lofi.mp3' },
  { title: '☕ Cozy Coffee Chill', file: './lofi-chill.mp3' }
];
let currentTrackIndex = 0;

function switchNextTrack() {
  currentTrackIndex = (currentTrackIndex + 1) % playlist.length;
  const trackTag = document.getElementById('trackTag');
  if (trackTag) trackTag.textContent = `Bài ${currentTrackIndex + 1}`;

  const bgMusic = document.getElementById('bgMusic');
  if (bgMusic) {
    bgMusic.src = playlist[currentTrackIndex].file;
    if (isAudioPlaying) {
      bgMusic.play().then(() => {
        showToast(`🎵 Đổi bài: ${playlist[currentTrackIndex].title}`);
      }).catch(err => {
        console.warn('Lỗi đổi bài:', err);
      });
    } else {
      showToast(`🎵 Đã chọn: ${playlist[currentTrackIndex].title}`);
    }
  }
}

// Hợp âm Lo-Fi ấm áp: Dm9 -> G13 -> Cmaj9 -> Am9
const lofiChords = [
  [146.83, 174.61, 220.00, 261.63, 329.63], // Dm9: D3, F3, A3, C4, E4
  [98.00, 174.61, 246.94, 329.63],          // G13: G2, F3, B3, E4
  [130.81, 164.81, 196.00, 246.94, 293.66], // Cmaj9: C3, E3, G3, B3, D4
  [110.00, 130.81, 164.81, 196.00, 246.94]  // Am9: A2, C3, E3, G3, B3
];
let currentChordIdx = 0;

function initAudioContext() {
  if (!audioCtx) {
    const AudioContext = window.AudioContext || window.webkitAudioContext;
    if (AudioContext) {
      audioCtx = new AudioContext();
    }
  }
  if (audioCtx && audioCtx.state === 'suspended') {
    audioCtx.resume();
  }
}

/**
 * Phát một nốt nhạc Rhodes/Piano Lo-Fi ấm áp
 */
function playWarmNote(freq, startTime, duration = 3.2) {
  if (!audioCtx) return;

  const osc = audioCtx.createOscillator();
  const noteGain = audioCtx.createGain();
  const filter = audioCtx.createBiquadFilter();

  osc.type = 'triangle'; // Âm sắc ấm, mộc mạc như đàn Rhodes điện tử
  osc.frequency.setValueAtTime(freq, startTime);

  // Bộ lọc Lowpass làm dịu âm thanh Lo-Fi
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(850, startTime);
  filter.frequency.exponentialRampToValueAtTime(350, startTime + duration);

  // Envelope âm lượng: chạm nhẹ rồi ngân vang êm dịu
  noteGain.gain.setValueAtTime(0.001, startTime);
  noteGain.gain.linearRampToValueAtTime(0.038, startTime + 0.05);
  noteGain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  osc.connect(filter);
  filter.connect(noteGain);
  noteGain.connect(lofiMasterGain);

  osc.start(startTime);
  osc.stop(startTime + duration);
}

/**
 * Đánh hợp âm Lo-Fi tiếp theo
 */
function triggerNextChord() {
  if (!isAudioPlaying || !audioCtx) return;
  const chord = lofiChords[currentChordIdx];
  const now = audioCtx.currentTime;

  chord.forEach((freq, idx) => {
    // Độ trễ nhẹ giữa các ngón tay (strumming effect)
    playWarmNote(freq, now + idx * 0.025, 3.4);
  });

  currentChordIdx = (currentChordIdx + 1) % lofiChords.length;
}

/**
 * Bật hệ thống giả lập Lo-Fi & Tiếng mưa bằng Web Audio API
 */
function startLoFiSynth() {
  initAudioContext();
  if (!audioCtx) return false;

  try {
    // 1. Master Gain
    lofiMasterGain = audioCtx.createGain();
    lofiMasterGain.gain.setValueAtTime(1.0, audioCtx.currentTime);
    lofiMasterGain.connect(audioCtx.destination);

    // 2. Tạo tiếng mưa rào nhẹ (Pink Noise Buffer)
    const bufferSize = audioCtx.sampleRate * 2;
    const noiseBuffer = audioCtx.createBuffer(1, bufferSize, audioCtx.sampleRate);
    const output = noiseBuffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0;
    for (let i = 0; i < bufferSize; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.99886 * b0 + white * 0.0555179;
      b1 = 0.99332 * b1 + white * 0.0750759;
      b2 = 0.96900 * b2 + white * 0.1538520;
      output[i] = (b0 + b1 + b2 + white * 0.5362) * 0.11;
    }

    rainSourceNode = audioCtx.createBufferSource();
    rainSourceNode.buffer = noiseBuffer;
    rainSourceNode.loop = true;

    const rainFilter = audioCtx.createBiquadFilter();
    rainFilter.type = 'lowpass';
    rainFilter.frequency.value = 1100;

    rainGainNode = audioCtx.createGain();
    rainGainNode.gain.setValueAtTime(0.12, audioCtx.currentTime);

    rainSourceNode.connect(rainFilter);
    rainFilter.connect(rainGainNode);
    rainGainNode.connect(audioCtx.destination);

    rainSourceNode.start(0);

    // 3. Khởi động chuỗi hợp âm Lo-Fi
    triggerNextChord();
    if (lofiChordInterval) clearInterval(lofiChordInterval);
    lofiChordInterval = setInterval(triggerNextChord, 3600);

    return true;
  } catch (err) {
    console.warn('Lỗi khởi động LoFi synth:', err);
    return false;
  }
}

function stopLoFiSynth() {
  if (lofiChordInterval) {
    clearInterval(lofiChordInterval);
    lofiChordInterval = null;
  }
  if (rainSourceNode) {
    try {
      rainSourceNode.stop();
      rainSourceNode.disconnect();
    } catch (e) {}
    rainSourceNode = null;
  }
  if (lofiMasterGain && audioCtx) {
    try {
      lofiMasterGain.disconnect();
    } catch (e) {}
    lofiMasterGain = null;
  }
}

/**
 * Bật âm thanh lập tức không độ trễ
 */
function playAudioInstantly(silentToast = false) {
  if (isAudioPlaying) return;

  const musicBtn = document.getElementById('musicBtn');
  const musicBtnText = document.getElementById('musicBtnText');
  const bgMusic = document.getElementById('bgMusic');

  initAudioContext();

  if (bgMusic) {
    if (!bgMusic.src || bgMusic.src === '' || bgMusic.src.endsWith('/')) {
      bgMusic.src = playlist[currentTrackIndex].file;
    }

    const promise = bgMusic.play();
    if (promise !== undefined) {
      promise
        .then(() => {
          isAudioPlaying = true;
          audioEngine = 'file';
          if (musicBtn) musicBtn.classList.add('playing');
          if (musicBtnText) musicBtnText.textContent = '⏸️ Đang Phát Lo-Fi & Mưa';
          if (!silentToast) showToast(`🎵 Đang phát: ${playlist[currentTrackIndex].title}`);
        })
        .catch(err => {
          console.warn('Lỗi mở file MP3, chuyển sang Web Audio Synth:', err);
          startSynthFallback(silentToast);
        });
      return;
    }
  }

  startSynthFallback(silentToast);
}

function startSynthFallback(silentToast = false) {
  const musicBtn = document.getElementById('musicBtn');
  const musicBtnText = document.getElementById('musicBtnText');

  const ok = startLoFiSynth();
  if (ok) {
    isAudioPlaying = true;
    audioEngine = 'synth';
    if (musicBtn) musicBtn.classList.add('playing');
    if (musicBtnText) musicBtnText.textContent = '⏸️ Đang Phát Lo-Fi & Mưa';
    if (!silentToast) showToast('🎵 Nhạc Lo-Fi & tiếng mưa đã sẵn sàng!');
  }
}

function pauseAudio() {
  const musicBtn = document.getElementById('musicBtn');
  const musicBtnText = document.getElementById('musicBtnText');
  const bgMusic = document.getElementById('bgMusic');

  if (audioEngine === 'file' && bgMusic) {
    bgMusic.pause();
  } else if (audioEngine === 'synth') {
    stopLoFiSynth();
  }

  isAudioPlaying = false;
  audioEngine = 'none';
  if (musicBtn) musicBtn.classList.remove('playing');
  if (musicBtnText) musicBtnText.textContent = '🎵 Bật Nhạc Lo-Fi & Mưa';
  showToast('⏸️ Đã tạm dừng âm thanh');
}

function handleMusicToggle() {
  if (isAudioPlaying) {
    pauseAudio();
  } else {
    playAudioInstantly(false);
  }
}

/**
 * Tự động kích hoạt âm thanh ngay khi người dùng click bất kỳ đâu trên web
 */
function setupAutoPlayOnFirstInteraction() {
  const onFirstGesture = () => {
    if (!isAudioPlaying) {
      playAudioInstantly(false);
    }
    // Gỡ bỏ listener sau lần kích hoạt đầu tiên
    window.removeEventListener('click', onFirstGesture);
    window.removeEventListener('touchstart', onFirstGesture);
    window.removeEventListener('keydown', onFirstGesture);
  };

  window.addEventListener('click', onFirstGesture, { once: true });
  window.addEventListener('touchstart', onFirstGesture, { once: true });
  window.addEventListener('keydown', onFirstGesture, { once: true });
}


// ==========================================================================
// 3. BỘ LỌC DANH MỤC MENU (TẤT CẢ / ĐỒ UỐNG / BÁNH NGỌT)
// ==========================================================================
function filterMenu(category) {
  const cards = document.querySelectorAll('#menuGrid .card');
  const filterBtns = document.querySelectorAll('.filter-btn');

  filterBtns.forEach(btn => {
    btn.classList.toggle('active', btn.dataset.filter === category);
  });

  cards.forEach(card => {
    const cardCat = card.dataset.category;
    if (category === 'all' || cardCat === category) {
      card.style.display = 'flex';
      card.style.animation = 'fadeInUp 0.35s ease forwards';
    } else {
      card.style.display = 'none';
    }
  });
}


// ==========================================================================
// 4. GIỎ HÀNG, TOAST & PHẢN HỒI THÊM MÓN
// ==========================================================================
let cart = [];

function addToCart(event, name, price, icon = '☕') {
  const existingItem = cart.find(item => item.name === name);
  if (existingItem) {
    existingItem.quantity += 1;
  } else {
    cart.push({ name, price, icon, quantity: 1 });
  }

  updateCartUI();

  // Nút đổi trạng thái "✓ Đã thêm" trong 800ms
  if (event && event.currentTarget) {
    const btn = event.currentTarget;
    const oldHtml = btn.innerHTML;
    btn.classList.add('added-success');
    btn.innerHTML = '✓ Đã thêm';
    setTimeout(() => {
      btn.classList.remove('added-success');
      btn.innerHTML = oldHtml;
    }, 800);
  }

  // Nhún giỏ hàng nổi
  const cartFloating = document.getElementById('cartFloating');
  if (cartFloating) {
    cartFloating.classList.remove('bump');
    void cartFloating.offsetWidth;
    cartFloating.classList.add('bump');
  }

  showToast(`✨ Đã thêm "${name}" vào giỏ!`);
}

function changeQty(index, delta) {
  if (!cart[index]) return;

  cart[index].quantity += delta;
  if (cart[index].quantity <= 0) {
    const removedName = cart[index].name;
    cart.splice(index, 1);
    showToast(`🗑️ Đã bớt "${removedName}"`);
  }

  updateCartUI();
}

function clearCart(notify = false) {
  if (cart.length === 0) return;
  cart = [];
  updateCartUI();
  if (notify) {
    showToast('🗑️ Đã làm trống giỏ hàng');
  }
}

function updateCartUI() {
  const cartCountEl = document.getElementById('cartCount');
  const cartBadgeEl = document.getElementById('cartBadge');
  const cartTotalEl = document.getElementById('cartTotal');
  const modalTotalEl = document.getElementById('modalTotal');
  const cartHeaderSub = document.getElementById('cartHeaderSub');
  const cartItemsList = document.getElementById('cartItemsList');
  const checkoutBtn = document.getElementById('checkoutBtn');

  let totalItems = 0;
  let totalPrice = 0;

  if (cartItemsList) cartItemsList.innerHTML = '';

  if (cart.length === 0) {
    if (cartItemsList) {
      cartItemsList.innerHTML = `
        <div style="text-align:center; padding: 2.2rem 1rem; color: #cfbeaf;">
          <div style="font-size: 2.6rem; margin-bottom: 0.5rem; opacity: 0.85;">☕🍂</div>
          <p style="font-weight: 700; color: #fff;">Giỏ hàng của bạn đang trống</p>
          <small style="color: #bda99b;">Hãy chọn một món nóng hổi để làm ấm ngày mưa nhé!</small>
        </div>
      `;
    }
    if (checkoutBtn) checkoutBtn.disabled = true;
    if (cartHeaderSub) cartHeaderSub.textContent = '0 món đang chờ pha chế';
  } else {
    if (checkoutBtn) checkoutBtn.disabled = false;

    cart.forEach((item, index) => {
      totalItems += item.quantity;
      const subtotal = item.price * item.quantity;
      totalPrice += subtotal;

      if (cartItemsList) {
        const itemEl = document.createElement('div');
        itemEl.classList.add('cart-item');
        itemEl.innerHTML = `
          <div class="cart-item-detail">
            <span class="cart-item-name">${item.icon || '☕'} ${item.name}</span>
            <span class="cart-item-unit">${item.price.toLocaleString('vi-VN')}đ / phần</span>
          </div>
          <div class="cart-item-qty">
            <button class="qty-btn" type="button" onclick="changeQty(${index}, -1)" title="Giảm số lượng">-</button>
            <span class="qty-number">${item.quantity}</span>
            <button class="qty-btn" type="button" onclick="changeQty(${index}, 1)" title="Tăng số lượng">+</button>
          </div>
          <div class="cart-item-subtotal">
            ${subtotal.toLocaleString('vi-VN')}đ
          </div>
        `;
        cartItemsList.appendChild(itemEl);
      }
    });

    if (cartHeaderSub) cartHeaderSub.textContent = `${totalItems} món đã sẵn sàng`;
  }

  const formattedTotal = `${totalPrice.toLocaleString('vi-VN')}đ`;
  if (cartCountEl) cartCountEl.textContent = totalItems;
  if (cartBadgeEl) cartBadgeEl.textContent = totalItems;
  if (cartTotalEl) cartTotalEl.textContent = formattedTotal;
  if (modalTotalEl) modalTotalEl.textContent = formattedTotal;
}


// ==========================================================================
// 5. POPUP MODAL & XỬ LÝ THANH TOÁN
// ==========================================================================
function openCartModal() {
  const modal = document.getElementById('cartModal');
  if (!modal) return;

  document.getElementById('cartViewMain').style.display = 'block';
  document.getElementById('cartViewSuccess').style.display = 'none';

  modal.classList.add('active');
  document.body.style.overflow = 'hidden';
}

function closeCartModal() {
  const modal = document.getElementById('cartModal');
  if (!modal) return;
  modal.classList.remove('active');
  document.body.style.overflow = '';
}

function toggleCartModal() {
  const modal = document.getElementById('cartModal');
  if (modal && modal.classList.contains('active')) {
    closeCartModal();
  } else {
    openCartModal();
  }
}

function handleOverlayClick(event) {
  if (event.target.id === 'cartModal') {
    closeCartModal();
  }
}

function processCheckout() {
  if (cart.length === 0) {
    showToast('⚠️ Giỏ hàng đang trống!');
    return;
  }

  const mainView = document.getElementById('cartViewMain');
  const successView = document.getElementById('cartViewSuccess');
  const receiptItems = document.getElementById('receiptItems');
  const receiptTotal = document.getElementById('receiptTotal');
  const receiptOrderId = document.getElementById('receiptOrderId');

  if (!mainView || !successView) return;

  const orderNumber = Math.floor(1000 + Math.random() * 9000);
  if (receiptOrderId) receiptOrderId.textContent = `#RB-${orderNumber}`;

  let total = 0;
  if (receiptItems) {
    receiptItems.innerHTML = '';
    cart.forEach(item => {
      const itemSubtotal = item.price * item.quantity;
      total += itemSubtotal;
      const row = document.createElement('div');
      row.classList.add('receipt-row');
      row.innerHTML = `
        <span>${item.icon || '☕'} ${item.name} x <strong>${item.quantity}</strong></span>
        <span>${itemSubtotal.toLocaleString('vi-VN')}đ</span>
      `;
      receiptItems.appendChild(row);
    });
  }

  if (receiptTotal) {
    receiptTotal.textContent = `${total.toLocaleString('vi-VN')}đ`;
  }

  mainView.style.display = 'none';
  successView.style.display = 'block';
  showToast('✅ Đặt đơn thành công! Barista đang pha chế');
}

function resetOrderForDemo() {
  clearCart(false);
  const mainView = document.getElementById('cartViewMain');
  const successView = document.getElementById('cartViewSuccess');
  if (mainView && successView) {
    successView.style.display = 'none';
    mainView.style.display = 'block';
  }
  showToast('🔄 Đã làm mới giỏ hàng cho lượt quay demo mới!');
}


// ==========================================================================
// 6. TOAST NOTIFICATION
// ==========================================================================
let toastTimer = null;
function showToast(message) {
  const toast = document.getElementById('toastNotification');
  const toastMsg = document.getElementById('toastMessage');
  if (!toast || !toastMsg) return;

  toastMsg.textContent = message;
  toast.classList.add('show');

  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.remove('show');
  }, 2600);
}


// ==========================================================================
// 7. KHỞI TẠO KHI TẢI TRANG
// ==========================================================================
document.addEventListener('DOMContentLoaded', () => {
  createRain('medium');
  updateCartUI();

  // Đóng modal bằng phím Escape
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closeCartModal();
    }
  });

  // Tự động bật nhạc ngay khi chạm/bấm chuột vào trang web
  setupAutoPlayOnFirstInteraction();

  // Tự động chuyển bài khi hết nhạc
  const bgMusic = document.getElementById('bgMusic');
  if (bgMusic) {
    bgMusic.addEventListener('ended', switchNextTrack);
  }

  console.log('🌧️ Rainy Beans & Paws | Nhóm 15 (Nguyễn Văn Sâm) - Demo 16:9 sẵn sàng!');
});
