"""Turn uploaded files into plain text."""
import io
import re
from dataclasses import dataclass, field
from email import message_from_bytes, policy
from email.message import EmailMessage
from html.parser import HTMLParser

from pypdf import PdfReader

from ..core.exceptions import Unprocessable


class UnreadableFile(Unprocessable):
    """The file can't be used. The message says why, for the user."""

    code = "unreadable_file"


@dataclass(frozen=True)
class ReadRequest:
    text: str
    unread_attachments: list[str] = field(default_factory=list)  # file names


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


class _HtmlText(HTMLParser):
    """Collects the text a person would see in an HTML email, one line per block or table row."""

    BLOCKS = {"address", "blockquote", "br", "div", "h1", "h2", "h3", "h4", "h5", "h6", "hr", "li", "p", "table", "tr"}
    HIDDEN = {"head", "script", "style", "title"}

    def __init__(self):
        super().__init__()  # turns &nbsp; and the like into characters
        self.pieces: list[str] = []
        self.hidden = ""  # the hidden element we are inside, if any

    def handle_starttag(self, tag: str, attrs: list) -> None:
        if not self.hidden and tag in self.HIDDEN:
            self.hidden = tag
        elif self.hidden == "head" and tag == "body":
            self.hidden = ""  # </head> may be left out
        self._space(tag)

    def handle_endtag(self, tag: str) -> None:
        if tag == self.hidden:
            self.hidden = ""
        self._space(tag)

    def handle_data(self, data: str) -> None:
        if not self.hidden:
            self.pieces.append(re.sub(r"\s+", " ", data))  # a line break in the source is only a space

    def _space(self, tag: str) -> None:
        if tag in self.BLOCKS:
            self.pieces.append("\n")
        elif tag in ("td", "th"):
            self.pieces.append(" ")  # keep "2 | pallet truck" on one line


def html_to_text(html: str) -> str:
    parser = _HtmlText()
    parser.feed(html)
    parser.close()
    lines = (" ".join(line.split()) for line in "".join(parser.pieces).split("\n"))
    return "\n".join(line for line in lines if line)


def _email_body(message: EmailMessage) -> str:
    """The plain text body, or the HTML one as text when there is no plain text."""
    for kind in ("plain", "html"):
        body = message.get_body(preferencelist=(kind,))
        if body:
            content = body.get_content()
            text = html_to_text(content) if kind == "html" else content
            if text.strip():
                return text
    return ""


def read_email(data: bytes) -> ReadRequest:
    """Read an .eml file: headers, body, and the text of any PDF attachments.

    An attachment that can't be read, such as a scan, is left out and named in the result,
    unless nothing else in the email can be read either.
    """
    message = message_from_bytes(data, policy=policy.default)
    body = _email_body(message)
    parts = [body] if body else []
    unread, problem = [], None
    for attachment in message.iter_attachments():
        if attachment.get_content_type() == "application/pdf":
            try:
                parts.append(read_pdf(attachment.get_payload(decode=True)))
            except UnreadableFile as exc:
                problem = exc
                unread.append(attachment.get_filename() or "attachment.pdf")
    if not parts:
        raise problem or UnreadableFile("This email has no text or PDF attachment.")
    headers = [f"From: {message.get('From', '')}", f"Subject: {message.get('Subject', '')}", ""]
    return ReadRequest("\n".join(headers + parts), unread)


def read_upload(filename: str, data: bytes) -> ReadRequest:
    name = filename.lower()
    if name.endswith(".pdf"):
        return ReadRequest(read_pdf(data))
    if name.endswith(".eml"):
        return read_email(data)
    if name.endswith(".txt"):
        try:
            return ReadRequest(data.decode("utf-8"))
        except UnicodeDecodeError as exc:
            raise UnreadableFile("This text file is not UTF-8.") from exc
    raise UnreadableFile("Only .pdf, .eml and .txt files are supported.")
