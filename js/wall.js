// Стена: посты с сервера, страницы ленты и отдельная загрузка комментариев.
document.addEventListener('DOMContentLoaded', async () => {
  if (!await window.authReady) return;
  const currentUser = API.getCurrentUser();
  const feed = document.getElementById('posts-feed');
  const emptyFeed = document.getElementById('empty-feed');
  const form = document.getElementById('post-form');
  const text = document.getElementById('post-text');
  const counter = document.getElementById('post-counter');
  const more = document.getElementById('load-more-posts');
  const status = document.getElementById('wall-status');
  const toast = document.getElementById('toast');
  const pageSize = 20;
  let posts = [];
  let loading = false;
  let hasMore = true;
  let toastTimer = null;
  const comments = new Map();
  const opened = new Set();
  const drafts = new Map();
  document.getElementById('new-post-avatar').textContent = initials(currentUser.name || currentUser.email);
  text.addEventListener('input', () => { counter.textContent = text.value.length; });
  more.addEventListener('click', () => loadPosts(false));

  // loadPosts(reset) — загрузить первую или следующую страницу ленты
  async function loadPosts(reset = true) {
    if (loading) return;
    loading = true;
    more.disabled = true;
    form.querySelector('button[type="submit"]').disabled = true;
    status.textContent = 'Загрузка…';
    try {
      const items = await API.getPosts({ limit: pageSize, offset: reset ? 0 : posts.length });
      posts = reset ? items : [...posts, ...items.filter(item => !posts.some(post => post.id === item.id))];
      hasMore = items.length === pageSize;
      status.textContent = '';
      renderFeed();
    } catch (error) {
      status.textContent = 'Не удалось загрузить ленту: ' + error.message;
      // Кнопка позволяет повторить первый запрос и запрос следующей страницы.
      more.hidden = false;
      more.textContent = 'Повторить загрузку';
    } finally {
      loading = false;
      more.disabled = false;
      form.querySelector('button[type="submit"]').disabled = false;
    }
  }

  function createElement(tag, className, text) {
    const element = document.createElement(tag);
    element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }

  function createActionButton(className, action, text, label) {
    const button = createElement('button', className, text);
    button.type = 'button';
    button.dataset.action = action;
    if (label) button.setAttribute('aria-label', label);
    return button;
  }

  // Сохраняем открытые комментарии и черновики при перерисовке.
  function renderFeed() {
    for (const card of feed.querySelectorAll('.post')) {
      const input = card.querySelector('.post__comment-input');
      drafts.set(Number(card.dataset.postId), input.value);
    }

    emptyFeed.style.display = posts.length ? 'none' : 'block';
    more.hidden = !hasMore;
    more.textContent = 'Показать ещё';
    const fragment = document.createDocumentFragment();

    for (const post of posts) {
      const card = createElement('article', 'post');
      card.dataset.postId = post.id;

      const header = createElement('header', 'post__head');
      const author = createElement('div', 'post__author');
      author.append(
        createElement('div', 'post__author-name', post.authorName),
        createElement('div', 'post__date', formatDate(post.createdAt))
      );
      header.append(
        createElement('div', 'post__avatar', initials(post.authorName)),
        author
      );
      if (post.authorId === currentUser.id || currentUser.role === 'admin') {
        header.append(createActionButton('post__delete', 'delete', '×', 'Удалить пост'));
      }

      const body = createElement('div', 'post__text', post.text);
      const actions = createElement('footer', 'post__actions');
      const like = createActionButton('post__action', 'like', '👍 ');
      like.classList.toggle('post__action_active', post.liked);
      like.append(createElement('span', '', post.likesCount));
      const showComments = createActionButton('post__action', 'comments', '💬 ');
      showComments.append(createElement('span', '', post.commentsCount));
      actions.append(like, showComments);

      const panel = createElement('div', 'post__comments');
      panel.style.display = opened.has(post.id) ? 'block' : 'none';
      const list = createElement('div', 'post__comments-list');
      for (const comment of comments.get(post.id) || []) {
        list.append(renderComment(comment));
      }

      const commentForm = createElement('form', 'post__comment-form');
      const input = createElement('input', 'form__input post__comment-input');
      input.type = 'text';
      input.placeholder = 'Написать комментарий...';
      input.setAttribute('aria-label', 'Текст комментария');
      input.maxLength = 300;
      input.required = true;
      input.value = drafts.get(post.id) || '';
      const submit = createElement(
        'button',
        'button button_theme_green post__comment-submit',
        'Отправить'
      );
      submit.type = 'submit';
      commentForm.append(input, submit);
      panel.append(list, commentForm);
      card.append(header, body, actions, panel);
      fragment.append(card);
    }

    feed.replaceChildren(fragment);
  }

  function renderComment(item) {
    const comment = createElement('div', 'comment');
    comment.dataset.commentId = item.id;

    const body = createElement('div', 'comment__body');
    const header = createElement('div', 'comment__head');
    header.append(
      createElement('span', 'comment__author', item.authorName),
      createElement('span', 'comment__date', formatDate(item.createdAt))
    );
    if (item.authorId === currentUser.id || currentUser.role === 'admin') {
      header.append(
        createActionButton('comment__delete', 'delete-comment', '×', 'Удалить комментарий')
      );
    }

    body.append(header, createElement('div', 'comment__text', item.text));
    comment.append(
      createElement('div', 'comment__avatar', initials(item.authorName)),
      body
    );
    return comment;
  }

  // Загрузка комментариев выполняется только при раскрытии поста.
  feed.addEventListener('click', async event => {
    const button = event.target.closest('button[data-action]');
    if (!button || button.disabled) return;
    const element = button.closest('.post');
    const id = Number(element.dataset.postId);
    const post = posts.find(item => item.id === id);
    if (!post) return;
    button.disabled = true;
    try {
      switch (button.dataset.action) {
        case 'like':
          Object.assign(post, await API.setLike(id, !post.liked));
          break;
        case 'comments':
          if (opened.has(id)) opened.delete(id);
          else {
            const items = await API.getComments(id);
            comments.set(id, items);
            post.commentsCount = items.length;
            opened.add(id);
          }
          break;
        case 'delete':
          if (!confirm('Удалить пост и все его комментарии?')) return;
          await API.deletePost(id);
          posts = posts.filter(item => item.id !== id);
          comments.delete(id);
          opened.delete(id);
          drafts.delete(id);
          break;
        case 'delete-comment': {
          if (!confirm('Удалить комментарий?')) return;
          const commentId = Number(button.closest('.comment').dataset.commentId);
          await API.deleteComment(id, commentId);
          comments.set(id, (comments.get(id) || []).filter(item => item.id !== commentId));
          post.commentsCount = Math.max(0, post.commentsCount - 1);
          break;
        }
      }
      renderFeed();
    } catch (error) {
      showToast(error.message);
    } finally {
      button.disabled = false;
    }
  });

  feed.addEventListener('submit', async event => {
    const commentForm = event.target.closest('.post__comment-form');
    if (!commentForm) return;
    event.preventDefault();
    const input = commentForm.querySelector('input');
    const content = input.value.trim();
    if (!content) return;
    const button = commentForm.querySelector('button');
    if (button.disabled) return;
    const id = Number(commentForm.closest('.post').dataset.postId);
    button.disabled = true;
    try {
      const comment = await API.addComment(id, content);
      comments.set(id, [...(comments.get(id) || []), comment]);
      const post = posts.find(item => item.id === id);
      if (post) post.commentsCount++;
      input.value = '';
      drafts.delete(id);
      renderFeed();
    } catch (error) { showToast(error.message); }
    finally { button.disabled = false; }
  });

  form.addEventListener('submit', async event => {
    event.preventDefault();
    const content = text.value.trim();
    const button = form.querySelector('button[type="submit"]');
    if (!content || button.disabled) return;
    button.disabled = true;
    try {
      await API.createPost(content);
      text.value = '';
      counter.textContent = '0';
      await loadPosts();
    } catch (error) { showToast(error.message); }
    finally { button.disabled = false; }
  });

  // initials(name) — получить инициалы автора
  function initials(name) { return String(name).split(' ').filter(Boolean).slice(0, 2).map(word => word[0].toUpperCase()).join(''); }

  // formatDate(value) — показать время публикации
  function formatDate(value) { return new Date(value).toLocaleString('ru-RU'); }

  // showToast(message) — показать временное уведомление
  function showToast(message) {
    toast.textContent = message;
    toast.classList.add('toast_visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('toast_visible'), 3000);
  }
  loadPosts();
});
