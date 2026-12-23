"""Turn uploaded files into plain text."""
import io
from email import message_from_bytes, policy

from pypdf import PdfReader

from ..core.exceptions import Unprocessable


class UnreadableFile(Unprocessable):
    """The file can't be used. The message says why, for the user."""

    code = "unreadable_file"


def read_pdf(data: bytes) -> str:
    if not data.startswith(b"%PDF"):
        raise UnreadableFile("This is not a valid PDF.")
    try:
        text = "\n".join(page.extract_text() or "" for page in PdfReader(io.BytesIO(data)).pages)
    except Exception as exc:
        raise UnreadableFile("This PDF could not be read.") from exc
    if not text.strip():
        raise UnreadableFile("This PDF has no text. It may be a scan, which needs OCR.")
    return text


def read_email(data: bytes) -> str:
    """Read an .eml file: headers, body, and the text of any PDF attachments."""
    message = message_from_bytes(data, policy=policy.default)
    parts = [f"From: {message.get('From', '')}", f"Subject: {message.get('Subject', '')}", ""]
    body = message.get_body(preferencelist=("plain",))
    if body:
        parts.append(body.get_content())
    for attachment in message.iter_attachments():
        if attachment.get_content_type() == "application/pdf":
            parts.append(read_pdf(attachment.get_payload(decode=True)))
    if len(parts) == 3:
        raise UnreadableFile("This email has no plain text or PDF attachment.")
    return "\n".join(parts)


def read_upload(filename: str, data: bytes) -> str:
    name = filename.lower()
    if name.endswith(".pdf"):
        return read_pdf(data)
    if name.endswith(".eml"):
        return read_email(data)
    if name.endswith(".txt"):
        try:
            return data.decode("utf-8")
        except UnicodeDecodeError as exc:
            raise UnreadableFile("This text file is not UTF-8.") from exc
    raise UnreadableFile("Only .pdf, .eml and .txt files are supported.")
