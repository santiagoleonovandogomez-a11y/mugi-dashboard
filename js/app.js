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
      Accept: 'application/json'
    }
  });

  if (!response.ok) {
    throw new Error(`Error ${response.status}`);
  }

  return response.json();
}

/* =====================================
   PANEL DE CONFIGURACIÓN
===================================== */

function createConfigurationPanel() {
  if (document.getElementById('configurationPanel')) return;

  const panel = document.createElement('section');

  panel.id = 'configurationPanel';
  panel.hidden = true;

  panel.innerHTML = `
    <div class="panel-card" style="margin-top:20px">

      <div class="card-heading">
        <div>
          <span class="eyebrow">CENTRO DE CONTROL</span>
          <h2 id="configServerName">Configuración del servidor</h2>
        </div>

        <button
          class="secondary-button"
          id="backToServers"
          type="button">
          ← Volver
        </button>
      </div>

      <div id="configLoading" class="loading-message">
        Cargando información del servidor... ♫
      </div>

      <div id="configContent" hidden>

        <div class="config-summary">
          <div>
            <span class="eyebrow">INFORMACIÓN GENERAL</span>
            <h3 id="configServerDescription"></h3>
            <p id="configServerId"></p>
          </div>
        </div>

        <div class="config-sections">

          <article class="config-section">
            <h3>📁 Canales y categorías</h3>
            <div id="configChannels"></div>
          </article>

          <article class="config-section">
            <h3>🎭 Roles del servidor</h3>
            <div id="configRoles"></div>
          </article>

        </div>

      </div>

      <div id="configError" hidden></div>

    </div>
  `;

  const serverPanel = document.querySelector('.server-panel');

  serverPanel.after(panel);

  document.getElementById('backToServers')
    .addEventListener('click', closeConfiguration);
}

function closeConfiguration() {
  const panel = document.getElementById('configurationPanel');

  if (panel) {
    panel.hidden = true;
  }

  document.querySelector('.server-panel').hidden = false;

  window.scrollTo({
    top: document.querySelector('.server-panel').offsetTop,
    behavior: 'smooth'
  });
}

function getArray(data, possibleNames) {
  for (const name of possibleNames) {
    if (Array.isArray(data?.[name])) {
      return data[name];
    }
  }

  return [];
}

function getValue(object, names, fallback = '') {
  for (const name of names) {
    if (object?.[name] !== undefined && object[name] !== null) {
      return object[name];
    }
  }

  return fallback;
}

function renderChannels(channels) {
  const container = document.getElementById('configChannels');
  container.innerHTML = '';

  if (!channels.length) {
    container.textContent = 'No se encontraron canales.';
    return;
  }

  channels.forEach(channel => {
    const row = document.createElement('div');
    row.className = 'config-row';

    const name = document.createElement('strong');

    name.textContent = getValue(
      channel,
      ['name', 'nombre'],
      'Canal sin nombre'
    );

    const type = document.createElement('small');

    type.textContent = getValue(
      channel,
      ['type', 'tipo'],
      'Canal'
    );

    row.appendChild(name);
    row.appendChild(type);

    container.appendChild(row);
  });
}

function renderRoles(roles) {
  const container = document.getElementById('configRoles');
  container.innerHTML = '';

  if (!roles.length) {
    container.textContent = 'No se encontraron roles.';
    return;
  }

  roles.forEach(role => {
    const row = document.createElement('div');
    row.className = 'config-row';

    const name = document.createElement('strong');

    name.textContent = getValue(
      role,
      ['name', 'nombre'],
      'Rol sin nombre'
    );

    const color = getValue(role, ['color'], '');

    if (color) {
      const colorLabel = document.createElement('small');
      colorLabel.textContent = `Color: ${color}`;
      row.appendChild(name);
      row.appendChild(colorLabel);
    } else {
      row.appendChild(name);
    }

    container.appendChild(row);
  });
}

async function openConfiguration(server) {
  createConfigurationPanel();

  const panel = document.getElementById('configurationPanel');
  const serverPanel = document.querySelector('.server-panel');

  const loading = document.getElementById('configLoading');
  const content = document.getElementById('configContent');
  const error = document.getElementById('configError');

  serverPanel.hidden = true;
  panel.hidden = false;

  loading.hidden = false;
  content.hidden = true;
  error.hidden = true;

  document.getElementById('configServerName').textContent =
    server.name || 'Servidor';

  document.getElementById('configServerDescription').textContent =
    'Consultando información del servidor...';

  document.getElementById('configServerId').textContent =
    `ID: ${server.id}`;

  window.scrollTo({
    top: panel.offsetTop,
    behavior: 'smooth'
  });

  try {
    const data = await apiRequest(
      `/api/servers/${encodeURIComponent(server.id)}`
    );

    if (data.ok === false) {
      throw new Error(data.error || data.detail || 'No se pudieron obtener los datos.');
    }

    const guild = data.servidor || data.server || data;

    const name = getValue(
      guild,
      ['name', 'nombre'],
      server.name || 'Servidor'
    );

    document.getElementById('configServerName').textContent = name;

    document.getElementById('configServerDescription').textContent =
      `Información de ${name}`;

    document.getElementById('configServerId').textContent =
      `ID: ${server.id}`;

    const channels = getArray(data, [
      'canales',
      'channels'
    ]);

    const roles = getArray(data, [
      'roles'
    ]);

    renderChannels(channels);
    renderRoles(roles);

    loading.hidden = true;
    content.hidden = false;

  } catch (err) {
    console.error('Error cargando servidor:', err);

    loading.hidden = true;
    error.hidden = false;

    error.textContent =
      `No se pudo cargar el servidor: ${err.message}`;

    error.style.padding = '20px';
    error.style.color = '#b36b75';

    showToast('No se pudo cargar la información del servidor.');
  }
}

/* =====================================
   LISTA DE SERVIDORES
===================================== */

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

      img.src =
        `https://cdn.discordapp.com/icons/${encodeURIComponent(server.id)}/${encodeURIComponent(server.icon)}.png?size=128`;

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
      openConfiguration(server);
    });

    item.appendChild(info);
    item.appendChild(button);

    serverList.appendChild(item);
  });
}

/* =====================================
   CARGAR DASHBOARD
===================================== */

async function loadDashboard() {
  setConnectionStatus('Comprobando Discord...');

  try {
    const userData = await apiRequest('/api/me');

    if (!userData.autenticado) {
      throw new Error('Sesión no iniciada');
    }

    const user = userData.usuario || {};

    setConnectionStatus('Discord conectado');

    accountMessage.textContent =
      `Bienvenido, ${user.username || 'usuario'}`;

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

    accountMessage.textContent =
      'Conecta tu cuenta de Discord.';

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

/* =====================================
   CERRAR SESIÓN
===================================== */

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

    showToast(
      'No se pudo cerrar la sesión. Inténtalo de nuevo.'
    );
  }
}

loadDashboard();
