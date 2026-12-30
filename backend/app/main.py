from contextlib import asynccontextmanager
import logging
import asyncio
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from sqlalchemy import text
from sqlalchemy.exc import OperationalError
from app.db.session import engine
from app.db.models import Base
from app.core.config import settings
from app.core.exceptions import IDPBaseException,idp_exception_handler,global_unhandled_exception_handler
from app.api.v1 import router

#Logger
logger = logging.getLogger(__name__)

async def lifespan(app:FastAPI):
    for attempt in range(1,settings.DB_MAX_RETRY+1):
        try:
            async with engine.begin() as conn:
                await conn.execute(text("CREATE EXTENSION IF NOT EXISTS vector;"))
                await conn.run_sync(Base.metadata.create_all)
                logger.info("Database initialized successfully")
                break
        except (OSError,OperationalError) as e:
            if attempt == settings.DB_MAX_RETRY:
                logger.error("Database connection failed after %s attempts.", settings.DB_MAX_RETRY)
                raise
            delay = settings.DB_RETRY_DELAY * (2**(attempt-1))
            logger.warning("Database connection failed (attemp %s/%s) retrying in %.1fs",attempt,settings.DB_MAX_RETRY,delay)
            await asyncio.sleep(delay)
    yield
    await engine.dispose()

app = FastAPI(
    title=settings.PROJECT_NAME,
    openapi_url=f"{settings.API_V1_STR}/openapi.json",
    lifespan=lifespan
)

app.add_middleware(
    CORSMiddleware,
    allow_credentials=True,
    allow_headers=["*"],
    allow_methods=["*"],
    allow_origins=["*"],

)

app.include_router(router.api_router,prefix=settings.API_V1_STR)

app.add_exception_handler(IDPBaseException,idp_exception_handler)
app.add_exception_handler(Exception,global_unhandled_exception_handler)

@app.get("/health")
async def health_check():
    return {"status" : "online","system" : settings.PROJECT_NAME}