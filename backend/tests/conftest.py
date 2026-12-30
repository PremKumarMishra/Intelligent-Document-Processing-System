import io
from httpx import AsyncClient,ASGITransport
from app.main import app
from app.db.session import engine
import pytest 
import pytest_asyncio

@pytest_asyncio.fixture
async def client():
    transport = ASGITransport(app)
    async with AsyncClient(transport=transport,base_url="http://test") as ac:
        yield ac

@pytest_asyncio.fixture(autouse=True)
async def cleanup_db_engine():
    yield
    await engine.dispose()


@pytest.fixture
async def dummy_pdf_file():
    stream = b"BT /F1 12 Tf 72 720 Td (Hello World) Tj ET"
    obj1 = b"1 0 obj\n<< /Type /Catalog /Pages 2 0 R >>\nendobj\n"
    obj2 = b"2 0 obj\n<< /Type /Pages /Kids [3 0 R] /Count 1 >>\nendobj\n"
    obj3 = (
        b"3 0 obj\n"
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] "
        b"/Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>\n"
        b"endobj\n"
    )
    obj4 = b"4 0 obj\n<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>\nendobj\n"
    obj5 = (
        f"5 0 obj\n<< /Length {len(stream)} >>\nstream\n".encode()
        + stream
        + b"\nendstream\nendobj\n"
    )
    header = b"%PDF-1.4\n"
    body = b""
    offsets = [0]
    for obj in (obj1, obj2, obj3, obj4, obj5):
        offsets.append(len(header) + len(body))
        body += obj
    xref_offset = len(header) + len(body)
    xref = f"xref\n0 {len(offsets)}\n0000000000 65535 f \n".encode()
    for off in offsets[1:]:
        xref += f"{off:010d} 00000 n \n".encode()
    trailer = (
        f"trailer\n<< /Size {len(offsets)} /Root 1 0 R >>\n"
        f"startxref\n{xref_offset}\n%%EOF"
    ).encode()

    pdf_bytes = header + body + xref + trailer
    return ("sample.pdf", io.BytesIO(pdf_bytes), "application/pdf")

