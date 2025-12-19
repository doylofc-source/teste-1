const body = document.body;
const btn = document.getElementById('themeToggle');

// Carregar tema salvo
if (localStorage.getItem('theme') === 'light') {
  body.classList.add('light');
}

// Alternar tema
if (btn) {
  btn.onclick = () => {
    body.classList.toggle('light');
    localStorage.setItem(
      'theme',
      body.classList.contains('light') ? 'light' : 'dark'
    );
  };
}