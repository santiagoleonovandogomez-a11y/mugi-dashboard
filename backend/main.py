import os
import secrets
from urllib.parse import urlencode

import httpx
from fastapi import FastAPI, Request, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from starlette.middleware.sessions import SessionMiddleware
from starlette.responses import RedirectResponse

app = FastAPI(
    title="MUGI Dashboard API",
    description="Backend oficial de MUGI Dashboard",
    version="1.1.0"
)

CLIENT_ID = os.getenv("DISCORD_CLIENT_ID")
CLIENT_SECRET = os.getenv("DISCORD_CLIENT_SECRET")
REDIRECT_URI = os.getenv("DISCORD_REDIRECT_URI")
SESSION_SECRET = os.getenv("SESSION_SECRET")

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://santiagoleonovandogomez-a11y.github.io"
    ],
    allow_credentials=True,
    allow_methods=["GET"],
    allow_headers=["Content-Type"],
)

app.add_middleware(
    SessionMiddleware,
    secret_key=SESSION_SECRET or "CONFIGURAR_SESSION_SECRET",
    same_site="lax",
    https_only=True
)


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
        "version": "1.1.0"
    }


@app.get("/auth/discord")
async def iniciar_discord(request: Request):

    if not CLIENT_ID or not REDIRECT_URI:
        raise HTTPException(
            status_code=503,
            detail="OAuth2 todavía no está configurado."
        )

    state = secrets.token_urlsafe(32)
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


@app.get("/auth/callback")
async def callback(request: Request, code: str = None, state: str = None):

    saved_state = request.session.pop("oauth_state", None)

    if not saved_state or not state or not secrets.compare_digest(
        saved_state, state
    ):
        raise HTTPException(
            status_code=400,
            detail="Estado OAuth2 inválido."
        )

    if not code:
        raise HTTPException(
            status_code=400,
            detail="Discord no devolvió un código de autorización."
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
                detail="No se pudo completar la autenticación con Discord."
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
            detail="No se pudo obtener el perfil de Discord."
        )

    if guild_response.status_code != 200:
        raise HTTPException(
            status_code=502,
            detail="No se pudieron obtener los servidores."
        )

    return {
        "mensaje": "¡Conectado correctamente con Discord!",
        "usuario": user_response.json(),
        "servidores": guild_response.json()
    }
