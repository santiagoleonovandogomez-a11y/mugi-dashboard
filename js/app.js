const API_BASE = 'https://mugi-dashboard.onrender.com';

const sidebar = document.getElementById('sidebar');
const menuToggle = document.getElementById('menuToggle');
const toast = document.getElementById('toast');

const loginButton = document.getElementById('loginButton');
const emptyLoginButton = document.getElementById('emptyLoginButton');
const loginArea = document.getElementById('loginArea');

const connectionStatus = document.getElementById('connectionStatus');
const accountMessage = document.getElementById('accountMessage');
const serverBadge = document.getElementById('serverBadge');

const serverList = document.getElementById('serverList');
const serverCount = document.getElementById('serverCount');
const emptyServers = document.getElementById('emptyServers');
const loadingServers = document.getElementById('loadingServers');

function showToast(message) {
  toast.textContent = message;
  toast.classList.add('show');

  window.setTimeout(() => {
    toast.classList.remove('show');
  }, 3500);
}

function setConnectionStatus(message) {
  connectionStatus.innerHTML = `<i></i> ${message}`;
}

function loginWithDiscord() {
  window.location.href = `${API_BASE}/auth/discord`;
}

loginButton?.addEventListener('click', loginWithDiscord);
emptyLoginButton?.addEventListener('click', loginWithDiscord);

menuToggle?.addEventListener('click', () => {
  sidebar.classList.toggle('open');
});

document.querySelectorAll('.nav-item').forEach(item => {
  item.addEventListener('click', () => {
    document.querySelectorAll('.nav-item').forEach(link => {
      link.classList.remove('active');
    });

    item.classList.add('active');

    if (window.innerWidth <= 760) {
      sidebar.classList.remove('open');
    }
  });
});

async function apiRequest(endpoint) {
  const response = await fetch(`${API_BASE}${endpoint}`, {
    method: 'GET',
    credentials: 'include',
    headers: {
      'Accept': 'application/json'
    }
  });

  if (!response.ok) {
    throw new Error(`Error ${response.status}`);
  }

  return response.json();
}

function renderServers(servers) {
  serverList.innerHTML = '';
  serverCount.textContent = servers.length;

  if (servers.length === 0) {
    emptyServers.classList.remove('hidden');
    emptyServers.querySelector('h3').textContent =
      'No encontramos servidores disponibles';

    emptyServers.querySelector('p').textContent =
      'Tu cuenta no tiene servidores con permisos de administración disponibles.';

    emptyLoginButton.hidden = true;
    return;
  }

  emptyServers.classList.add('hidden');

  servers.forEach(server => {
    const item = document.createElement('article');
    item.className = 'server-item';

    if (server.icon) {
      const img = document.createElement('img');
      img.src = `https://cdn.discordapp.com/icons/${encodeURIComponent(server.id)}/${encodeURIComponent(server.icon)}.png?size=128`;
      img.alt = '';
      img.onerror = () => {
        const placeholder = document.createElement('div');
        placeholder.className = 'server-placeholder';
        placeholder.textContent = '♧';
        img.replaceWith(placeholder);
      };

      item.appendChild(img);
    } else {
      const placeholder = document.createElement('div');
      placeholder.className = 'server-placeholder';
      placeholder.textContent = '♧';
      item.appendChild(placeholder);
    }

    const info = document.createElement('div');
    info.className = 'server-info';

    const name = document.createElement('strong');
    name.textContent = server.name || 'Servidor sin nombre';

    const description = document.createElement('small');
    description.textContent = server.owner
      ? 'Propietario'
      : 'Acceso de administrador';

    info.appendChild(name);
    info.appendChild(description);

    const button = document.createElement('button');
    button.className = 'secondary-button';
    button.type = 'button';
    button.textContent = 'Configurar';

    button.addEventListener('click', () => {
      showToast(`Seleccionaste ${server.name}. La configuración llegará en la siguiente etapa.`);
    });

    item.appendChild(info);
    item.appendChild(button);

    serverList.appendChild(item);
  });
}

async function loadDashboard() {
  setConnectionStatus('Comprobando Discord...');

  try {
    const userData = await apiRequest('/api/me');

    if (!userData.autenticado) {
      throw new Error('Sesión no iniciada');
    }

    const user = userData.usuario || {};

    setConnectionStatus('Discord conectado');
    accountMessage.textContent = `Bienvenido, ${user.username || 'usuario'}`;
    serverBadge.textContent = 'Discord conectado';

    loginArea.innerHTML = '';

    const username = document.createElement('span');
    username.className = 'account-name';
    username.textContent = user.username || 'Cuenta conectada';
    loginArea.appendChild(username);

    const logoutButton = document.createElement('button');
    logoutButton.className = 'secondary-button';
    logoutButton.type = 'button';
    logoutButton.textContent = 'Cerrar sesión';
    logoutButton.addEventListener('click', logout);
    loginArea.appendChild(logoutButton);

    loadingServers.hidden = false;

    const serverData = await apiRequest('/api/servers');
    const servers = Array.isArray(serverData.servidores)
      ? serverData.servidores
      : [];

    renderServers(servers);

    serverBadge.textContent = `${servers.length} servidores`;
    loadingServers.hidden = true;

  } catch (error) {
    console.error('No se pudo cargar el panel:', error);

    setConnectionStatus('Discord desconectado');
    accountMessage.textContent = 'Conecta tu cuenta de Discord.';
    serverBadge.textContent = 'Discord desconectado';

    serverCount.textContent = '—';
    serverList.innerHTML = '';
    loadingServers.hidden = true;

    emptyServers.classList.remove('hidden');
    emptyServers.querySelector('h3').textContent =
      'Tus servidores aparecerán aquí';

    emptyServers.querySelector('p').textContent =
      'Conecta tu cuenta de Discord para cargar los servidores donde tienes permisos de administración.';

    emptyLoginButton.hidden = false;
  }
}

async function logout() {
  try {
    const response = await fetch(`${API_BASE}/auth/logout`, {
      method: 'POST',
      credentials: 'include'
    });

    if (!response.ok) {
      throw new Error('No se pudo cerrar la sesión');
    }

    showToast('Sesión cerrada correctamente.');
    window.location.reload();

  } catch (error) {
    console.error(error);
    showToast('No se pudo cerrar la sesión. Inténtalo de nuevo.');
  }
}

loadDashboard();
