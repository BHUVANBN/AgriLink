import os, sys

sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
os.environ.setdefault("JWT_ACCESS_SECRET", "test-secret")

import jwt
from fastapi import Depends, FastAPI
from fastapi.testclient import TestClient

import auth

auth.JWT_SECRET = "test-secret"
auth._redis = False  # no Redis in unit tests → revocation checks skipped

app = FastAPI()


@app.get("/me")
async def me(user: dict = Depends(auth.get_current_user)):
    return {"sub": user["sub"]}


client = TestClient(app)
TOKEN = jwt.encode({"sub": "u1", "role": "farmer", "type": "access"}, "test-secret", algorithm="HS256")


def test_accepts_session_cookie_like_the_browser_sends():
    r = client.get("/me", cookies={"agrilink_access": TOKEN})
    assert r.status_code == 200 and r.json() == {"sub": "u1"}


def test_accepts_bearer_header():
    r = client.get("/me", headers={"Authorization": f"Bearer {TOKEN}"})
    assert r.status_code == 200


def test_rejects_missing_token_with_401():
    assert client.get("/me").status_code == 401


def test_rejects_refresh_token():
    refresh = jwt.encode({"sub": "u1", "type": "refresh"}, "test-secret", algorithm="HS256")
    assert client.get("/me", cookies={"agrilink_access": refresh}).status_code == 401


if __name__ == "__main__":
    for name, fn in list(globals().items()):
        if name.startswith("test_"):
            fn(); print("ok", name)
