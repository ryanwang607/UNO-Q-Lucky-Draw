# UNO Q Lucky Draw

使用 **Arduino UNO Q** 製作的網頁抽獎系統。使用者透過瀏覽器設定參與者名單與抽取人數，抽獎結果由 UNO Q 的 Python 後端產生，並同步控制板載 LED 點陣顯示抽獎動畫。

## 功能特色

- 自訂參與者名單（每行一位，會去除空白與重複姓名）
- 可設定每次抽取人數（1–50 人）
- 不重複抽獎：已中獎者不會再次進入候選名單
- 網頁姓名滾動與中獎揭曉特效
- 歷史紀錄於動畫揭曉後才顯示
- UNO Q 板載 LED 點陣動畫：待機、抽獎中、得獎慶祝
- 可重設中獎紀錄

## 專案架構

```text
.
├── app.yaml
├── python/
│   └── main.py
├── assets/
│   ├── index.html
│   └── app.js
├── sketch/
│   ├── sketch.ino
│   └── sketch.yaml
└── README.md
```

## 系統架構

1. **Browser / WebUI**：顯示抽獎介面、姓名滾動動畫、得獎畫面與歷史紀錄。
2. **Python（UNO Q Linux）**：接收前端事件、管理參與者與中獎狀態，使用 `random.sample()` 抽出不重複得獎者。
3. **Arduino Sketch（UNO Q STM32）**：透過 Arduino RouterBridge 接收 Python 的動畫模式指令，控制板載 LED 點陣。

## 執行方式

1. 使用 USB-C 資料線連接 UNO Q，開啟 Arduino App Lab。
2. 匯入本專案 ZIP，或在 App Lab 建立 App 後放入對應檔案。
3. 確認 App 使用 `arduino:web_ui` Brick。
4. 確認專案包含 `python/main.py`、`assets/` 與 `sketch/` 目錄。
5. 按下 **Run**，等待 Python 與 Sketch 啟動。
6. 依照 App Lab Console 顯示的網址，在同一網路的瀏覽器開啟 WebUI。

## 使用方式

1. 在參與者名單欄輸入姓名，每行一位。
2. 按「更新名單」載入參與者。
3. 設定每次抽取人數。
4. 按「開始抽籤」或「抽出指定人數」。
5. 網頁先播放姓名滾動，揭曉後才更新歷史紀錄；UNO Q LED 點陣同步呈現抽獎與慶祝動畫。
6. 按「重設抽籤紀錄」可重新開始。

## 技術使用

- Python：抽獎邏輯、名單與歷史狀態管理
- HTML / CSS / JavaScript：抽獎網頁與動畫
- Socket.IO：瀏覽器與 Python WebUI 雙向訊息
- Arduino Sketch / Arduino RouterBridge：Python 與 STM32 之間的控制訊息
- Arduino LED Matrix API：板載 LED 點陣顯示

## 注意事項

- 本專案為 Arduino UNO Q / Arduino App Lab 專案，不是一般桌面 Python 程式。
- Socket.IO 用戶端版本需與 App Lab WebUI Brick 相容；目前網頁載入 Socket.IO Client 4.8.1。
- LED 點陣動畫以圖案呈現，無法在 8×13 點陣上完整顯示中文姓名。
- 歷史紀錄目前保存在程式執行期間的記憶體；停止或重新啟動 App 後會重設。
- 尚需在實際 UNO Q 硬體上完成完整測試；不同 App Lab / core 版本可能需要調整。

## License

可依課程或專題需求自行指定授權方式。
