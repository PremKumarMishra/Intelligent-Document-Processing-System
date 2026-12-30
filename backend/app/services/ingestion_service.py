import io
from app.db.models import Document,DocumentChunk
from app.services.embedding_service import embed_texts
from pypdf import PdfReader
from pypdf.errors import FileNotDecryptedError,PdfReadError,EmptyFileError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import func
from fastapi import status,HTTPException
import uuid

async def  process_ingest_pdf(file_name:str,file_bytes:bytes,db:AsyncSession) -> Document:
    try:
        reader = PdfReader(io.BytesIO(file_bytes))
        if reader.is_encrypted:
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,detail="Encrypted or password-protected pdfs are not supported")    
        pages = reader.pages
    except HTTPException:
        raise
    except (FileNotDecryptedError,PdfReadError,EmptyFileError,Exception):
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,detail="Invalid / Corrupted pdf file")
    document_id = uuid.uuid4()
    chunk_list = []

    for page_idx,page in enumerate(pages):
        try:
            raw_text = page.extract_text() or ""
        except Exception:
            raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,detail=f"Failed to extract text from page {page_idx+1}")
        if not raw_text.strip():
            continue
        chunk_size = 500
        overlap = 50
        start = 0
        while start < len(raw_text):
            chunk = raw_text[start:start+chunk_size]
            if chunk.strip():
                vector = await embed_texts(chunk)
                document_chunk = DocumentChunk(
                    ID = uuid.uuid4(),
                    document_id = document_id,
                    page_number = page_idx,
                    page_content = chunk,
                    embedding = vector,
                    fts_tokens = func.to_tsvector("english",chunk)
                )
                chunk_list.append(document_chunk)
            start+= (chunk_size - overlap)
    if not chunk_list:
        print("No Chunk")
        raise HTTPException(status_code=status.HTTP_422_UNPROCESSABLE_CONTENT,detail="No extractable text found in PDF (scanned or image-only PDFs are not supported).")
    
    document = Document(ID=document_id,file_name=file_name,file_type="pdf")
    db.add(document)
    db.add_all(chunk_list)
    await db.commit()
    await db.refresh(document)
    return document
    