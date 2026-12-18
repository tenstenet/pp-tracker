document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('register-form');
  const name = document.getElementById('reg-name');
  const email = document.getElementById('reg-email');
  const password = document.getElementById('reg-password');
  const repeat = document.getElementById('reg-password2');
  const privacy = document.getElementById('reg-privacy');
  const terms = document.getElementById('reg-terms');

  AuthForm.init(form, {
    pendingText: 'Создаём...',
    validate: () => [
      [name, nameError(name.value.trim())],
      [email, AuthForm.emailError(email.value.trim())],
      [password, passwordError(password.value)],
      [repeat, repeatError()],
      [privacy, privacy.checked ? '' : 'Подтвердите, что ознакомились с политикой конфиденциальности.'],
      [terms, terms.checked ? '' : 'Примите условия пользования.'],
    ],
    submit: () => API.register({
      name: name.value.trim(),
      email: email.value.trim(),
      password: password.value,
    }),
    onError(error, { showFieldError, showRequestError }) {
      if (error.status === 409) {
        showFieldError(email, 'Аккаунт с такой почтой уже есть. Войдите или укажите другую почту.');
        email.focus();
      } else {
        showRequestError(error, 'Не удалось создать аккаунт. Проверьте данные и попробуйте снова.');
      }
    },
  });

  function nameError(value) {
    if (!value) return 'Введите имя и фамилию.';
    const length = Array.from(value).length;
    if (length < 2 || length > 255) return 'Имя должно содержать от 2 до 255 символов.';
    return '';
  }

  function passwordError(value) {
    if (!value) return 'Введите пароль.';
    const length = Array.from(value).length;
    if (length < 8 || length > 20) return 'Пароль должен содержать от 8 до 20 символов.';
    // Учитываем ограничение bcrypt для многобайтовых символов.
    if (new TextEncoder().encode(value).length > 72) {
      return 'Пароль слишком длинный. Сократите его и попробуйте снова.';
    }
    return '';
  }

  function repeatError() {
    if (!repeat.value) return 'Повторите пароль.';
    if (repeat.value !== password.value) return 'Пароли не совпадают.';
    return '';
  }
});
