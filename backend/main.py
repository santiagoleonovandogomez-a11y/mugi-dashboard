from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

app = FastAPI(
    title="MUGI Dashboard API",
    description="Backend oficial de MUGI Dashboard",
    version="1.0.0"
)

# Permitir conexiones desde nuestra web
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://santiagoleonovandogomez-a11y.github.io"
    ],
    allow_credentials=True,
    allow_methods=["GET"],
    allow_headers=["Content-Type"],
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
        "version": "1.0.0"
    }
