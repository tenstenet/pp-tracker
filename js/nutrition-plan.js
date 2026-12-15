// Значения нормы и причина отсутствия расчёта приходят с сервера.
const NutritionPlan = (() => {
  const number = new Intl.NumberFormat('ru-RU', { maximumFractionDigits: 2 });
  const reasons = {
    no_plan: 'Норма пока не настроена.',
    missing_profile_data: 'Заполни данные для автоматического расчёта или укажи норму вручную.',
    under_19: 'Автоматический расчёт доступен с 19 лет. Норму можно указать вручную.',
    invalid_parameters: 'Проверь данные для расчёта или укажи норму вручную.',
  };

  function summary(plan, emptyMessage) {
    const norm = plan.active === 'manual' ? plan.manual : plan.active === 'auto' ? plan.auto : null;
    if (!norm) return emptyMessage ?? reasons[plan.auto_unavailable_reason] ?? 'Для этой даты нет нормы.';
    const label = plan.active === 'manual' ? 'Ручная норма' : 'Расчётная норма';
    return `${label} · ${number.format(norm.calories)} ккал · Б ${number.format(norm.proteins)} г`
      + ` · Ж ${number.format(norm.fats)} г · У ${number.format(norm.carbs)} г`;
  }

  function unavailable(error) {
    return error.status === 404 ? 'Норма питания пока недоступна на сервере.' : '';
  }

  return { summary, unavailable };
})();
