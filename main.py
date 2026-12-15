from datetime import datetime
import random
import threading

from arduino.app_utils import App, Bridge
from arduino.app_bricks.web_ui import WebUI

ui = WebUI()


def set_board_animation(mode):
    """Ask the UNO Q STM32 sketch to change its LED-matrix animation."""
    try:
        Bridge.call("set_board_animation", int(mode))
    except Exception as exc:
        # Keep the browser draw app usable even if the matrix bridge is unavailable.
        print(f"LED matrix update failed: {exc}")

# All draw state is kept on the UNO Q Linux side.
lock = threading.Lock()
participants = [
    "王小明", "陳小華", "林同學", "張同學", "李同學",
    "黃同學", "周同學", "吳同學", "劉同學", "蔡同學"
]
winners = []
history = []
round_number = 0


def make_state():
    """Return a JSON-serializable snapshot for the browser."""
    remaining = [name for name in participants if name not in winners]
    return {
        "participants": participants[:],
        "winners": winners[:],
        "history": history[:],
        "total": len(participants),
        "drawn": len(winners),
        "remaining": len(remaining),
        "round": round_number,
        "last_winners": history[0]["winners"][:] if history else []
    }


def send_state(room=None):
    ui.send_message("state", make_state(), room=room)


def on_connect(sid):
    # Send the current state to a newly connected browser only.
    send_state(room=sid)


def on_set_people(sid, data):
    global participants, winners, history, round_number

    raw_names = data.get("names", [])
    if not isinstance(raw_names, list):
        ui.send_message("draw_error", {"message": "名單格式不正確。"}, room=sid)
        return

    cleaned = []
    seen = set()
    for item in raw_names:
        name = str(item).strip()
        if name and name not in seen:
            cleaned.append(name)
            seen.add(name)

    if len(cleaned) < 2:
        ui.send_message("draw_error", {"message": "請至少輸入 2 位不同的參與者。"}, room=sid)
        return

    with lock:
        participants = cleaned
        winners = []
        history = []
        round_number = 0

    send_state()
    ui.send_message(
        "notice",
        {"message": f"已載入 {len(cleaned)} 位參與者，抽籤紀錄已重設。"},
        room=sid
    )


def on_draw(sid, data):
    global round_number

    try:
        count = int(data.get("count", 1))
    except (TypeError, ValueError):
        count = 1

    if count < 1 or count > 50:
        ui.send_message("draw_error", {"message": "每次抽取人數請設定為 1～50 人。"}, room=sid)
        return

    with lock:
        remaining = [name for name in participants if name not in winners]

        if not participants:
            error = "目前沒有參與者，請先輸入名單。"
            selected = None
        elif count > len(remaining):
            error = f"剩餘只有 {len(remaining)} 人，無法再抽出 {count} 人。"
            selected = None
        else:
            error = None
            selected = random.sample(remaining, count)
            winners.extend(selected)
            round_number += 1
            record = {
                "round": round_number,
                "time": datetime.now().strftime("%H:%M:%S"),
                "winners": selected[:]
            }
            history.insert(0, record)

    if error:
        ui.send_message("draw_error", {"message": error}, room=sid)
        return

    # Start the physical UNO Q LED-matrix rolling animation.
    set_board_animation(1)

    # Send the result to the requesting browser; its UI plays the rolling animation.
    ui.send_message("draw_result", {"winners": selected, "round": round_number}, room=sid)
    send_state()


def on_draw_revealed(sid, data):
    # The browser calls this only after the winner reveal has finished.
    set_board_animation(2)


def on_reset(sid, data):
    global winners, history, round_number
    with lock:
        winners = []
        history = []
        round_number = 0
    set_board_animation(0)
    send_state()
    ui.send_message("notice", {"message": "抽籤紀錄已清空，可以重新開始！"}, room=sid)


ui.on_connect(on_connect)
ui.on_message("set_people", on_set_people)
ui.on_message("draw", on_draw)
ui.on_message("draw_revealed", on_draw_revealed)
ui.on_message("reset", on_reset)

print("UNO Q Lucky Draw is ready. Open the board WebUI in your browser.")
App.run()
