(() => {
  const notice = document.getElementById('cookie-notice');
  const storageKey = 'cookieNoticeDismissed';

  try {
    if (localStorage.getItem(storageKey) === '1') return;
  } catch {
    // Уведомление доступно и при отключённом хранилище.
  }

  notice.hidden = false;
  notice.querySelector('button').addEventListener('click', () => {
    notice.hidden = true;
    try {
      localStorage.setItem(storageKey, '1');
    } catch {
      // Уведомление остаётся закрытым на текущей странице.
    }
  });
})();
