"""Business flows against the FastAPI app. Run with python -m pytest tests/test_workspace.py."""

import shutil
from concurrent.futures import ThreadPoolExecutor
from datetime import date, timedelta
from threading import Barrier
from uuid import uuid4

import pytest
from fastapi.testclient import TestClient

from server import workspace


@pytest.fixture(scope="session")
def seed_db(tmp_path_factory):
    # Seed once without touching an installed database, even if CARE_DB is set.
    db = tmp_path_factory.mktemp("seed") / "care.sqlite3"
    with pytest.MonkeyPatch.context() as patch:
        patch.setattr(workspace, "PG", False)
        patch.setattr(workspace, "DB", str(db))
        workspace.setup()
    return db


@pytest.fixture
def client(seed_db, tmp_path, monkeypatch):
    monkeypatch.setattr(workspace, "PG", False)
    monkeypatch.setattr(workspace, "DB", str(shutil.copy(seed_db, tmp_path)))
    with TestClient(workspace.app) as c:
        yield c


class User:
    def __init__(self, client, login, mode="demo", **details):
        self.client = client
        result = client.post("/api/auth", json=dict(mode=mode, login=login, **details))
        assert result.status_code == 200, result.text
        self.headers = {"Authorization": "Bearer " + result.json()["token"]}

    def state(self):
        result = self.client.get("/api/state", headers=self.headers)
        assert result.status_code == 200, result.text
        return result.json()

    def post(self, action, *, rid=None, **payload):
        body = dict(action=action, rid=rid or uuid4().hex, payload=payload)
        return self.client.post("/api/action", headers=self.headers, json=body)

    def do(self, action, **payload):
        result = self.post(action, **payload)
        assert result.status_code == 200 and result.json()["ok"], result.text


def row(pid, text="晚餐半碗"):
    return dict(
        bed=pid, text=text, quote="老人说想稍后再吃", source="口述",
        date=workspace.today(), time="17:55", kind="meal",
    )


def test_empty_home_admission_plan_move_exit(client, monkeypatch):
    admin = User(client, "sun-owner", mode="register", org="向阳院", password="Synthetic0")
    first = admin.state()
    assert not first["demo"]
    for key in ("beds", "staff", "people", "records", "tasks", "plans"):
        assert first[key] == []
    admin.do("bed", room="201", code="1")
    admin.do("bed", room="202", code="2")
    admin.do("staff", name="护理甲", shift="日班", login="sun-carer", password="Synthetic1", group=0)
    staff = User(client, "sun-carer", mode="login", password="Synthetic1")
    owner = staff.state()["me"]["id"]
    data = dict(name="陈阿姨", age=76, group=0, level="二级")
    admin.do("resident", code="1", **data)
    assert admin.post("resident", code="1", **data).status_code == 400
    pid = admin.state()["people"][0]["id"]
    assert pid != "1"
    admin.do("plan", bed=pid, title="晚餐情况", time="17:30", owner=owner)
    tasks = staff.state()["tasks"]
    assert len(tasks) == 1
    task = tasks[0]
    staff.do("save", rows=[row(pid)], task=task["id"])
    saved = staff.state()
    assert saved["tasks"][0]["done"] == saved["records"][0]["id"]
    admin.do("resident", id=pid, code="2", **data)
    moved = staff.state()
    assert moved["people"][0]["id"] == pid
    assert moved["people"][0]["code"] == "2"
    assert moved["records"][0]["code"] == "1"
    assert moved["records"][0]["bed"] == pid

    # Only one new task per day even across repeated state reads.
    tomorrow = (date.today() + timedelta(days=1)).isoformat()
    monkeypatch.setattr(workspace, "today", lambda: tomorrow)
    assert len(staff.state()["tasks"]) == len(staff.state()["tasks"]) == 2
    admin.do("exit", id=pid)
    archived = admin.state()
    assert not archived["people"][0]["active"]
    assert not archived["plans"][0]["active"]
    assert all(t["done"] for t in archived["tasks"])
    admin.do("resident", code="2", **data)
    assert staff.state()["people"][0]["id"] != pid
    assert staff.state()["records"] == []
    assert admin.state()["records"][0]["bed"] == pid


def test_repeat_call_retries_and_concurrent_claim(client):
    elder, day, night = [User(client, name) for name in ("elder", "day", "night")]
    elder.do("call", kind="如厕协助", rid="send1")
    elder.do("call", kind="如厕协助", rid="send1")
    elder.do("call", kind="如厕协助", rid="send2")
    calls = elder.state()["calls"]
    assert len(calls) == 1 and calls[0]["count"] == 2
    cid = calls[0]["id"]
    ready = Barrier(2)

    def take(carer):
        ready.wait(timeout=5)
        return carer.post("take", id=cid).status_code

    with ThreadPoolExecutor(max_workers=2) as workers:
        codes = list(workers.map(take, [day, night]))
    assert sorted(codes) == [200, 409]
    winner, other = [day, night] if codes[0] == 200 else [night, day]
    assert other.post("arrive", id=cid).status_code == 409
    assert winner.post("closeCall", id=cid, result="未到场").status_code == 409
    winner.do("arrive", id=cid)
    winner.do("closeCall", id=cid, result="已陪同返回", follow="晚班回访")
    call = elder.state()["calls"][0]
    assert call["status"] == "closed"
    assert call["handler"] == winner.state()["me"]["name"]
    assert len(call["log"]) == 5
    state = winner.state()
    result = next(r for r in state["records"] if r.get("call") == cid)
    assert any(t["ref"] == result["id"] and t["title"] == "晚班回访" for t in state["tasks"])
    elder.do("call", kind="如厕协助")
    assert len(elder.state()["calls"]) == 2


def test_family_sharing_is_explicit_and_revocable(client):
    admin, day, family = [User(client, name) for name in ("manager", "day", "family")]
    pid = family.state()["people"][0]["id"]
    day.do("save", rows=[row(pid)])
    record = next(r for r in day.state()["records"] if r["source"] == "口述")
    assert all(r["id"] != record["id"] for r in family.state()["records"])
    day.do("shareRecord", id=record["id"])
    shared = next(r for r in family.state()["records"] if r["id"] == record["id"])
    assert shared["text"] == record["text"]
    assert not {"quote", "versions", "by"} & shared.keys()
    day.do("save", rows=[row(pid, "晚餐一碗")], correction=record["id"], version=0)
    assert all(r["id"] != record["id"] for r in family.state()["records"])
    assert day.post("save", rows=[row(pid)], correction=record["id"], version=0).status_code == 409
    revised = next(r for r in day.state()["records"] if r["id"] == record["id"])
    assert revised["versions"][0]["text"] == "晚餐半碗"
    family.do("message", text="周末来探访")
    message = next(m for m in day.state()["messages"] if m["text"] == "周末来探访")
    day.do("reply", id=message["id"], text="已收到")
    assert any(m["reply"] == "已收到" for m in family.state()["messages"])
    admin.do("share", bed=pid, shared=False)
    assert client.get("/api/state", headers=family.headers).status_code in (401, 403)
    assert family.post("message", text="旧会话").status_code in (401, 403)
    assert client.get("/api/state", headers=day.headers).status_code == 200


def test_pending_handoff_can_change_but_must_be_reviewed_before_signing(client):
    day, night = User(client, "day"), User(client, "night")
    source = day.state()
    owner, recipient = source["me"]["id"], night.state()["me"]["id"]
    pid = source["people"][0]["id"]
    day.do("save", rows=[row(pid)], follow="再问晚饭", due="18:30")
    day.do("publish", to=recipient, notes="交给晚班")
    first = night.state()["handoffs"][-1]
    original = next(t for t in first["items"]["tasks"] if t["title"] == "再问晚饭")
    day.do("finish", id=original["id"], text="已问过")
    day.do("task", title="新约定", owner=owner, bed=pid, date=workspace.today(), time="19:00")
    assert night.post("accept", id=first["id"]).status_code == 409
    assert all(t["owner"] == owner for t in day.state()["tasks"] if not t["done"])
    day.do("withdraw", id=first["id"])
    day.do("publish", to=recipient)
    refreshed = night.state()["handoffs"][-1]
    assert any(r["text"] == "晚餐半碗" for r in refreshed["items"]["records"])
    assert any(r["text"] == "已问过" for r in refreshed["items"]["records"])
    assert all(t["id"] != original["id"] for t in refreshed["items"]["tasks"])
    night.do("accept", id=refreshed["id"])
    transferred = night.state()
    assert transferred["handoffs"][-1]["receivedAt"]
    assert any(t["title"] == "新约定" and t["owner"] == recipient for t in transferred["tasks"])
    assert night.post("accept", id=refreshed["id"]).status_code >= 400


def test_group_scope_and_transactional_batch(client):
    day, other, family = [User(client, name) for name in ("day", "day2", "family")]
    first, second = day.state(), other.state()
    ids = {p["id"] for p in first["people"]}
    assert ids.isdisjoint(p["id"] for p in second["people"])
    for key in ("tasks", "records", "calls", "plans", "messages"):
        assert all(r["bed"] in ids for r in first[key])
    self_id, other_id = first["people"][0]["id"], second["people"][0]["id"]
    assert day.post("save", rows=[row(self_id), row(other_id)]).status_code == 403
    assert day.state()["revision"] == first["revision"]
    assert len(day.state()["records"]) == len(first["records"])
    assert day.post("publish", to=second["me"]["id"]).status_code >= 400
    assert family.post("save", rows=[row(self_id)]).status_code == 403
    assert family.post("call", kind="其他求助").status_code == 403
    assert day.post("bed", code="15", room="201").status_code == 403
    assert client.get("/api/state").status_code == 401
