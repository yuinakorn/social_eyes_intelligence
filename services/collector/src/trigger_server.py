from __future__ import annotations

from http import HTTPStatus
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
import json
import logging
from typing import Callable

from .config import settings


logger = logging.getLogger("collector.trigger")


def serve_trigger_api(
    collect_single_page: Callable[[int], dict],
    collect_single_post_comments: Callable[[int], dict],
) -> None:
    class TriggerHandler(BaseHTTPRequestHandler):
        def do_GET(self) -> None:  # noqa: N802
            if self.path != "/health":
                self.respond_json(HTTPStatus.NOT_FOUND, {"error": "Not found"})
                return

            self.respond_json(HTTPStatus.OK, {"status": "ok"})

        def do_POST(self) -> None:  # noqa: N802
            try:
                payload = self.read_json_body()
                if self.path == "/collect":
                    page_id = int(payload.get("page_id"))
                    result = collect_single_page(page_id)
                elif self.path == "/collect-comments":
                    post_id = int(payload.get("post_id"))
                    result = collect_single_post_comments(post_id)
                else:
                    self.respond_json(HTTPStatus.NOT_FOUND, {"error": "Not found"})
                    return
                self.respond_json(HTTPStatus.OK, result)
            except ValueError as error:
                self.respond_json(HTTPStatus.BAD_REQUEST, {"error": str(error)})
            except Exception as error:  # pragma: no cover - defensive runtime path
                logger.exception("manual collect failed")
                self.respond_json(HTTPStatus.INTERNAL_SERVER_ERROR, {"error": str(error)})

        def log_message(self, format: str, *args) -> None:  # noqa: A003
            logger.info("%s - %s", self.address_string(), format % args)

        def read_json_body(self) -> dict:
            content_length = int(self.headers.get("Content-Length", "0"))
            raw_body = self.rfile.read(content_length) if content_length > 0 else b"{}"
            return json.loads(raw_body.decode("utf-8"))

        def respond_json(self, status: HTTPStatus, payload: dict) -> None:
            body = json.dumps(payload).encode("utf-8")
            self.send_response(status)
            self.send_header("Content-Type", "application/json")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)

    server = ThreadingHTTPServer(("0.0.0.0", settings.collector_http_port), TriggerHandler)
    logger.info("trigger api listening port=%s", settings.collector_http_port)
    server.serve_forever()
