#!/usr/bin/env python3
"""感知事件模拟器（阶段 E 的无硬件替代）

作用：在没有 ESP32/LD2410 实物时，用**与真机完全相同的 HTTP 数据形状**驱动后端，
验证这条链路：传感器事件 → 楼层网关校验（防串层）→ 路由到本层护理员。

与 ESPHome 固件的对应关系：
  LD2410 `has_still_target`  → kind="存在感知", detail="静坐 N 分钟"
  门磁 GPIO binary_sensor    → kind="门磁"
  床头按键                   → kind="床头呼叫", detail="协助如厕"

用法：
  python server/sim_sensor.py            # 正常场景（同层网关，应被路由）
  python server/sim_sensor.py --cross    # 跨层攻击场景（2F 网关报 1F 床位，应被拦截）
"""
import argparse
import json
import sys
import urllib.error
import urllib.request

BASE = "http://127.0.0.1:8090"

# Windows 控制台默认 GBK，直接 print 中文与 ✅ 会 UnicodeEncodeError
try:
    sys.stdout.reconfigure(encoding="utf-8")
except Exception:  # noqa: BLE001
    pass


def post(path, body, token="tok-aide1"):
    data = json.dumps(body).encode("utf-8")
    request = urllib.request.Request(
        BASE + path,
        data=data,
        headers={"Content-Type": "application/json", "X-Token": token},
        method="POST",
    )
    try:
        with urllib.request.urlopen(request, timeout=8) as response:
            return response.status, json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        return exc.code, json.loads(exc.read().decode("utf-8"))


TIMELINE = [
    ("GW-1F-01", "9", "门磁", "进入独立卫生间"),
    ("GW-1F-01", "9", "存在感知", "静坐 10 分钟（一级观察，不打扰）"),
    ("GW-1F-01", "9", "存在感知", "静坐 20 分钟 → 升级推送 1F 主责护理员"),
    ("GW-1F-01", "9", "床头呼叫", "协助如厕"),
]


def main():
    parser = argparse.ArgumentParser(description="暖伴感知事件模拟器")
    parser.add_argument("--cross", action="store_true", help="触发跨层拦截场景")
    parser.add_argument("--token", default="tok-aide1")
    args = parser.parse_args()

    if args.cross:
        status, body = post(
            "/api/sensors/event",
            {"gateway": "GW-2F-01", "bed": "9", "kind": "床头呼叫", "detail": "2F 网关误报 1F 床位"},
            args.token,
        )
        print(f"[跨层] HTTP {status}  {json.dumps(body, ensure_ascii=False)}")
        expected_blocked = body.get("blocked") is True
        print("结果：" + ("✅ 被正确拦截，1F 不会误响" if expected_blocked else "❌ 未被拦截，防串层失效"))
        return 0 if expected_blocked else 1

    failures = 0
    for gateway, bed, kind, detail in TIMELINE:
        status, body = post("/api/sensors/event", {"gateway": gateway, "bed": bed, "kind": kind, "detail": detail}, args.token)
        ok = status in (200, 202) and body.get("routed") is True
        failures += 0 if ok else 1
        print(f"[{kind}] HTTP {status}  topic={body.get('topic', '-')}  " + ("✅" if ok else "❌ " + json.dumps(body, ensure_ascii=False)))
    print(f"\n完成：{len(TIMELINE) - failures}/{len(TIMELINE)} 条事件被路由到本层")
    return 0 if failures == 0 else 1


if __name__ == "__main__":
    raise SystemExit(main())
