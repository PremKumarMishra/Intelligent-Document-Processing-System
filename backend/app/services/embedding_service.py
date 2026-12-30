import asyncio
from functools import lru_cache
from sentence_transformers import SentenceTransformer

@lru_cache(maxsize=1)
def get_embedding_model() -> SentenceTransformer:
    return SentenceTransformer("all-MiniLM-L6-v2")

async def embed_texts(texts:list[str]) -> list[list[float]]:
    model = get_embedding_model()
    embeddings = await asyncio.to_thread(model.encode,texts,normalize_embeddings=True)
    return embeddings.tolist()