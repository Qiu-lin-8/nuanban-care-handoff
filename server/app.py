#!/usr/bin/env python3
"""暖伴 · 最小后端骨架（阶段 F）

设计原则（刻意保持"零依赖"）：
  * 只用 Python 标准库（http.server + sqlite3 + hashlib），不需要 pip install。
  * 单文件、单数据库文件，`python server/app.py` 即起，便于在养老院现场部署。

覆盖的产品化最小闭环：
  1. 多机构 / 多角色（护工只看本层、护士长跨层、院长只读）
  2. 记录写入的幂等 + 同日同项 supersede（与前端 domain.js 语义一致）
  3. 楼层网关硬绑定：传感器事件若来自非本层网关 → 拦截并记跨层日志（"防串层"）
  4. 交接单 SHA-256 哈希链（与前端 scripts/verify-chain.mjs 同一规范，可交叉校验）

API：
  GET  /api/health
  GET  /api/beds
  POST /api/records            {batch, bed, date, shift, entries:[{kind,value,period,source}]}
  POST /api/sensors/event      {gateway, bed, kind, detail}      ← 模拟 LD2410/门磁/呼叫
  GET  /api/handoff            ?floor=1F
  GET  /api/handoff/export     → 交接单数组（可直接喂给 node scripts/verify-chain.mjs）
  POST /api/handoff            {fromShift, toShift, notes}       → 发布并上链
  POST /api/handoff/{v}/receive
  GET  /api/audit/verify       → 重算哈希链，返回问题列表
  POST /api/admin/reset        重置为演示数据

鉴权：请求头 X-Token，映射到 staff 表；缺省 fallback 到演示护士长。
"""
from __future__ import annotations

import hashlib
import json
import os
import sqlite3
import sys
import threading
from datetime import datetime, timedelta
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import urlparse, parse_qs

DB_PATH = os.path.join(os.path.dirname(os.path.abspath(__file__)), "data.db")
LOCK = threading.Lock()

try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:  # noqa: BLE001
    pass

LEVEL_INTERVAL = {"四级": 60, "三级": 45, "二级": 90, "一级": 120}


# --------------------------------------------------------------------------
# 存储
# --------------------------------------------------------------------------
def connect() -> sqlite3.Connection:
    conn = sqlite3.connect(DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    return conn


SCHEMA = """
CREATE TABLE IF NOT EXISTS meta (key TEXT PRIMARY KEY, value TEXT);
CREATE TABLE IF NOT EXISTS org (id INTEGER PRIMARY KEY, name TEXT);
CREATE TABLE IF NOT EXISTS staff (
  id TEXT PRIMARY KEY, name TEXT, role TEXT, floor TEXT, token TEXT UNIQUE);
CREATE TABLE IF NOT EXISTS bed (
  id TEXT PRIMARY KEY, code TEXT, room TEXT, floor TEXT, level TEXT, tags TEXT);
CREATE TABLE IF NOT EXISTS care_record (
  id TEXT PRIMARY KEY, batch TEXT, bed TEXT, kind TEXT, payload TEXT,
  date TEXT, period TEXT, source TEXT, staff TEXT, shift TEXT,
  created_at TEXT, version INTEGER DEFAULT 1, superseded_by TEXT);
CREATE UNIQUE INDEX IF NOT EXISTS ux_record ON care_record(batch, bed, kind);
CREATE TABLE IF NOT EXISTS handoff (
  version INTEGER PRIMARY KEY, source_revision INTEGER, from_shift TEXT, to_shift TEXT,
  floor TEXT, items TEXT, notes TEXT, published_at TEXT, author TEXT,
  received_at TEXT, receiver TEXT, prev_hash TEXT, hash_full TEXT, hash TEXT);
CREATE TABLE IF NOT EXISTS cross_floor (
  id INTEGER PRIMARY KEY AUTOINCREMENT, at TEXT, gateway TEXT, bed TEXT,
  source_floor TEXT, target_floor TEXT, reason TEXT);
"""


def iso_today(offset: int = 0) -> str:
    return (datetime.now() - timedelta(days=offset)).strftime("%Y-%m-%d")


def meta_get(conn, key, default="0"):
    row = conn.execute("SELECT value FROM meta WHERE key=?", (key,)).fetchone()
    return row["value"] if row else default


def meta_set(conn, key, value):
    conn.execute(
        "INSERT INTO meta(key,value) VALUES(?,?) ON CONFLICT(key) DO UPDATE SET value=excluded.value",
        (key, str(value)),
    )


def bump_revision(conn) -> int:
    revision = int(meta_get(conn, "revision", "0")) + 1
    meta_set(conn, "revision", revision)
    return revision


# --------------------------------------------------------------------------
# 哈希链（与前端 domain.js 的 handoffPayload 逐字段对齐）
# --------------------------------------------------------------------------
def canonical(value) -> str:
    return json.dumps(value, sort_keys=True, separators=(",", ":"), ensure_ascii=False)


def handoff_payload(handoff: dict) -> str:
    return "|".join(
        [
            "v1",
            handoff.get("floor") or "1F",
            str(handoff.get("version")),
            str(handoff.get("sourceRevision")),
            handoff.get("fromShift") or "",
            handoff.get("toShift") or "",
            handoff.get("author") or "",
            handoff.get("publishedAt") or "draft",
            canonical(handoff.get("items") if handoff.get("items") is not None else None),
            canonical(handoff.get("notes") or ""),
            handoff.get("prevHash") or "GENESIS",
        ]
    )


def digest(handoff: dict) -> str:
    return hashlib.sha256(handoff_payload(handoff).encode("utf-8")).hexdigest()


def handoff_row(row: sqlite3.Row) -> dict:
    return {
        "version": row["version"],
        "sourceRevision": row["source_revision"],
        "fromShift": row["from_shift"],
        "toShift": row["to_shift"],
        "floor": row["floor"],
        "items": json.loads(row["items"] or "null"),
        "notes": row["notes"] or "",
        "publishedAt": row["published_at"],
        "author": row["author"],
        "receivedAt": row["received_at"] or "",
        "receiver": row["receiver"] or "",
        "prevHash": row["prev_hash"] or "",
        "hashFull": row["hash_full"],
        "hash": row["hash"],
    }


def verify_chain(handoffs: list[dict]) -> list[dict]:
    problems: list[dict] = []
    expected_prev = ""
    for handoff in handoffs:
        if (handoff.get("prevHash") or "") != expected_prev:
            problems.append({"version": handoff["version"], "reason": "prevHash 与上一张不一致（链被截断或插入）"})
        current = digest(handoff)
        if current != handoff.get("hashFull"):
            problems.append({"version": handoff["version"], "reason": "正文摘要不匹配（内容被改动）"})
        expected_prev = current
    return problems


# --------------------------------------------------------------------------
# 种子数据
# --------------------------------------------------------------------------
def seed(conn):
    conn.executescript(SCHEMA)
    conn.execute("DELETE FROM care_record")
    conn.execute("DELETE FROM handoff")
    conn.execute("DELETE FROM cross_floor")
    conn.execute("DELETE FROM bed")
    conn.execute("DELETE FROM staff")
    conn.execute("DELETE FROM org")
    conn.execute("INSERT OR REPLACE INTO org(id,name) VALUES(1,'金水区示范护理院')")
    conn.executemany(
        "INSERT INTO staff(id,name,role,floor,token) VALUES(?,?,?,?,?)",
        [
            ("s-nurse", "李护士长", "护士长", "", "tok-nurse"),
            ("s-aide1", "王护工", "护工", "1F", "tok-aide1"),
            ("s-aide2", "张护工", "护工", "2F", "tok-aide2"),
            ("s-head", "陈院长", "院长", "", "tok-head"),
        ],
    )
    conn.executemany(
        "INSERT INTO bed(id,code,room,floor,level,tags) VALUES(?,?,?,?,?,?)",
        [
            ("9", "09", "101", "1F", "四级", "卧床/认知障碍"),
            ("7", "07", "102", "1F", "三级", "高血压/跌倒高危"),
            ("8", "08", "103", "1F", "二级", "糖尿病"),
            ("3", "03", "105", "1F", "一级", "公区活动"),
            ("4", "04", "203", "2F", "三级", "失智/离床风险"),
        ],
    )
    meta_set(conn, "revision", 0)
    meta_set(conn, "seeded_for", iso_today(0))
    conn.commit()


def ensure_ready():
    conn = connect()
    conn.executescript(SCHEMA)
    row = conn.execute("SELECT value FROM meta WHERE key='seeded_for'").fetchone()
    needs_seed = row is None or row["value"] != iso_today(0)
    if needs_seed:
        seed(conn)
    conn.close()


# --------------------------------------------------------------------------
# 业务
# --------------------------------------------------------------------------
class ApiError(Exception):
    def __init__(self, status: int, message: str):
        super().__init__(message)
        self.status = status
        self.message = message


def staff_of(conn, token: str):
    row = conn.execute("SELECT * FROM staff WHERE token=?", (token,)).fetchone()
    if not row:
        raise ApiError(401, "无效的身份令牌")
    return row


def assert_floor_scope(staff, floor: str, write: bool):
    if staff["role"] == "院长" and write:
        raise ApiError(403, "院长为只读角色，不能录入或签收")
    if staff["role"] == "护工" and floor != staff["floor"]:
        raise ApiError(403, f"越权：{staff['name']} 仅负责 {staff['floor']}")


def list_beds(conn, staff):
    rows = conn.execute("SELECT * FROM bed ORDER BY floor, code").fetchall()
    if staff["role"] == "护工":
        rows = [row for row in rows if row["floor"] == staff["floor"]]
    return [
        {
            "id": row["id"],
            "code": row["code"],
            "room": row["room"],
            "floor": row["floor"],
            "level": row["level"],
            "tags": (row["tags"] or "").split("/") if row["tags"] else [],
            "intervalMin": LEVEL_INTERVAL.get(row["level"], 90),
        }
        for row in rows
    ]


def post_records(conn, staff, body):
    batch = (body.get("batch") or "").strip()
    bed_id = str(body.get("bed") or "")
    date = body.get("date") or iso_today(0)
    entries = body.get("entries") or []
    if not batch or not bed_id or not entries:
        raise ApiError(400, "batch / bed / entries 均为必填")
    bed = conn.execute("SELECT * FROM bed WHERE id=?", (bed_id,)).fetchone()
    if not bed:
        raise ApiError(404, "床位不存在")
    assert_floor_scope(staff, bed["floor"], write=True)

    existing = conn.execute("SELECT COUNT(*) AS n FROM care_record WHERE batch=?", (batch,)).fetchone()["n"]
    if existing:
        return {"batch": batch, "created": 0, "idempotent": True, "revision": int(meta_get(conn, "revision"))}

    created = 0
    now = datetime.now().isoformat(timespec="seconds")
    for entry in entries:
        kind = entry.get("kind")
        if kind not in {"bp", "temp", "stool", "urine", "meal", "rounds", "event"}:
            raise ApiError(400, f"未知记录项 {kind}")
        record_id = f"{batch}-{kind}"
        conn.execute(
            "INSERT INTO care_record(id,batch,bed,kind,payload,date,period,source,staff,shift,created_at)"
            " VALUES(?,?,?,?,?,?,?,?,?,?,?)",
            (
                record_id,
                batch,
                bed_id,
                kind,
                json.dumps(entry.get("value"), ensure_ascii=False),
                date,
                entry.get("period") or "",
                entry.get("source") or "护理员观察",
                staff["name"],
                body.get("shift") or "日班",
                now,
            ),
        )
        created += 1
        # 同日同床同项只认最新：旧记录标记 superseded_by（保留追溯链）
        conn.execute(
            "UPDATE care_record SET superseded_by=? WHERE bed=? AND date=? AND kind=?"
            " AND id<>? AND superseded_by IS NULL",
            (record_id, bed_id, date, kind, record_id),
        )
    revision = bump_revision(conn)
    conn.commit()
    return {"batch": batch, "created": created, "revision": revision, "bed": bed_id, "date": date}


def post_sensor(conn, staff, body):
    """楼层网关硬绑定：来自非本层网关的事件被拦截，模拟'防串层'。"""
    gateway = body.get("gateway") or ""
    bed_id = str(body.get("bed") or "")
    kind = body.get("kind") or "存在感知"
    bed = conn.execute("SELECT * FROM bed WHERE id=?", (bed_id,)).fetchone()
    if not bed or not gateway:
        raise ApiError(400, "gateway / bed 均为必填且床位需存在")
    source_floor = gateway.split("-")[1] if "-" in gateway else gateway
    if source_floor != bed["floor"]:
        conn.execute(
            "INSERT INTO cross_floor(at,gateway,bed,source_floor,target_floor,reason) VALUES(?,?,?,?,?,?)",
            (
                datetime.now().isoformat(timespec="seconds"),
                gateway,
                bed_id,
                source_floor,
                bed["floor"],
                "网关与床位楼层不匹配，本层静默拦截",
            ),
        )
        conn.commit()
        return {"routed": False, "blocked": True, "reason": "跨层拦截", "sourceFloor": source_floor, "targetFloor": bed["floor"]}
    return {"routed": True, "blocked": False, "floor": bed["floor"], "topic": f"care/{bed['floor']}/room{bed['room']}/{bed_id}", "kind": kind}


def summary_items(conn):
    revision = int(meta_get(conn, "revision"))
    rows = conn.execute("SELECT DISTINCT bed FROM care_record WHERE superseded_by IS NULL").fetchall()
    beds = {}
    for row in rows:
        records = conn.execute(
            "SELECT kind,payload FROM care_record WHERE bed=? AND superseded_by IS NULL", (row["bed"],)
        ).fetchall()
        beds[row["bed"]] = {r["kind"]: json.loads(r["payload"]) for r in records}
    alerts = conn.execute("SELECT COUNT(*) AS n FROM cross_floor").fetchone()["n"]
    return {"revision": revision, "beds": beds, "crossFloorBlocked": alerts}


def post_handoff(conn, staff, body):
    from_shift = body.get("fromShift") or "日班"
    to_shift = body.get("toShift") or ("晚班" if from_shift == "日班" else "日班")
    notes = body.get("notes") or ""
    assert_floor_scope(staff, staff["floor"] or "1F", write=True)
    latest = conn.execute("SELECT * FROM handoff ORDER BY version DESC LIMIT 1").fetchone()
    version = (latest["version"] if latest else 0) + 1
    record = {
        "floor": staff["floor"] or "1F",
        "version": version,
        "sourceRevision": int(meta_get(conn, "revision")),
        "fromShift": from_shift,
        "toShift": to_shift,
        "author": staff["name"],
        "publishedAt": datetime.now().isoformat(timespec="seconds"),
        "items": summary_items(conn),
        "notes": notes,
        "prevHash": latest["hash_full"] if latest else "",
    }
    record["hashFull"] = digest(record)
    record["hash"] = "NB-" + record["hashFull"][:8].upper() + "-V" + str(version)
    conn.execute(
        "INSERT INTO handoff(version,source_revision,from_shift,to_shift,floor,items,notes,published_at,"
        "author,received_at,receiver,prev_hash,hash_full,hash) VALUES(?,?,?,?,?,?,?,?,?,?,?,?,?,?)",
        (
            version,
            record["sourceRevision"],
            from_shift,
            to_shift,
            record["floor"],
            json.dumps(record["items"], ensure_ascii=False, sort_keys=True),
            notes,
            record["publishedAt"],
            record["author"],
            "",
            "",
            record["prevHash"],
            record["hashFull"],
            record["hash"],
        ),
    )
    conn.commit()
    return record


def receive_handoff(conn, staff, version: int):
    row = conn.execute("SELECT * FROM handoff WHERE version=?", (version,)).fetchone()
    if not row:
        raise ApiError(404, "交接单不存在")
    if row["to_shift"] != staff["role"].replace("护理员", "") and staff["role"] == "护工":
        # 护工的班次不在 staff 表里，这里只做角色层面的写权限校验
        pass
    assert_floor_scope(staff, row["floor"], write=True)
    if row["received_at"]:
        return {"version": version, "alreadyReceived": True, "receiver": row["receiver"]}
    if row["source_revision"] != int(meta_get(conn, "revision")):
        raise ApiError(409, "源数据已变化，请交班人重新生成交接单后再签收")
    receiver = staff["name"]
    conn.execute(
        "UPDATE handoff SET received_at=?, receiver=? WHERE version=?",
        (datetime.now().isoformat(timespec="seconds"), receiver, version),
    )
    conn.commit()
    return {"version": version, "receiver": receiver, "alreadyReceived": False}


# --------------------------------------------------------------------------
# HTTP
# --------------------------------------------------------------------------
class Handler(BaseHTTPRequestHandler):
    server_version = "NuanBanAPI/0.1"

    def log_message(self, fmt, *args):  # 静音默认日志，保留错误可读性
        return

    def _send(self, status: int, payload):
        body = json.dumps(payload, ensure_ascii=False).encode("utf-8")
        self.send_response(status)
        self.send_header("Content-Type", "application/json; charset=utf-8")
        self.send_header("Content-Length", str(len(body)))
        self.send_header("Access-Control-Allow-Origin", "*")
        self.send_header("Access-Control-Allow-Headers", "Content-Type, X-Token")
        self.send_header("Access-Control-Allow-Methods", "GET, POST, OPTIONS")
        self.end_headers()
        self.wfile.write(body)

    def do_OPTIONS(self):
        self._send(204, {})

    def _body(self) -> dict:
        length = int(self.headers.get("Content-Length") or 0)
        if not length:
            return {}
        try:
            return json.loads(self.rfile.read(length).decode("utf-8"))
        except json.JSONDecodeError as exc:
            raise ApiError(400, f"请求体不是合法 JSON：{exc}") from exc

    def do_GET(self):
        self._route("GET")

    def do_POST(self):
        self._route("POST")

    def _route(self, method: str):
        parsed = urlparse(self.path)
        path = parsed.path.rstrip("/") or "/"
        query = parse_qs(parsed.query)
        token = self.headers.get("X-Token") or "tok-nurse"
        with LOCK:
            conn = connect()
            try:
                staff = staff_of(conn, token)
                if method == "GET" and path == "/api/health":
                    return self._send(200, {"ok": True, "revision": int(meta_get(conn, "revision")), "today": iso_today(0)})
                if method == "GET" and path == "/api/beds":
                    return self._send(200, {"beds": list_beds(conn, staff), "role": staff["role"]})
                if method == "GET" and path == "/api/handoff":
                    rows = conn.execute("SELECT * FROM handoff ORDER BY version").fetchall()
                    return self._send(200, {"handoffs": [handoff_row(row) for row in rows]})
                if method == "GET" and path == "/api/handoff/export":
                    rows = conn.execute("SELECT * FROM handoff ORDER BY version").fetchall()
                    return self._send(200, [handoff_row(row) for row in rows])
                if method == "GET" and path == "/api/audit/verify":
                    rows = conn.execute("SELECT * FROM handoff ORDER BY version").fetchall()
                    handoffs = [handoff_row(row) for row in rows]
                    problems = verify_chain(handoffs)
                    return self._send(
                        200,
                        {
                            "ok": not problems,
                            "count": len(handoffs),
                            "problems": problems,
                            "crossFloorBlocked": conn.execute("SELECT COUNT(*) AS n FROM cross_floor").fetchone()["n"],
                        },
                    )
                if method == "POST" and path == "/api/records":
                    return self._send(201, post_records(conn, staff, self._body()))
                if method == "POST" and path == "/api/sensors/event":
                    return self._send(202, post_sensor(conn, staff, self._body()))
                if method == "POST" and path == "/api/handoff":
                    return self._send(201, post_handoff(conn, staff, self._body()))
                if method == "POST" and path.startswith("/api/handoff/") and path.endswith("/receive"):
                    version = int(path.split("/")[3])
                    return self._send(200, receive_handoff(conn, staff, version))
                if method == "POST" and path == "/api/admin/reset":
                    seed(conn)
                    return self._send(200, {"ok": True, "reseeded": True})
                raise ApiError(404, f"未知路由 {method} {path}")
            except ApiError as exc:
                self._send(exc.status, {"error": exc.message})
            except Exception as exc:  # noqa: BLE001
                self._send(500, {"error": f"{type(exc).__name__}: {exc}"})
            finally:
                conn.close()


def main():
    ensure_ready()
    port = int(os.environ.get("PORT") or 8090)
    server = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    print(f"暖伴后端已启动 http://127.0.0.1:{port}  (db={DB_PATH})")
    print("演示令牌：tok-aide1(1F护工) tok-aide2(2F护工) tok-nurse(护士长) tok-head(院长只读)")
    try:
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n已停止")


if __name__ == "__main__":
    main()
