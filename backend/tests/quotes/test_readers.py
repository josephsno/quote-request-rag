"""Checks what is read from emails: HTML bodies, and attachments that can't be read."""
import io
from email.message import EmailMessage

import pytest
from pypdf import PdfWriter

from app.quotes.readers import UnreadableFile, html_to_text, read_email

from ..conftest import API, DATA, assert_error


def scan() -> bytes:
    """A PDF page with no text on it, as a scanner makes."""
    writer = PdfWriter()
    writer.add_blank_page(200, 200)
    out = io.BytesIO()
    writer.write(out)
    return out.getvalue()


def email(body: str = "", html: str = "", pdfs: dict[str, bytes] | None = None) -> bytes:
    message = EmailMessage()
    message["From"] = "buyer@example.com"
    if body or not html:
        message.set_content(body)
    if html and body:
        message.add_alternative(html, subtype="html")
    elif html:
        message.set_content(html, subtype="html")
    for name, data in (pdfs or {}).items():
        message.add_attachment(data, maintype="application", subtype="pdf", filename=name)
    return message.as_bytes()


def post(client, data: bytes):
    return client.post(f"{API}/quotes/file", files={"file": ("request.eml", data)})


def test_scanned_attachment_does_not_refuse_the_email(client):
    response = post(client, email("5 x safety helmet white", pdfs={"scan.pdf": scan()}))
    assert response.status_code == 200
    body = response.json()
    assert [item["quantity"] for item in body["items"]] == [5]
    assert body["unread_attachments"] == ["scan.pdf"]


def test_readable_attachment_is_kept_next_to_a_scan():
    good = (DATA / "requests" / "request.pdf").read_bytes()
    request = read_email(email("Please quote:", pdfs={"scan.pdf": scan(), "order.pdf": good, "bad.pdf": b"x"}))
    assert request.unread_attachments == ["scan.pdf", "bad.pdf"]
    assert len(request.text) > 100


def test_email_with_only_a_scan_is_refused(client):
    response = post(client, email(pdfs={"scan.pdf": scan()}))
    assert_error(response, 422, "unreadable_file")
    assert "OCR" in response.json()["error"]["message"]


def test_empty_email_is_refused():
    with pytest.raises(UnreadableFile):
        read_email(email())


def test_html_only_email(client):
    html = "<html><body><p>Please quote:</p><ul><li>5 x safety helmet white</li><li>1 x air compressor 100&nbsp;l 230 V</li></ul></body></html>"
    body = post(client, email(html=html)).json()
    assert [item["matches"][0]["sku"] for item in body["items"]] == ["HLM-WHT", "CMP-100"]
    assert body["unread_attachments"] == []


def test_plain_text_is_preferred_over_html():
    assert "plain" in read_email(email("the plain one", "<p>the other</p>")).text
    assert "other" not in read_email(email("the plain one", "<p>the other</p>")).text


def test_html_to_text_keeps_rows_together_and_drops_what_is_not_shown():
    html = """<head><title>T</title><style>p {color: red}</style></head>
    <table><tr><th>Qty</th><th>Item</th></tr><tr><td>2</td><td>hand <b>pallet</b>
    truck</td></tr></table>Thanks<br>Ada<script>x()</script>"""
    assert html_to_text(html) == "Qty Item\n2 hand pallet truck\nThanks\nAda"


def test_html_without_a_closing_head_tag():
    assert html_to_text("<head><meta charset=utf-8><body>5 x drill") == "5 x drill"
