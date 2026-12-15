// js/favorites.js
// Избранное: просмотр, удаление, быстрое добавление в дневник.
// Продукт — через панель граммовки (как на странице «Продукты»),
// рецепт — сразу, 1 порция.

document.addEventListener('DOMContentLoaded', async () => {
  if (!await window.authReady) return;
  const dateFromURL = pickDate(new URLSearchParams(location.search).get('date'));

  document.getElementById('back-link').href = `diary.html?date=${dateFromURL}`;

  const productsContainer = document.getElementById('fav-products');
  const recipesContainer  = document.getElementById('fav-recipes');
  const gramsPanel        = document.getElementById('grams-panel');
  const selNameEl         = document.getElementById('selected-product-name');
  const selKbjuEl         = document.getElementById('selected-product-kbju');
  const gramsForm         = document.getElementById('grams-form');
  const gramsInput        = document.getElementById('grams-input');
  const preview           = document.getElementById('preview');
  const cancelBtn         = document.getElementById('cancel-selection');
  const toast             = document.getElementById('toast');

  let favProducts = [];       // избранные продукты (КБЖУ на 100 г)
  let favRecipes  = [];       // избранные рецепты (КБЖУ на порцию)
  let selectedProduct = null;

  loadFavorites();

  // ============ ЗАГРУЗКА ============

  async function loadFavorites() {
    try {
      const items = await API.getFavorites();
      favProducts = items.filter(item => item.type === 'product');
      favRecipes = items.filter(item => item.type === 'recipe');

      renderProducts(favProducts);
      renderRecipes(favRecipes);
    } catch (err) {
      console.error(err);
      productsContainer.replaceChildren(createMessage(`Ошибка: ${err.message}`));
      recipesContainer.replaceChildren();
    }
  }

  // ============ КАРТОЧКИ ИЗБРАННОГО ============

  function renderProducts(items) {
    if (!items.length) {
      productsContainer.replaceChildren(createMessage('Ты пока не добавил ни один продукт в избранное'));
      return;
    }

    productsContainer.replaceChildren(...items.map(item => renderCard(item, 'product')));
  }

  function renderRecipes(items) {
    if (!items.length) {
      recipesContainer.replaceChildren(createMessage('Ты пока не добавил ни один рецепт в избранное'));
      return;
    }

    recipesContainer.replaceChildren(...items.map(item => renderCard(item, 'recipe')));
  }

  function renderCard(item, type) {
    const card = createElement('div', 'product-card');
    if (item.imagePath) {
      const image = createElement('img', 'product-card__image');
      image.src = API.getImageUrl(item.imagePath);
      image.alt = item.name;
      image.loading = 'lazy';
      card.append(image);
    }

    const isRecipe = type === 'recipe';
    const header = createElement('div', 'product-card__head');
    const name = createElement('div', 'product-card__name');
    if (isRecipe) {
      const link = document.createElement('a');
      link.textContent = item.name;
      link.href = `recipe.html?${new URLSearchParams({ id: item.itemId, date: dateFromURL })}`;
      link.style.color = 'inherit';
      link.style.textDecoration = 'none';
      name.append(link);
    } else {
      name.textContent = item.name;
    }

    const star = createActionButton('product-card__fav product-card__fav_active', 'remove', item.itemId, '★');
    star.dataset.type = type;
    star.setAttribute('aria-label', 'Убрать из избранного');
    header.append(name, star);

    const nutrition = createElement('div', 'product-card__kbju',
      `${item.calories} ккал · Б ${item.protein} · Ж ${item.fats} · У ${item.carbs}`);
    const hint = createElement('div', 'product-card__hint',
      isRecipe ? item.description || 'на 1 порцию' : 'на 100 г');
    const actions = createElement('div', 'product-card__actions');
    const add = createActionButton('button button_theme_green product-card__add',
      isRecipe ? 'add-recipe' : 'add-product', item.itemId, 'В дневник');
    const remove = createActionButton('button button_theme_outline product-card__add', 'remove', item.itemId, 'Убрать');
    remove.dataset.type = type;
    actions.append(add, remove);
    card.append(header, nutrition, hint, actions);
    return card;
  }

  function createMessage(text) {
    const message = createElement('div', 'diary-empty', text);
    message.style.gridColumn = '1 / -1';
    return message;
  }

  // Один обработчик на обе сетки (делегирование событий)
  [productsContainer, recipesContainer].forEach(container => {
    container.addEventListener('click', (e) => {
      const btn = e.target.closest('button[data-action]');
      if (!btn) return;
      const id = Number(btn.dataset.id);

      switch (btn.dataset.action) {
        case 'remove':      removeFav(btn.dataset.type, id); break;
        case 'add-product': selectProduct(id); break;
        case 'add-recipe':  addRecipeToDiary(id); break;
      }
    });
  });

  // ============ УДАЛЕНИЕ ИЗ ИЗБРАННОГО ============

  async function removeFav(type, itemId) {
    try {
      await API.removeFavorite(type, itemId);

      // если убрали продукт, который сейчас выбран для граммовки, закрываем панель
      if (type === 'product' && selectedProduct && selectedProduct.itemId === itemId) {
        closeGramsPanel();
      }

      showToast('Убрано из избранного');
      loadFavorites();
    } catch (err) {
      alert(err.message);
    }
  }

  // ============ ПРОДУКТ → ДНЕВНИК (с граммовкой) ============

  function selectProduct(itemId) {
    selectedProduct = favProducts.find(p => p.itemId === itemId);
    if (!selectedProduct) return;

    selNameEl.textContent = selectedProduct.name;
    selKbjuEl.textContent = `На 100 г: ${selectedProduct.calories} ккал · Б ${selectedProduct.protein} · Ж ${selectedProduct.fats} · У ${selectedProduct.carbs}`;
    gramsInput.value = 100;
    clearGramsError();

    updatePreview();
    gramsPanel.style.display = 'block';

    gramsPanel.scrollIntoView({ behavior: 'smooth', block: 'start' });
    setTimeout(() => gramsInput.focus({ preventScroll: true }), 400);
  }

  function closeGramsPanel() {
    selectedProduct = null;
    gramsPanel.style.display = 'none';
  }

  cancelBtn.addEventListener('click', closeGramsPanel);

  function updatePreview() {
    if (!selectedProduct) return;
    const grams = Number(gramsInput.value) || 0;
    const f = grams / 100;

    const title = createElement('div', 'grams-panel__preview-title', `Итого за ${grams} г:`);
    const values = createElement('div', 'grams-panel__preview-values');
    const calories = document.createElement('b');
    calories.textContent = `${Math.round(selectedProduct.calories * f)} ккал`;
    values.append(
      calories,
      ` · Б ${round1(selectedProduct.protein * f)} · Ж ${round1(selectedProduct.fats * f)} · У ${round1(selectedProduct.carbs * f)}`
    );
    preview.replaceChildren(title, values);
  }

  gramsInput.addEventListener('input', updatePreview);

  gramsForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!selectedProduct) return;

    clearGramsError();
    const grams = Number(gramsInput.value);

    if (!grams || grams < 1 || grams >= 5000) {
      document.querySelector('[data-error-for="grams-input"]').textContent = 'Введите число от 1 до 4999';
      gramsInput.classList.add('form__input_error');
      return;
    }

    const f = grams / 100;
    try {
      await API.addMeal({
        type: 'product',
        date: dateFromURL,
        productId: selectedProduct.itemId,
        name: selectedProduct.name,
        grams: grams,
        calories: selectedProduct.calories * f,
        protein:  selectedProduct.protein  * f,
        fats:     selectedProduct.fats     * f,
        carbs:    selectedProduct.carbs    * f
      });
      showToast(`Добавлено в дневник за ${dateLabel()}`);
      closeGramsPanel();
    } catch (err) {
      alert(err.message);
    }
  });

  function clearGramsError() {
    document.querySelector('[data-error-for="grams-input"]').textContent = '';
    gramsInput.classList.remove('form__input_error');
  }

  // ============ РЕЦЕПТ → ДНЕВНИК (1 порция) ============

  async function addRecipeToDiary(itemId) {
    const recipe = favRecipes.find(r => r.itemId === itemId);
    if (!recipe) return;

    try {
      await API.addMeal({
        type: 'recipe',
        date: dateFromURL,
        recipeId: recipe.itemId,
        name: recipe.name,
        calories: recipe.calories,
        protein:  recipe.protein,
        fats:     recipe.fats,
        carbs:    recipe.carbs
      });
      showToast(`Добавлено в дневник за ${dateLabel()}`);
    } catch (err) {
      alert(err.message);
    }
  }

  // ============ TOAST ============

  let toastTimer = null;
  function showToast(message) {
    toast.textContent = message;
    toast.classList.add('toast_visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('toast_visible'), 2500);
  }

  // ============ УТИЛИТЫ ============

  function toISO(d) {
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  }

  // Дата из адреса: только корректная и не из будущего, иначе сегодня
  function pickDate(raw) {
    const today = toISO(new Date());
    if (typeof raw === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(raw)) {
      const d = new Date(raw + 'T00:00:00');
      if (!isNaN(d.getTime()) && toISO(d) === raw && raw <= today) return raw;
    }
    return today;
  }

  // «сегодня» или «1 октября», чтобы было видно, в какой день попала запись
  function dateLabel() {
    if (dateFromURL === toISO(new Date())) return 'сегодня';
    return new Date(dateFromURL + 'T00:00:00').toLocaleDateString('ru-RU', { day: 'numeric', month: 'long' });
  }

  function round1(n) { return Math.round(n * 10) / 10; }

  function createElement(tag, className, text) {
    const element = document.createElement(tag);
    element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function createActionButton(className, action, id, label) {
    const button = createElement('button', className, label);
    button.type = 'button';
    button.dataset.action = action;
    button.dataset.id = id;
    return button;
  }
});
