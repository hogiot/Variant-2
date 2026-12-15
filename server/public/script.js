const form = document.getElementById('bookingForm');
const result = document.getElementById('bookingResult');
form.addEventListener('submit', async (event) => {
  event.preventDefault();
  const fields = form.elements;
  const body = {
    customerName: fields.customerName.value,
    spaceId: Number(fields.spaceId.value),
    date: fields.date.value,
    startHour: Number(fields.startHour.value),
    hourCount: Number(fields.hourCount.value),
    peopleCount: Number(fields.peopleCount.value),
    needsProjector: fields.needsProjector.checked
  };
  const button = form.querySelector('button[type="submit"]');
  button.disabled = true;
  result.textContent = 'Отправка заявки…';
  try {
    const response = await fetch('/bookings', {
      method: 'POST', headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body)
    });
    const data = await response.json();
    if (!response.ok) {
      result.textContent = data.message;
      return;
    }
    result.textContent = `Бронь №${data.id}: ${data.spaceName}. Стоимость: ${data.totalPrice} ₽.`;
  } catch (error) {
    result.textContent = 'Не удалось отправить заявку. Проверьте подключение к серверу.';
  } finally {
    button.disabled = false;
  }
});
form.addEventListener('reset', () => { result.textContent = ''; });
