import os
import secrets
from urllib.parse import urlencode

import httpx
from fastapi import FastAPI, Request, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.sessions import SessionMiddleware
from starlette.responses import RedirectResponse, JSONResponse


# ==========================================
# CONFIGURACIÓN
# ==========================================

app = FastAPI(
    title="MUGI Dashboard API",
    description="Backend oficial de MUGI Dashboard",
    version="1.4.1"
)

CLIENT_ID = os.getenv("DISCORD_CLIENT_ID")
CLIENT_SECRET = os.getenv("DISCORD_CLIENT_SECRET")
REDIRECT_URI = os.getenv("DISCORD_REDIRECT_URI")
SESSION_SECRET = os.getenv("SESSION_SECRET")

MUGI_API_URL = os.getenv("MUGI_API_URL", "").rstrip("/")
MUGI_API_KEY = os.getenv("MUGI_API_KEY")

FRONTEND_URL = (
    "https://santiagoleonovandogomez-a11y.github.io/"
    "mugi-dashboard/"
)

FRONTEND_ORIGIN = (
    "https://santiagoleonovandogomez-a11y.github.io"
)

SESSIONS = {}


# ==========================================
# SEGURIDAD
# ==========================================

if not SESSION_SECRET:
    raise RuntimeError(
        "Falta configurar SESSION_SECRET en Render."
    )

app.add_middleware(
    CORSMiddleware,
    allow_origins=[FRONTEND_ORIGIN],
    allow_credentials=True,
    allow_methods=["GET", "POST"],
    allow_headers=["Content-Type"],
)

app.add_middleware(
    SessionMiddleware,
    secret_key=SESSION_SECRET,
    same_site="none",
    https_only=True,
    max_age=60 * 60 * 24 * 7
)


# ==========================================
# FUNCIONES
# ==========================================

def obtener_sesion(request: Request):
    session_id = request.session.get("user_session")

    if not session_id:
        raise HTTPException(
            status_code=401,
            detail="Debes iniciar sesión con Discord."
        )

    session = SESSIONS.get(session_id)

    if not session:
        request.session.clear()
        raise HTTPException(
            status_code=401,
            detail="Tu sesión expiró. Inicia sesión nuevamente."
        )

    return session


def tiene_permisos(guild):
    permissions = int(guild.get("permissions", 0))

    ADMINISTRATOR = 8
    MANAGE_GUILD = 32

    return (
        guild.get("owner", False)
        or bool(permissions & ADMINISTRATOR)
        or bool(permissions & MANAGE_GUILD)
    )


def verificar_servidor_autorizado(session, guild_id):
    for guild in session.get("guilds", []):
        if guild["id"] == guild_id:
            return guild

    raise HTTPException(
        status_code=403,
        detail="No tienes permisos para administrar este servidor."
    )


def comprobar_api_mugi():
    if not MUGI_API_URL or not MUGI_API_KEY:
        raise HTTPException(
            status_code=503,
            detail="La conexión con MUGI no está configurada."
        )


# ==========================================
# RUTAS PRINCIPALES
# ==========================================

@app.get("/")
async def inicio():
    return {
        "mensaje": "¡MUGI Dashboard está funcionando!",
        "estado": "online"
    }


@app.get("/api/health")
async def estado():
    return {
        "status": "ok",
        "proyecto": "MUGI Dashboard",
        "version": "1.4.1"
    }


# ==========================================
# CONEXIÓN CON EL BOT MUGI
# ==========================================

@app.get("/api/bot/health")
async def estado_bot(request: Request):

    obtener_sesion(request)
    comprobar_api_mugi()

    try:
        async with httpx.AsyncClient(timeout=15.0) as client:
            response = await client.get(
                f"{MUGI_API_URL}/health",
                headers={"X-Mugi-Key": MUGI_API_KEY}
            )

        if response.status_code == 401:
            raise HTTPException(
                status_code=502,
                detail="La API de MUGI rechazó la autenticación."
            )

        if response.status_code != 200:
            raise HTTPException(
                status_code=502,
                detail="MUGI respondió con un estado inesperado."
            )

        try:
            bot_data = response.json()
        except ValueError:
            raise HTTPException(
                status_code=502,
                detail="La respuesta de MUGI no es válida."
            )

        return {
            "conexion": "correcta",
            "bot": bot_data
        }

    except httpx.TimeoutException:
        raise HTTPException(
            status_code=504,
            detail="MUGI tardó demasiado en responder."
        )

    except httpx.RequestError:
        raise HTTPException(
            status_code=502,
            detail="No se pudo conectar con el servidor de MUGI."
        )


# ==========================================
# CONSULTAR SERVIDOR, CANALES Y ROLES
# ==========================================

@app.get("/api/servers/{guild_id}")
async def consultar_servidor(
    guild_id: str,
    request: Request
):

    session = obtener_sesion(request)

    if not guild_id.isdigit():
        raise HTTPException(
            status_code=400,
            detail="ID de servidor inválido."
        )

    verificar_servidor_autorizado(session, guild_id)
    comprobar_api_mugi()

    try:
        async with httpx.AsyncClient(timeout=20.0) as client:
            response = await client.get(
                f"{MUGI_API_URL}/servers/{guild_id}",
                headers={"X-Mugi-Key": MUGI_API_KEY}
            )

        if response.status_code == 401:
            raise HTTPException(
                status_code=502,
                detail="La API de MUGI rechazó la autenticación."
            )

        if response.status_code == 404:
            raise HTTPException(
                status_code=404,
                detail="MUGI no está presente en ese servidor."
            )

        if response.status_code != 200:
            raise HTTPException(
                status_code=502,
                detail="No se pudo consultar la información del servidor."
            )

        try:
            datos = response.json()
        except ValueError:
            raise HTTPException(
                status_code=502,
                detail="MUGI devolvió una respuesta inválida."
            )

        if not isinstance(datos, dict) or not datos.get("ok"):
            raise HTTPException(
                status_code=502,
                detail="La respuesta de MUGI no tiene el formato esperado."
            )

        return datos

    except httpx.TimeoutException:
        raise HTTPException(
            status_code=504,
            detail="MUGI tardó demasiado en responder."
        )

    except httpx.RequestError:
        raise HTTPException(
            status_code=502,
            detail="No se pudo conectar con MUGI."
        )


# ==========================================
# INICIAR SESIÓN CON DISCORD
# ==========================================

@app.get("/auth/discord")
async def iniciar_discord(request: Request):

    if not all([CLIENT_ID, REDIRECT_URI]):
        raise HTTPException(
            status_code=503,
            detail="OAuth2 todavía no está configurado."
        )

    state = secrets.token_urlsafe(32)

    request.session.clear()
    request.session["oauth_state"] = state

    params = {
        "client_id": CLIENT_ID,
        "redirect_uri": REDIRECT_URI,
        "response_type": "code",
        "scope": "identify guilds",
        "state": state
    }

    url = (
        "https://discord.com/oauth2/authorize?"
        + urlencode(params)
    )

    return RedirectResponse(url)


# ==========================================
# CALLBACK DE DISCORD
# ==========================================

@app.get("/auth/callback")
async def callback(
    request: Request,
    code: str = None,
    state: str = None
):

    saved_state = request.session.pop("oauth_state", None)

    if (
        not saved_state
        or not state
        or not secrets.compare_digest(saved_state, state)
    ):
        raise HTTPException(
            status_code=400,
            detail="Estado OAuth2 inválido."
        )

    if not code:
        raise HTTPException(
            status_code=400,
            detail="Discord no devolvió un código."
        )

    if not all([CLIENT_ID, CLIENT_SECRET, REDIRECT_URI]):
        raise HTTPException(
            status_code=503,
            detail="Falta configurar OAuth2 en Render."
        )

    async with httpx.AsyncClient(timeout=20.0) as client:

        token_response = await client.post(
            "https://discord.com/api/oauth2/token",
            data={
                "client_id": CLIENT_ID,
                "client_secret": CLIENT_SECRET,
                "grant_type": "authorization_code",
                "code": code,
                "redirect_uri": REDIRECT_URI
            },
            headers={
                "Content-Type": "application/x-www-form-urlencoded"
            }
        )

        if token_response.status_code != 200:
            raise HTTPException(
                status_code=502,
                detail="No se pudo autenticar con Discord."
            )

        access_token = token_response.json()["access_token"]

        headers = {
            "Authorization": f"Bearer {access_token}"
        }

        user_response = await client.get(
            "https://discord.com/api/v10/users/@me",
            headers=headers
        )

        guild_response = await client.get(
            "https://discord.com/api/v10/users/@me/guilds",
            headers=headers
        )

    if user_response.status_code != 200:
        raise HTTPException(
            status_code=502,
            detail="No se pudo obtener tu perfil."
        )

    if guild_response.status_code != 200:
        raise HTTPException(
            status_code=502,
            detail="No se pudieron obtener tus servidores."
        )

    user = user_response.json()
    guilds = guild_response.json()

    manageable_guilds = [
        {
            "id": guild["id"],
            "name": guild["name"],
            "icon": guild.get("icon"),
            "owner": guild.get("owner", False)
        }
        for guild in guilds
        if tiene_permisos(guild)
    ]

    session_id = secrets.token_urlsafe(32)

    SESSIONS[session_id] = {
        "user": {
            "id": user["id"],
            "username": user["username"],
            "global_name": user.get("global_name"),
            "avatar": user.get("avatar")
        },
        "guilds": manageable_guilds
    }

    request.session.clear()
    request.session["user_session"] = session_id

    return RedirectResponse(
        FRONTEND_URL,
        status_code=303
    )


# ==========================================
# INFORMACIÓN DEL USUARIO
# ==========================================

@app.get("/api/me")
async def mi_perfil(request: Request):

    session = obtener_sesion(request)

    return {
        "autenticado": True,
        "usuario": session["user"]
    }


# ==========================================
# SERVIDORES DEL USUARIO
# ==========================================

@app.get("/api/servers")
async def mis_servidores(request: Request):

    session = obtener_sesion(request)

    return {
        "servidores": session["guilds"]
    }


# ==========================================
# CERRAR SESIÓN
# ==========================================

@app.post("/auth/logout")
async def cerrar_sesion(request: Request):

    origin = request.headers.get("origin")

    if origin != FRONTEND_ORIGIN:
        raise HTTPException(
            status_code=403,
            detail="Origen no autorizado."
        )

    session_id = request.session.get("user_session")

    if session_id:
        SESSIONS.pop(session_id, None)

    request.session.clear()

    return JSONResponse({
        "mensaje": "Sesión cerrada correctamente."
    })
