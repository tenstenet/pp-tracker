// Общие проверки и сообщения для форм входа и регистрации.
const AuthForm = (() => {
  const maxEmailLength = 254;

  function emailError(email) {
    if (!email) return 'Введите электронную почту.';
    if (email.length > maxEmailLength) return 'Адрес почты должен быть не длиннее 254 символов.';

    const [local, domain] = email.split('@');
    const format = /^[^\s@<>]+@[^\s@<>]+\.[^\s@<>]+$/;
    if (!format.test(email) || local.startsWith('.') || local.endsWith('.')
      || local.includes('..') || domain.startsWith('.') || domain.endsWith('.') || domain.includes('..')) {
      return 'Введите почту в формате name@example.com.';
    }

    return '';
  }

  function init(form, { pendingText, validate, submit, onError }) {
    const button = form.querySelector('button[type="submit"]');
    const formError = form.querySelector('[data-form-error]');
    const formErrorText = formError.querySelector('.form__error');
    const idleText = button.textContent;

    function showFieldError(input, message) {
      const error = document.getElementById(input.getAttribute('aria-describedby'));
      error.textContent = message;
      input.classList.toggle('form__input_error', Boolean(message));
      if (message) input.setAttribute('aria-invalid', 'true');
      else input.removeAttribute('aria-invalid');
    }

    function showFormError(message) {
      formError.hidden = !message;
      formErrorText.textContent = message;
    }

    function setLoading(isLoading) {
      button.disabled = isLoading;
      button.textContent = isLoading ? pendingText : idleText;
    }

    function showRequestError(error, fallback) {
      const unavailable = !error.status || error.status >= 500;
      showFormError(unavailable ? 'Сервер недоступен. Попробуйте ещё раз позже.' : fallback);
    }

    form.addEventListener('input', ({ target }) => {
      if (target.hasAttribute('aria-invalid')) showFieldError(target, '');
      showFormError('');
    });

    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (button.disabled) return;
      showFormError('');

      const validation = validate();
      for (const [input, message] of validation) showFieldError(input, message);
      const firstInvalid = validation.find(([, message]) => message);
      if (firstInvalid) {
        firstInvalid[0].focus();
        return;
      }

      setLoading(true);
      try {
        await submit();
        location.href = 'diary.html';
      } catch (error) {
        onError(error, { showFieldError, showFormError, showRequestError });
        setLoading(false);
      }
    });

    setLoading(true);
    return API.restoreUser()
      .then(user => {
        if (user) location.replace('diary.html');
        else setLoading(false);
      })
      .catch(() => {
        showFormError('Не удалось проверить текущий вход. Попробуйте войти снова.');
        setLoading(false);
      });
  }

  return { emailError, init };
})();
