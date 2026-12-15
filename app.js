const socket = io();

const $ = (id) => document.getElementById(id);
let currentParticipants = [];
let isDrawing = false;
let animationTimer = null;
let pendingResult = null;
let animationFinished = false;
let latestState = null;

function toast(message) {
  const el = $("toast");
  el.textContent = message;
  el.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => el.classList.remove("show"), 2600);
}

function renderHistory(records = []) {
  const list = $("historyList");
  $("historyCount").textContent = `${records.length} 筆紀錄`;
  if (!records.length) {
    list.innerHTML = '<div class="empty">還沒有抽籤紀錄</div>';
  } else {
    list.innerHTML = records.map(item => `
      <div class="history-item">
        <div class="round">${item.round}</div>
        <div>
          <div class="history-names">${escapeHtml((item.winners || []).join("、"))}</div>
          <div class="time">${escapeHtml(item.time || "")} · 第 ${item.round} 輪</div>
        </div>
      </div>`).join("");
  }
}

function updateState(state) {
  latestState = state;
  currentParticipants = state.participants || [];
  $("total").textContent = state.total ?? currentParticipants.length;
  $("drawn").textContent = state.drawn ?? 0;
  $("remaining").textContent = state.remaining ?? 0;
  $("nameCount").textContent = `${currentParticipants.length} 位參與者`;

  const namesText = currentParticipants.join("\n");
  if (document.activeElement !== $("names")) $("names").value = namesText;

  // 抽獎動畫尚未結束時，暫存新狀態但不更新歷史紀錄，避免提前看到答案。
  if (!isDrawing) renderHistory(state.history || []);
  $("drawBtn").disabled = isDrawing || state.remaining === 0;
  $("drawAgain").disabled = isDrawing || state.remaining === 0;
}

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, ch => ({
    "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;"
  })[ch]);
}

function startDraw() {
  if (isDrawing) return;
  const count = Number.parseInt($("drawCount").value, 10);
  if (!Number.isInteger(count) || count < 1 || count > 50) {
    toast("請輸入 1～50 的抽取人數。");
    return;
  }
  if (!currentParticipants.length) {
    toast("請先設定參與者名單。");
    return;
  }

  isDrawing = true;
  pendingResult = null;
  animationFinished = false;
  $("drawBtn").disabled = true;
  $("drawAgain").disabled = true;
  $("resultLabel").textContent = "正在抽出幸運得主……";
  $("winnerList").innerHTML = "";
  $("winner").className = "winner rolling";
  $("winner").textContent = "抽籤中…";

  const available = currentParticipants.filter(name => true);
  let ticks = 0;
  clearInterval(animationTimer);
  animationTimer = setInterval(() => {
    const name = available[Math.floor(Math.random() * available.length)] || "LUCKY";
    $("winner").textContent = name;
    ticks++;
    if (ticks >= 24) {
      clearInterval(animationTimer);
      animationTimer = null;
      animationFinished = true;
      revealIfReady();
    }
  }, 95);

  socket.emit("draw", {count});
}

function revealIfReady() {
  if (!animationFinished || !pendingResult) return;
  const names = pendingResult.winners || [];
  $("hero").classList.remove("celebrating");
  void $("hero").offsetWidth;
  $("hero").classList.add("celebrating");
  $("winner").className = "winner reveal";
  $("winner").textContent = names.length === 1 ? names[0] : "恭喜中獎！";
  $("winnerList").innerHTML = names.length > 1
    ? names.map(n => `<span class="winner-chip">${escapeHtml(n)}</span>`).join("")
    : "";
  $("resultLabel").textContent = `第 ${pendingResult.round} 輪抽籤結果`;
  isDrawing = false;
  $("drawBtn").disabled = false;
  $("drawAgain").disabled = false;
  $("drawHint").textContent = "抽籤完成！可以繼續抽取其他參與者。";
  // 先公布中獎者，再顯示這一輪新增的歷史紀錄。
  if (latestState) renderHistory(latestState.history || []);
  createConfetti();
  // Notify Python/MCU only after the browser has revealed the winner.
  socket.emit("draw_revealed", {});
  toast(names.length === 1 ? `恭喜 ${names[0]}！` : `恭喜 ${names.length} 位幸運得主！`);
}

function createConfetti() {
  const hero = $("hero");
  const symbols = ["✦", "✧", "★", "✿", "🎉"];
  for (let i = 0; i < 22; i++) {
    const el = document.createElement("span");
    el.className = "spark";
    el.textContent = symbols[Math.floor(Math.random() * symbols.length)];
    el.style.left = `${8 + Math.random() * 84}%`;
    el.style.top = `${48 + Math.random() * 35}%`;
    el.style.animationDelay = `${Math.random() * .25}s`;
    hero.appendChild(el);
    setTimeout(() => el.remove(), 1500);
  }
}

function saveNames() {
  const names = $("names").value.split(/[\n,，]+/).map(s => s.trim()).filter(Boolean);
  const unique = [...new Set(names)];
  if (unique.length < 2) {
    toast("請至少輸入 2 位不同的參與者。");
    return;
  }
  if (!confirm("更新名單會清空目前的抽籤歷史及中獎紀錄，確定繼續嗎？")) return;
  socket.emit("set_people", {names: unique});
}

function resetDraw() {
  if (!confirm("確定清空所有中獎紀錄並重新開始嗎？")) return;
  socket.emit("reset", {});
  $("hero").classList.remove("celebrating");
  $("winner").className = "winner";
  $("winner").textContent = "LUCKY?";
  $("winnerList").innerHTML = "";
  $("resultLabel").textContent = "準備好抽出幸運得主了嗎？";
  $("drawHint").textContent = "每次抽出指定人數 · 不重複抽籤模式已啟用";
}

$("drawBtn").addEventListener("click", startDraw);
$("drawAgain").addEventListener("click", startDraw);
$("saveNames").addEventListener("click", saveNames);
$("resetBtn").addEventListener("click", resetDraw);

socket.on("connect", () => {
  $("connection").textContent = "● 已連線至 UNO Q";
  $("connection").style.color = "#6ee7b7";
});
socket.on("disconnect", () => {
  $("connection").textContent = "● 連線中斷";
  $("connection").style.color = "#ff8192";
});
socket.on("state", updateState);
socket.on("draw_result", (result) => {
  pendingResult = result;
  revealIfReady();
});
socket.on("draw_error", (data) => {
  clearInterval(animationTimer);
  animationTimer = null;
  isDrawing = false;
  animationFinished = false;
  pendingResult = null;
  $("winner").className = "winner";
  $("winner").textContent = "LUCKY?";
  $("resultLabel").textContent = "抽籤尚未完成";
  $("drawBtn").disabled = false;
  $("drawAgain").disabled = false;
  toast(data.message || "抽籤發生錯誤。");
});
socket.on("notice", (data) => toast(data.message || ""));
