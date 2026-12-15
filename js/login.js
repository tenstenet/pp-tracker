document.addEventListener('DOMContentLoaded', () => {
  const form = document.getElementById('login-form');
  const email = document.getElementById('login-email');
  const password = document.getElementById('login-password');

  AuthForm.init(form, {
    pendingText: 'Входим...',
    validate: () => [
      [email, AuthForm.emailError(email.value.trim())],
      [password, password.value ? '' : 'Введите пароль.'],
    ],
    submit: () => API.login({ email: email.value.trim(), password: password.value }),
    onError(error, { showFormError, showRequestError }) {
      if (error.status === 401) showFormError('Неверная почта или пароль.');
      else showRequestError(error, 'Не удалось войти. Проверьте данные и попробуйте снова.');
    },
  });
});
