$(document).ready(function () {
  // 현재 선택 중인 토스트 상태
  let currentBread = null;
  let currentToppings = [];
  let currentSauces = [];

  // 장바구니 배열
  let cart = [];

  // Chart.js 인스턴스
  let toppingChartInstance = null;

  // 1. 탭 전환 (주문하기 <-> 판매 통계)
  $('.tab-btn').on('click', function () {
    const target = $(this).data('tab');
    $('.tab-btn').removeClass('active');
    $(this).addClass('active');

    if (target === 'order') {
      $('#order-section').removeClass('hidden');
      $('#stats-section').addClass('hidden');
    } else {
      $('#order-section').addClass('hidden');
      $('#stats-section').removeClass('hidden');
      renderStats(); // 통계 화면 열 때 차트 그리기
    }
  });

  // 2. 재료 선택 이벤트 (jQuery 이벤트 처리 + DOM 조작)
  $('.option-btn').on('click', function () {
    const category = $(this).data('category');
    const name = $(this).data('name');
    const price = Number($(this).data('price'));

    if (category === 'bread') {
      // 빵은 1개만 선택 가능
      $('#bread-options .option-btn').removeClass('selected');
      $(this).addClass('selected');
      currentBread = { name, price };
    } else if (category === 'topping') {
      $(this).toggleClass('selected');
      if ($(this).hasClass('selected')) {
        currentToppings.push({ name, price });
      } else {
        currentToppings = currentToppings.filter((item) => item.name !== name);
      }
    } else if (category === 'sauce') {
      $(this).toggleClass('selected');
      if ($(this).hasClass('selected')) {
        currentSauces.push({ name, price });
      } else {
        currentSauces = currentSauces.filter((item) => item.name !== name);
      }
    }

    updateCurrentSummary();
  });

  // 현재 선택된 재료 요약 및 가격 업데이트
  function updateCurrentSummary() {
    let total = 0;
    let names = [];

    if (currentBread) {
      total += currentBread.price;
      names.push(currentBread.name);
    }
    currentToppings.forEach((t) => {
      total += t.price;
      names.push(t.name);
    });
    currentSauces.forEach((s) => {
      total += s.price;
      names.push(s.name);
    });

    if (names.length === 0) {
      $('#current-selection-text').text('선택한 재료: 없음');
    } else {
      $('#current-selection-text').text('선택한 재료: ' + names.join(', '));
    }
    $('#current-price').text(total.toLocaleString() + '원');
  }

  // 3. 장바구니 담기
  $('#add-to-cart-btn').on('click', function () {
    // 상태 안내 1: 입력 오류 (빵 미선택)
    if (!currentBread) {
      showAlert('빵을 먼저 선택해 주세요!');
      return;
    }

    let unitPrice = currentBread.price;
    currentToppings.forEach((t) => (unitPrice += t.price));
    currentSauces.forEach((s) => (unitPrice += s.price));

    const newItem = {
      id: Date.now(),
      bread: currentBread.name,
      toppings: currentToppings.map((t) => t.name),
      sauces: currentSauces.map((s) => s.name),
      unitPrice: unitPrice,
      count: 1,
    };

    cart.push(newItem);
    resetSelection();
    renderCart();
  });

  // 선택 초기화
  function resetSelection() {
    currentBread = null;
    currentToppings = [];
    currentSauces = [];
    $('.option-btn').removeClass('selected');
    updateCurrentSummary();
  }

  // 4. 장바구니 화면 그리기 (jQuery DOM 조작)
  function renderCart() {
    const $cartList = $('#cart-list');
    $cartList.empty();

    // 상태 안내 2: 결과 없음 (빈 장바구니)
    if (cart.length === 0) {
      $('#cart-empty-msg').removeClass('hidden');
      $('#cart-total-price').text('0원');
      return;
    }

    $('#cart-empty-msg').addClass('hidden');
    let totalPrice = 0;

    cart.forEach((item) => {
      const itemTotal = item.unitPrice * item.count;
      totalPrice += itemTotal;

      const subText =
        (item.toppings.length ? '토핑: ' + item.toppings.join(', ') : '토핑 없음') +
        (item.sauces.length ? ' / 소스: ' + item.sauces.join(', ') : '');

      const $li = $(`
        <li class="cart-item" data-id="${item.id}">
          <div class="cart-item-title">${item.bread} 토스트</div>
          <div class="cart-item-sub">${subText}</div>
          <div class="cart-item-controls">
            <div class="qty-box">
              <button class="qty-btn minus-btn">-</button>
              <span>${item.count}</span>
              <button class="qty-btn plus-btn">+</button>
            </div>
            <strong>${itemTotal.toLocaleString()}원</strong>
            <button class="remove-btn">삭제</button>
          </div>
        </li>
      `);

      $cartList.append($li);
    });

    $('#cart-total-price').text(totalPrice.toLocaleString() + '원');
  }

  // 장바구니 수량 조절 및 삭제 이벤트 (동적 요소 이벤트 위임)
  $('#cart-list').on('click', '.plus-btn', function () {
    const id = $(this).closest('.cart-item').data('id');
    const item = cart.find((i) => i.id === id);
    if (item) item.count++;
    renderCart();
  });

  $('#cart-list').on('click', '.minus-btn', function () {
    const id = $(this).closest('.cart-item').data('id');
    const item = cart.find((i) => i.id === id);
    if (item && item.count > 1) {
      item.count--;
      renderCart();
    }
  });

  $('#cart-list').on('click', '.remove-btn', function () {
    const id = $(this).closest('.cart-item').data('id');
    cart = cart.filter((i) => i.id !== id);
    renderCart();
  });

  // 5. 주문 완료 및 LocalStorage 저장
  $('#checkout-btn').on('click', function () {
    if (cart.length === 0) {
      showAlert('장바구니가 비어 있습니다. 토스트를 담아주세요!');
      return;
    }

    const totalOrderPrice = cart.reduce((sum, item) => sum + item.unitPrice * item.count, 0);
    const orderNumber = Math.floor(100 + Math.random() * 900); // 100~999 랜덤 주문번호

    const newOrder = {
      orderId: orderNumber,
      items: cart,
      totalPrice: totalOrderPrice,
      orderDate: new Date().toLocaleString('ko-KR'),
    };

    // LocalStorage에 저장
    const existingOrders = JSON.parse(localStorage.getItem('toastOrders')) || [];
    existingOrders.push(newOrder);
    localStorage.setItem('toastOrders', JSON.stringify(existingOrders));

    // 상태 안내 3: 처리 완료 모달 띄우기
    $('#modal-order-info').text(
      `주문 번호 #${orderNumber} | 총 결제 금액: ${totalOrderPrice.toLocaleString()}원`
    );
    $('#order-modal').removeClass('hidden');

    // 장바구니 비우기
    cart = [];
    renderCart();
  });

  $('#close-modal-btn').on('click', function () {
    $('#order-modal').addClass('hidden');
  });

  // 상태 안내 토스트 알림 함수
  function showAlert(msg) {
    const $alert = $('#toast-alert');
    $alert.text(msg).removeClass('hidden');
    setTimeout(() => {
      $alert.addClass('hidden');
    }, 2200);
  }

  // 6. Chart.js 통계 렌더링
  function renderStats() {
    const orders = JSON.parse(localStorage.getItem('toastOrders')) || [];
    $('#stat-total-orders').text(orders.length + '건');

    const totalRevenue = orders.reduce((sum, o) => sum + o.totalPrice, 0);
    $('#stat-total-revenue').text(totalRevenue.toLocaleString() + '원');

    if (orders.length === 0) {
      $('#chart-empty-msg').removeClass('hidden');
      $('#toppingChart').addClass('hidden');
      return;
    }

    $('#chart-empty-msg').addClass('hidden');
    $('#toppingChart').removeClass('hidden');

    // 토핑별 판매 수량 집계
    const toppingCounts = {};
    orders.forEach((order) => {
      order.items.forEach((item) => {
        item.toppings.forEach((t) => {
          toppingCounts[t] = (toppingCounts[t] || 0) + item.count;
        });
      });
    });

    const labels = Object.keys(toppingCounts);
    const data = Object.values(toppingCounts);

    const ctx = document.getElementById('toppingChart').getContext('2d');
    if (toppingChartInstance) {
      toppingChartInstance.destroy();
    }

    toppingChartInstance = new Chart(ctx, {
      type: 'bar',
      data: {
        labels: labels.length ? labels : ['토핑 없음'],
        datasets: [
          {
            label: '토핑 선택 횟수',
            data: data.length ? data : [0],
            backgroundColor: '#f59e0b',
            borderRadius: 6,
          },
        ],
      },
      options: {
        responsive: true,
        scales: {
          y: {
            beginAtZero: true,
            ticks: { stepSize: 1 },
          },
        },
      },
    });
  }
});