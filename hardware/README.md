# 暖伴 · 房间感知节点（ESPHome + LD2410）

> 这是「把非视觉感知从 PPT 变成真机」的最小可用配置。硬件未到位前，
> 可用 `server/sim_sensor.py` 以同样的数据形状驱动后端，先跑通链路。

## 1. BOM（单房间，约 60–90 元）

| 物料 | 型号 | 参考价 | 说明 |
| :--- | :--- | ---: | :--- |
| 主控 | ESP32-C3 或 ESP32-S3（DevKitM-1） | 15–35 元 | WIFI + BLE，够跑 ESPHome |
| 存在感知雷达 | **HLK-LD2410C**（24GHz 毫米波） | 25–40 元 | 能测**静止存在**，PIR 做不到；C 版带 BLE 可手机调参 |
| 门磁 | 干簧管 / 霍尔门磁 | 5 元 | 接 GPIO，判断进出卫生间 |
| 呼叫按键 | 4 键薄膜面板 | 8 元 | 无语言老人图形化意图键（协助如厕/饮水/翻身/不适） |
| 电源 | 5V/2A 适配器 + 杜邦线 | 15 元 | LD2410 必须 5V 供电，**不要用 3.3V** |

> 多人定位可换 **HLK-LD2450**（能给出 3 个目标的 X/Y 坐标，约 60 元）；
> 分区检测可换 **LD6004**。三者都有 ESPHome 官方组件。

## 2. 接线

```
LD2410 VCC → 5V        LD2410 TX → ESP32 GPIO16 (RX)
LD2410 GND → GND       LD2410 RX → ESP32 GPIO17 (TX)   ← TX/RX 必须交叉
门磁  一端 → GPIO4     另一端 → GND（内部上拉）
按键  一端 → GPIO5     另一端 → GND（内部上拉）
```

## 3. 配置文件

见 `ld2410-room-node.yaml`。关键点：

- `baud_rate: 256000`（LD2410 出厂波特率，别改）。
- `mqtt.topic_prefix: care/1F/room101` —— **楼层隔离在 topic 里天然成立**：
  1F 终端只订阅 `care/1F/#`，2F 订阅 `care/2F/#`，跨层信号物理上进不来。
  这比自研"专用网关 + MAC 硬绑定"便宜一个数量级，且更容易审计。
- `has_still_target` 必须开启：它才是"人坐着不动也能感知"的能力，
  也是"卫生间停滞 20 分钟"这类预警的数据来源。

## 4. 烧录与验证

```bash
pip install esphome          # 或 pipx install esphome
esphome wizard ld2410-room-node.yaml   # 首次生成，填 WiFi 与 MQTT
esphome run ld2410-room-node.yaml      # 首次编译 3–5 分钟，走 USB 烧录
esphome logs ld2410-room-node.yaml     # 看实时日志
```

验收标准（真机）：

1. 人进入房间 → `has_target` 变 `ON`；
2. **坐下不动 5 分钟** → `has_still_target` 仍为 `ON`（这条证明不是 PIR）；
3. 人离开 → `has_target` 变 `OFF`；
4. 订阅端只收到本层 topic，另一层订阅端无消息（防串层）。

## 5. 当前状态

| 项目 | 状态 |
| :--- | :--- |
| 配置与接线方案 | ✅ 已完成（本目录） |
| 数据形状与路由规则（含跨层拦截） | ✅ 已在后端 `POST /api/sensors/event` 实测 |
| 无硬件时的链路联调 | ✅ 用 `server/sim_sensor.py` 实测 |
| **真机烧录与静止感知实测** | ⛔ **未验证——缺 ESP32 与 LD2410 实物** |

> 不要在没有第 4 步实测数据前，对外宣称"非视觉感知已验证"。
> 报告里必须写清：软件侧链路已验证，硬件侧待实机。
