const sidebar = document.getElementById('sidebar');
const menuToggle = document.getElementById('menuToggle');
const toast = document.getElementById('toast');

menuToggle?.addEventListener('click', () => sidebar.classList.toggle('open'));

document.querySelectorAll('.nav-item').forEach(item => {
  item.addEventListener('click', () => {
    document.querySelectorAll('.nav-item').forEach(link => link.classList.remove('active'));
    item.classList.add('active');
    if (window.innerWidth <= 760) sidebar.classList.remove('open');
  });
});

document.getElementById('demoButton')?.addEventListener('click', () => {
  toast.textContent = 'Esta es una vista previa. Próximamente conectaremos Discord OAuth2. 💛';
  toast.classList.add('show');
  window.setTimeout(() => toast.classList.remove('show'), 3000);
});
