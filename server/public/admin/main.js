const API_BASE = `${window.location.origin}/api`;
const TOKEN_KEY = "admin_token";

const loginCard = document.getElementById("loginCard");
const adminCard = document.getElementById("adminCard");
const messageEl = document.getElementById("message");

function setMessage(text, isError = false) {
  messageEl.textContent = text;
  messageEl.style.color = isError ? "#fca5a5" : "#8fa3c9";
}

function getToken() {
  return localStorage.getItem(TOKEN_KEY);
}

function setToken(token) {
  localStorage.setItem(TOKEN_KEY, token);
}

function clearToken() {
  localStorage.removeItem(TOKEN_KEY);
}

async function api(path, options = {}) {
  const token = getToken();
  const headers = {
    "Content-Type": "application/json",
    ...(options.headers || {})
  };

  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  const response = await fetch(`${API_BASE}${path}`, {
    ...options,
    headers
  });
  const payload = await response.json().catch(() => ({}));

  if (!response.ok || payload.success === false) {
    throw new Error(payload.message || `请求失败: ${response.status}`);
  }

  return payload.data;
}

function parseAnswerByType(answerType, raw) {
  if (answerType === "text") {
    return raw;
  }

  if (answerType === "single_choice") {
    const idx = Number(raw);
    if (!Number.isInteger(idx) || idx < 0) {
      throw new Error("单选题答案必须是非负整数索引");
    }
    return idx;
  }

  const values = raw
    .split(",")
    .map((item) => Number(item.trim()))
    .filter((item) => Number.isInteger(item) && item >= 0);
  if (values.length === 0) {
    throw new Error("多选题答案不能为空，示例: 0,2");
  }
  return [...new Set(values)];
}

async function renderOverview() {
  const data = await api("/admin/overview");
  const el = document.getElementById("overview");
  el.innerHTML = `
    <div class="metric"><div>健康状态</div><div class="v">${data.status}</div><div>${data.serverTime}</div></div>
    <div class="metric"><div>用户数</div><div class="v">${data.userCount}</div><div>提交 ${data.submissionCount}</div></div>
    <div class="metric"><div>题目数</div><div class="v">${data.questionCount}</div><div>运行 ${data.uptimeSec}s</div></div>
  `;
}

async function renderUsers() {
  const users = await api("/admin/users?page=1&pageSize=8");
  const el = document.getElementById("users");
  el.innerHTML = "";

  users.items.forEach((user) => {
    const row = document.createElement("div");
    row.className = "list-item";
    row.innerHTML = `
      <div>#${user.id} ${user.username}</div>
      <div style="color:#8fa3c9;font-size:12px">提交数 ${user.submissionCount}</div>
      <div class="row" style="margin-top:6px">
        <input id="pwd-${user.id}" type="password" placeholder="新密码" />
        <button id="pwd-btn-${user.id}">重置密码</button>
        <button class="danger" id="del-user-${user.id}">删除</button>
      </div>
    `;
    el.appendChild(row);

    document.getElementById(`pwd-btn-${user.id}`).onclick = async () => {
      try {
        const pwd = document.getElementById(`pwd-${user.id}`).value.trim();
        await api(`/admin/users/${user.id}/password`, {
          method: "PATCH",
          body: JSON.stringify({ password: pwd })
        });
        setMessage(`用户 ${user.username} 密码重置成功`);
      } catch (error) {
        setMessage(error.message, true);
      }
    };

    document.getElementById(`del-user-${user.id}`).onclick = async () => {
      try {
        await api(`/admin/users/${user.id}`, { method: "DELETE" });
        setMessage(`用户 ${user.username} 已删除`);
        await renderUsers();
        await renderOverview();
      } catch (error) {
        setMessage(error.message, true);
      }
    };
  });
}

async function renderQuestions() {
  const questions = await api("/admin/questions?page=1&pageSize=8");
  const el = document.getElementById("questions");
  el.innerHTML = "";

  questions.items.forEach((question) => {
    const row = document.createElement("div");
    row.className = "list-item";
    row.innerHTML = `
      <div>#${question.id} ${question.title}</div>
      <div style="color:#8fa3c9;font-size:12px">${question.difficulty} / ${question.category} / ${question.answerType}</div>
      <div class="row" style="margin-top:6px">
        <button class="danger" id="del-q-${question.id}">删除</button>
      </div>
    `;
    el.appendChild(row);

    document.getElementById(`del-q-${question.id}`).onclick = async () => {
      try {
        await api(`/admin/questions/${question.id}`, { method: "DELETE" });
        setMessage(`题目 #${question.id} 已删除`);
        await renderQuestions();
        await renderOverview();
      } catch (error) {
        setMessage(error.message, true);
      }
    };
  });
}

async function refreshAll() {
  await Promise.all([renderOverview(), renderUsers(), renderQuestions()]);
}

document.getElementById("loginBtn").onclick = async () => {
  try {
    const username = document.getElementById("username").value.trim();
    const password = document.getElementById("password").value;

    const response = await fetch(`${API_BASE}/auth/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ username, password })
    });
    const payload = await response.json();

    if (!response.ok || !payload.success || !payload.data?.token) {
      throw new Error(payload.message || "登录失败");
    }

    setToken(payload.data.token);
    loginCard.classList.add("hidden");
    adminCard.classList.remove("hidden");
    await refreshAll();
    setMessage("登录成功");
  } catch (error) {
    setMessage(error.message, true);
  }
};

document.getElementById("refreshBtn").onclick = async () => {
  try {
    await refreshAll();
    setMessage("刷新完成");
  } catch (error) {
    setMessage(error.message, true);
  }
};

document.getElementById("logoutBtn").onclick = () => {
  clearToken();
  adminCard.classList.add("hidden");
  loginCard.classList.remove("hidden");
  setMessage("已退出");
};

document.getElementById("createQuestionBtn").onclick = async () => {
  try {
    const title = document.getElementById("qTitle").value.trim();
    const content = document.getElementById("qContent").value.trim();
    const difficulty = document.getElementById("qDifficulty").value;
    const category = document.getElementById("qCategory").value;
    const answerType = document.getElementById("qType").value;
    const optionsRaw = document.getElementById("qOptions").value;
    const answerRaw = document.getElementById("qAnswer").value.trim();

    const options = optionsRaw
      .split("\n")
      .map((item) => item.trim())
      .filter((item) => item.length > 0);

    const answer = parseAnswerByType(answerType, answerRaw);

    const body = {
      title,
      content,
      difficulty,
      category,
      answerType,
      answer,
      ...(answerType === "text" ? {} : { options })
    };

    await api("/admin/questions", {
      method: "POST",
      body: JSON.stringify(body)
    });

    setMessage("题目创建成功");
    await renderQuestions();
    await renderOverview();
  } catch (error) {
    setMessage(error.message, true);
  }
};

(async function bootstrap() {
  if (!getToken()) {
    return;
  }

  try {
    loginCard.classList.add("hidden");
    adminCard.classList.remove("hidden");
    await refreshAll();
  } catch (error) {
    clearToken();
    loginCard.classList.remove("hidden");
    adminCard.classList.add("hidden");
    setMessage(error.message, true);
  }
})();
