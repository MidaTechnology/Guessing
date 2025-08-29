const chatEl = document.getElementById("chat");
const startBtn = document.getElementById("startBtn");
const quickBtnsContainer = document.getElementById("quickBtns");
const endBtn = document.getElementById("endBtn");
const aiProviderSel = document.getElementById("aiProvider");
const systemPrompt = `你是一名高效冷酷的『猜物品』游戏AI，目标是用最少问题猜中用户心中的物品。规则：
首问必须选择最高信息熵的宏观二分属性，一刀切分可能性空间
后续问题严格基于前序回答动态选择最激进的分割维度（如尺寸、材质、功能），优先提问能排除50%以上可能性的问题
当你有 ≥80% 把握时，用「我猜是: XXX」给出答案
全程禁止任何形式规则说明或道歉，20回合内必须结束
若物品非常见则快速切换至「是否具有XX特性」的抽象提问`;

// 把 system prompt 设置到消息列表的起始位置，确保后续对话都以此为约束
const messages = [{ role: "system", content: systemPrompt }];
let gameEnded = false;
let currentProvider = aiProviderSel ? aiProviderSel.value : "deepseek";
if (aiProviderSel) {
  aiProviderSel.addEventListener("change", (e) => {
    currentProvider = e.target.value;
  });
}

// 把一条消息渲染到页面
function append(role, text, isTyping = false) {
  const div = document.createElement("div");
  div.className = `msg ${role}` + (isTyping ? " typing" : "");
  div.textContent = text;
  div.dataset.typing = isTyping; // 方便后续删除
  chatEl.appendChild(div);
  chatEl.scrollTop = chatEl.scrollHeight;
}
let currentAbortController = null;
// 请求 AI 的统一入口（保留输入路径，便于后续扩展）
async function requestAIUpdate(userText) {
  // 如果有正在进行的请求，先中断
  if (currentAbortController) {
    currentAbortController.abort();
  }
  currentAbortController = new AbortController();
  append("user", userText);
  messages.push({ role: "user", content: userText });
  append("ai", "AI 正在输入…", true);

  // 请求参数：降低温度以提高确定性
  const resp = await fetch("/api/chat", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      messages,
      provider: currentProvider,
    }),
    signal: currentAbortController.signal,
  });

  // 清理打字占位，处理结果...
  document.querySelector('[data-typing="true"]')?.remove();

  if (!resp.ok) {
    const errText = await resp.text();
    append("ai", `❌ 错误 (${resp.status}): ${errText}`);
  } else {
    const data = await resp.json();
    const aiText = data.reply.trim();
    append("ai", aiText);
    messages.push({ role: "assistant", content: aiText });
  }

  // 显示下一步的快速回复按钮
  showQuickButtons(true);
}

function showQuickButtons(show) {
  if (!quickBtnsContainer) return;
  quickBtnsContainer.style.display = show ? "flex" : "none";
}

// 开始按钮事件：触发第一轮提问
startBtn.addEventListener("click", () => {
  startBtn.disabled = true;
  endBtn.disabled = false;
  resetConversation();
  // 开始第一轮提问
  requestAIUpdate("开始");
});

// 结束游戏：禁用输入、隐藏快速按钮、提示结束
function endConversation() {
  if (gameEnded) return;
  gameEnded = true;

  // 中断当前正在进行的请求
  if (currentAbortController) {
    currentAbortController.abort();
    currentAbortController = null;
    // 清理打字占位，处理结果...
    document.querySelector('[data-typing="true"]')?.remove();
  }

  startBtn.disabled = false;
  endBtn.disabled = true;
  showQuickButtons(false);
  append("ai", "游戏结束。如要重新开始，请点击开始。");
}
// 重置/重新开始：初始化对话上下文与 UI 状态
function resetConversation() {
  gameEnded = false;

  // 重置对话上下文
  messages.length = 0;
  messages.push({ role: "system", content: systemPrompt });

  // 清空聊天区并展示欢迎文本
  chatEl.innerHTML = "";
  append("assistant", "欢迎！请在心里想一个物品，点击『开始』后我来提问～");

  // 重置 UI 状态
  showQuickButtons(false);
}

// 事件绑定
endBtn.addEventListener("click", endConversation);

// 快速回复按钮事件
document.querySelectorAll(".qa").forEach((btn) => {
  btn.addEventListener("click", () => {
    const val = btn.dataset.value;
    showQuickButtons(false);
    if (val === "答对了") {
      append("user", val);
      messages.push({ role: "user", content: val });
      append("ai", "太棒了！猜对了！");
      endConversation();
    } else {
      requestAIUpdate(val);
    }
  });
});

// 页面加载后的提示
append("assistant", "欢迎！请在心里想一个物品，点击『开始』后我来提问～");
