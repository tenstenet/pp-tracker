document.addEventListener('DOMContentLoaded', async () => {
  if (!await window.authReady) return;

  const form = document.getElementById('nutrition-plan-form');
  const fields = document.getElementById('plan-fields');
  const manual = document.getElementById('plan-use-manual');
  const manualFields = document.getElementById('plan-manual-fields');
  const summary = document.getElementById('plan-summary');
  const notice = document.getElementById('plan-notice');
  const error = document.getElementById('plan-error');
  const retry = document.getElementById('plan-retry');
  const field = name => form.elements.namedItem(name);

  const parameters = ['birth_date', 'sex', 'height_cm', 'weight_kg', 'activity_level', 'goal_mode'];
  const nutrients = ['calories', 'proteins', 'fats', 'carbs'];
  let saved;

  function optionalNumber(name) {
    const input = field(name);
    return input.value === '' ? null : input.valueAsNumber;
  }

  function readForm() {
    return {
      birth_date: field('birth_date').value || null,
      sex: field('sex').value || null,
      height_cm: optionalNumber('height_cm'),
      weight_kg: optionalNumber('weight_kg'),
      activity_level: field('activity_level').value || null,
      goal_mode: field('goal_mode').value,
      manual: manual.checked
        ? Object.fromEntries(nutrients.map(name => [name, field('manual_' + name).valueAsNumber]))
        : null,
    };
  }

  function toggleManual() {
    manualFields.hidden = !manual.checked;
    manualFields.disabled = !manual.checked;
  }

  function renderPlan(plan) {
    const values = plan.parameters ?? {};
    for (const name of parameters) {
      field(name).value = values[name] ?? (name === 'goal_mode' ? 'maintain' : '');
    }
    for (const name of nutrients) field('manual_' + name).value = plan.manual?.[name] ?? '';
    field('birth_date').max = plan.date;
    manual.checked = plan.manual != null;
    toggleManual();
    saved = readForm();
    summary.textContent = NutritionPlan.summary(plan);
    notice.textContent = plan.disclaimer;
  }

  async function loadPlan() {
    fields.disabled = true;
    retry.hidden = true;
    error.textContent = '';
    summary.textContent = 'Загружаем норму…';
    try {
      renderPlan(await API.getNutritionPlan());
      fields.disabled = false;
    } catch (requestError) {
      summary.textContent = '';
      error.textContent = NutritionPlan.unavailable(requestError) || 'Не удалось загрузить норму.';
      retry.hidden = requestError.status === 404;
    }
  }

  manual.addEventListener('change', toggleManual);
  retry.addEventListener('click', loadPlan);
  form.addEventListener('submit', async event => {
    event.preventDefault();
    if (fields.disabled || !form.reportValidity()) return;

    error.textContent = '';
    const values = readForm();
    const changes = {};
    for (const name of parameters) {
      if (values[name] !== saved[name]) changes[name] = values[name];
    }
    if (JSON.stringify(values.manual) !== JSON.stringify(saved.manual)) changes.manual = values.manual;
    if (!Object.keys(changes).length) return;

    fields.disabled = true;
    try {
      renderPlan(await API.updateNutritionPlan(changes));
      summary.textContent += ' Изменения сохранены.';
    } catch (requestError) {
      error.textContent = NutritionPlan.unavailable(requestError)
        || (requestError.status === 400 ? requestError.message : 'Не удалось сохранить норму.');
    } finally {
      fields.disabled = false;
    }
  });

  await loadPlan();
});
