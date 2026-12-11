"""Trivial tests that need no model or backend — enough for CI to do real work."""

import httpx

from app import main as ai_main
from app.main import TaskFetchError, _format_tasks_for_prompt, app


def test_index_is_not_a_404():
    """A bare /api/ai rewrites to / at the Gateway. It used to 404, which reads
    as "the service is down" rather than "you missed the path"."""
    client = app.test_client()
    resp = client.get("/")
    assert resp.status_code == 200
    assert resp.get_json()["service"] == "ai-service"


def test_missing_task_context_is_a_503_not_a_confident_lie(monkeypatch):
    """Fail closed.

    This used to return 200 and stream a summary of "(no tasks)" — the model
    inventing a project it had been told nothing about. A wrong answer that
    looks right is worse than an error, so an unreachable backend must surface
    as a real status code. It can be a real one here precisely because no
    streaming has started yet.
    """
    def boom(_project_id, _session_token):
        raise TaskFetchError("backend unreachable: simulated")

    monkeypatch.setattr(ai_main, "_fetch_tasks", boom)
    monkeypatch.setattr(ai_main, "_verify_session", lambda _session: None)
    client = app.test_client()

    for path, payload in (
        ("/summarise", {"project_id": 1}),
        ("/ask", {"project_id": 1, "question": "what is blocked?"}),
    ):
        client.set_cookie("devboard_session", "valid-session")
        client.set_cookie("devboard_csrf", "valid-csrf")
        resp = client.post(
            path,
            json=payload,
            headers={"Origin": "http://localhost", "X-CSRF-Token": "valid-csrf"},
        )
        assert resp.status_code == 503, path
        assert "unreachable" in resp.get_json()["error"]


def test_health():
    client = app.test_client()
    resp = client.get("/health")
    assert resp.status_code == 200
    body = resp.get_json()
    assert body["status"] == "ok"
    assert body["service"] == "ai-service"


def test_summarise_requires_project_id(monkeypatch):
    monkeypatch.setattr(ai_main, "_verify_session", lambda _session: None)
    client = app.test_client()
    client.set_cookie("devboard_session", "valid-session")
    client.set_cookie("devboard_csrf", "valid-csrf")
    resp = client.post(
        "/summarise",
        json={},
        headers={"Origin": "http://localhost", "X-CSRF-Token": "valid-csrf"},
    )
    assert resp.status_code == 400


def test_ai_routes_reject_missing_session():
    client = app.test_client()
    client.set_cookie("devboard_csrf", "valid-csrf")
    resp = client.post(
        "/ask",
        json={"project_id": 1, "question": "what is blocked?"},
        headers={"Origin": "http://localhost", "X-CSRF-Token": "valid-csrf"},
    )
    assert resp.status_code == 401


def test_ai_routes_reject_backend_rejected_session(monkeypatch):
    def reject_session(_session):
        raise ai_main.AuthenticationError("authentication required")

    monkeypatch.setattr(ai_main, "_verify_session", reject_session)
    client = app.test_client()
    client.set_cookie("devboard_session", "invalid-session")
    client.set_cookie("devboard_csrf", "valid-csrf")
    resp = client.post(
        "/ask",
        json={"project_id": 1, "question": "what is blocked?"},
        headers={"Origin": "http://localhost", "X-CSRF-Token": "valid-csrf"},
    )
    assert resp.status_code == 401


def test_ai_routes_require_csrf_and_same_origin(monkeypatch):
    monkeypatch.setattr(ai_main, "_verify_session", lambda _session: None)
    client = app.test_client()
    client.set_cookie("devboard_session", "valid-session")
    client.set_cookie("devboard_csrf", "valid-csrf")

    missing_token = client.post(
        "/ask",
        json={"project_id": 1, "question": "what is blocked?"},
        headers={"Origin": "http://localhost"},
    )
    cross_origin = client.post(
        "/ask",
        json={"project_id": 1, "question": "what is blocked?"},
        headers={"Origin": "http://attacker.example", "X-CSRF-Token": "valid-csrf"},
    )
    assert missing_token.status_code == 403
    assert cross_origin.status_code == 403


def test_authorized_ai_request_forwards_session_cookie(monkeypatch):
    calls = []

    class MockClient:
        def __enter__(self):
            return self

        def __exit__(self, *_args):
            return False

        def get(self, url, cookies):
            calls.append((url, cookies))
            if url.endswith("/auth/verify"):
                return httpx.Response(204, request=httpx.Request("GET", url))
            return httpx.Response(
                200,
                json={"tasks": [{"id": 4, "title": "Deploy", "status": "todo", "priority": "high"}]},
                request=httpx.Request("GET", url),
            )

    monkeypatch.setattr(ai_main.httpx, "Client", lambda **_kwargs: MockClient())
    monkeypatch.setattr(ai_main, "stream_chat", lambda _messages: iter(["ok"]))
    client = app.test_client()
    client.set_cookie("devboard_session", "browser-session")
    client.set_cookie("devboard_csrf", "browser-csrf")
    response = client.post(
        "/ask",
        json={"project_id": 1, "question": "what is blocked?"},
        headers={"Origin": "http://localhost", "X-CSRF-Token": "browser-csrf"},
        buffered=True,
    )

    assert response.status_code == 200
    assert "data: [DONE]" in response.get_data(as_text=True)
    assert len(calls) == 2
    assert calls[0][0].endswith("/auth/verify")
    assert calls[0][1] == {"devboard_session": "browser-session"}
    assert calls[1][0].endswith("/tasks?project_id=1")
    assert calls[1][1] == {"devboard_session": "browser-session"}


def test_format_tasks_empty():
    assert _format_tasks_for_prompt([]) == "(no tasks)"


def test_format_tasks_lines():
    out = _format_tasks_for_prompt([{"id": 1, "status": "todo", "priority": "high", "title": "X"}])
    assert "#1" in out and "todo/high" in out and "X" in out
