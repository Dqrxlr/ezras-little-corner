
const API_BASE = "https://ezras-little-corner.onrender.com";

const $ = id => document.getElementById(id);

let adminPassword = sessionStorage.getItem("corner_password") || "";
let telegramConnected = false;
let telegramGroups = [];

async function api(path, options = {}) {
    const headers = {
        "Content-Type": "application/json",
        "X-Admin-Password": adminPassword,
        ...(options.headers || {})
    };

    const response = await fetch(API_BASE + path, {
        ...options,
        headers
    });

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw Error(data.error || "Something went wrong.");
    }

    return data;
}

function esc(value) {
    return String(value).replace(/[&<>"']/g, char => ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;"
    })[char]);
}

function showApp() {
    $("loginPanel").hidden = true;
    $("appPanel").hidden = false;

    setupTelegramInterface();
    refresh();
    checkTelegram();
}

function setupTelegramInterface() {
    if ($("telegramPanel")) return;

    const panel = document.createElement("section");

    panel.id = "telegramPanel";
    panel.className = "paper compose";

    panel.innerHTML = `
        <div class="eyebrow">YOUR PERSONAL TELEGRAM</div>
        <h2>connect your little account ♡</h2>

        <p id="telegramStatus">
            Check your Telegram connection.
        </p>

        <div id="telegramLoginArea">
            <label>
                phone number
                <input
                    id="telegramPhone"
                    type="tel"
                    placeholder="+639XXXXXXXXX"
                    autocomplete="tel"
                >
            </label>

            <button id="telegramStart" class="primary">
                request verification code
            </button>

            <div id="telegramCodeArea" hidden>
                <label>
                    verification code
                    <input
                        id="telegramCode"
                        type="text"
                        inputmode="numeric"
                        autocomplete="one-time-code"
                        placeholder="enter your Telegram code"
                    >
                </label>

                <button id="telegramVerify" class="primary">
                    verify account
                </button>
            </div>

            <div id="telegramPasswordArea" hidden>
                <label>
                    two-step verification password
                    <input
                        id="telegramPassword"
                        type="password"
                        autocomplete="current-password"
                        placeholder="your Telegram password"
                    >
                </label>

                <button id="telegramPasswordSubmit" class="primary">
                    finish login
                </button>
            </div>
        </div>

        <div id="telegramConnectedArea" hidden>
            <p class="note">
                Your personal Telegram account is connected. ♡
            </p>

            <button id="loadGroups" class="soft-btn">
                load my groups ↻
            </button>

            <button id="telegramLogout" class="soft-btn danger">
                disconnect account
            </button>
        </div>

        <p id="telegramNote" class="note"></p>
    `;

    const compose = $("compose");
    compose.parentNode.insertBefore(panel, compose);

    const chatInput = $("chatId");

    if (chatInput) {
        const select = document.createElement("select");
        select.id = "chatId";
        select.required = true;

        select.innerHTML = `
            <option value="">connect Telegram and load groups first</option>
        `;

        chatInput.parentNode.replaceChild(select, chatInput);
    }

    $("telegramStart").onclick = startTelegramLogin;
    $("telegramVerify").onclick = verifyTelegramLogin;
    $("telegramPasswordSubmit").onclick = submitTelegramPassword;
    $("loadGroups").onclick = loadTelegramGroups;
    $("telegramLogout").onclick = disconnectTelegram;
}

function telegramMessage(message) {
    $("telegramNote").textContent = message;
}

async function checkTelegram() {
    try {
        const data = await api("/api/telegram/status");

        telegramConnected = data.connected;

        $("telegramStatus").textContent = telegramConnected
            ? "connected to your personal Telegram account ♡"
            : "your Telegram account is not connected yet.";

        $("telegramLoginArea").hidden = telegramConnected;
        $("telegramConnectedArea").hidden = !telegramConnected;

        if (telegramConnected) {
            telegramMessage("Your account is ready. Load your groups to continue.");
        }
    } catch (error) {
        telegramMessage(error.message);
    }
}

async function startTelegramLogin() {
    const phone = $("telegramPhone").value.trim();

    if (!phone) {
        telegramMessage("Please enter your phone number.");
        return;
    }

    $("telegramStart").disabled = true;
    telegramMessage("Requesting your Telegram verification code...");

    try {
        await api("/api/telegram/start", {
            method: "POST",
            body: JSON.stringify({ phone })
        });

        $("telegramCodeArea").hidden = false;

        telegramMessage(
            "Code requested. Check your Telegram app or SMS."
        );
    } catch (error) {
        telegramMessage(error.message);
    } finally {
        $("telegramStart").disabled = false;
    }
}

async function verifyTelegramLogin() {
    const code = $("telegramCode").value.trim();

    if (!code) {
        telegramMessage("Enter the verification code.");
        return;
    }

    $("telegramVerify").disabled = true;
    telegramMessage("Verifying your Telegram account...");

    try {
        const data = await api("/api/telegram/verify", {
            method: "POST",
            body: JSON.stringify({ code })
        });

        if (data.password_required) {
            $("telegramPasswordArea").hidden = false;
            telegramMessage(
                "Your account requires two-step verification."
            );
            return;
        }

        telegramConnected = true;

        telegramMessage(
            "Telegram connected successfully. ♡"
        );

        await checkTelegram();
    } catch (error) {
        telegramMessage(error.message);
    } finally {
        $("telegramVerify").disabled = false;
    }
}

async function submitTelegramPassword() {
    const password = $("telegramPassword").value;

    if (!password) {
        telegramMessage("Enter your two-step verification password.");
        return;
    }

    $("telegramPasswordSubmit").disabled = true;
    telegramMessage("Finishing Telegram login...");

    try {
        await api("/api/telegram/password", {
            method: "POST",
            body: JSON.stringify({ password })
        });

        $("telegramPassword").value = "";
        telegramConnected = true;

        await checkTelegram();

        telegramMessage("Your Telegram account is connected. ♡");
    } catch (error) {
        telegramMessage(error.message);
    } finally {
        $("telegramPasswordSubmit").disabled = false;
    }
}

async function loadTelegramGroups() {
    const button = $("loadGroups");

    button.disabled = true;
    button.textContent = "loading groups...";

    try {
        const data = await api("/api/telegram/groups");

        telegramGroups = data.groups || [];

        const select = $("chatId");

        select.innerHTML = `
            <option value="">choose a Telegram group</option>
        `;

        telegramGroups.forEach(group => {
            const option = document.createElement("option");

            option.value = group.id;
            option.textContent = group.title;

            select.appendChild(option);
        });

        telegramMessage(
            telegramGroups.length
                ? `${telegramGroups.length} groups loaded successfully. ♡`
                : "No groups were found."
        );
    } catch (error) {
        telegramMessage(error.message);
    } finally {
        button.disabled = false;
        button.textContent = "load my groups ↻";
    }
}

async function disconnectTelegram() {
    if (!confirm("Disconnect your Telegram account from this website?")) {
        return;
    }

    try {
        await api("/api/telegram/logout", {
            method: "POST"
        });

        telegramConnected = false;
        telegramGroups = [];

        $("chatId").innerHTML =
            '<option value="">connect Telegram and load groups first</option>';

        $("telegramCodeArea").hidden = true;
        $("telegramPasswordArea").hidden = true;

        await checkTelegram();

        telegramMessage("Telegram account disconnected.");
    } catch (error) {
        telegramMessage(error.message);
    }
}

async function refresh() {
    try {
        const data = await api("/api/status");

        $("countAll").textContent = data.items.length;
        $("countActive").textContent = data.active;
        $("countSent").textContent = data.total_sent;

        $("serverStatus").textContent =
            data.running ? "ready ♡" : "offline";

        $("cards").innerHTML = data.items.map(item => `
            <article class="paper bot-card">
                <div class="bot-top">
                    <div class="eyebrow">
                        TELEGRAM ROUTINE · #${item.id}
                    </div>

                    <h3>${esc(item.title)}</h3>

                    <p>
                        group: ${esc(item.chat_id)}
                        · every ${item.interval_minutes} minutes
                    </p>

                    <div class="status ${item.enabled ? "" : "off"}">
                        ● ${item.enabled ? "SCHEDULED" : "PAUSED"}
                    </div>
                </div>

                <div class="metrics">
                    <div class="metric">
                        <span>SENDS</span>
                        <strong>${item.sent_count}</strong>
                    </div>

                    <div class="metric">
                        <span>ERROR</span>
                        <strong>${item.last_error ? "!" : "0"}</strong>
                    </div>

                    <div class="metric">
                        <span>INTERVAL</span>
                        <strong>${item.interval_minutes}m</strong>
                    </div>
                </div>

                <div class="log">
                    ${
                        item.last_error
                            ? "⚠ " + esc(item.last_error)
                            : item.last_sent
                                ? "✓ last sent: " + esc(item.last_sent)
                                : "waiting for its first scheduled send…"
                    }
                </div>

                <div class="card-actions">
                    <button class="soft-btn" onclick="testSend(${item.id})">
                        test send
                    </button>

                    <button class="soft-btn" onclick="toggle(${item.id})">
                        ${item.enabled ? "pause" : "start"}
                    </button>

                    <button class="soft-btn danger" onclick="removeItem(${item.id})">
                        remove
                    </button>
                </div>
            </article>
        `).join("") || `
            <div class="paper empty">
                Your corner is waiting for its first schedule. ୨୧
            </div>
        `;
    } catch (error) {
        if (error.message === "Please sign in again.") {
            adminPassword = "";
            sessionStorage.removeItem("corner_password");

            $("loginPanel").hidden = false;
            $("appPanel").hidden = true;
        }

        console.error(error);
    }
}

$("loginForm").onsubmit = async event => {
    event.preventDefault();

    const password = $("password").value;

    try {
        await api("/api/login", {
            method: "POST",
            body: JSON.stringify({ password })
        });

        adminPassword = password;

        sessionStorage.setItem(
            "corner_password",
            password
        );

        showApp();
    } catch (error) {
        $("loginError").textContent = error.message;
    }
};

$("scheduleForm").onsubmit = async event => {
    event.preventDefault();

    if (!telegramConnected) {
        $("formNote").textContent =
            "Connect your personal Telegram account first.";
        return;
    }

    try {
        await api("/api/schedules", {
            method: "POST",
            body: JSON.stringify({
                title: $("title").value,
                chat_id: $("chatId").value,
                message: $("message").value,
                interval_minutes: $("interval").value
            })
        });

        $("scheduleForm").reset();
        $("interval").value = 60;

        $("formNote").textContent =
            "Saved. Start it from its card when you're ready. ♡";

        await refresh();
    } catch (error) {
        $("formNote").textContent = error.message;
    }
};

async function toggle(id) {
    try {
        await api(`/api/schedules/${id}`, {
            method: "POST",
            body: JSON.stringify({ action: "toggle" })
        });

        await refresh();
    } catch (error) {
        alert(error.message);
    }
}

async function testSend(id) {
    if (!confirm("Send one test message to this group now?")) return;

    try {
        await api(`/api/schedules/${id}`, {
            method: "POST",
            body: JSON.stringify({ action: "send_test" })
        });

        alert("Test message sent.");
        await refresh();
    } catch (error) {
        alert(error.message);
    }
}

async function removeItem(id) {
    if (!confirm("Remove this schedule?")) return;

    try {
        await api(`/api/schedules/${id}`, {
            method: "POST",
            body: JSON.stringify({ action: "delete" })
        });

        await refresh();
    } catch (error) {
        alert(error.message);
    }
}

$("refreshBtn").onclick = refresh;

$("logoutBtn").onclick = () => {
    sessionStorage.removeItem("corner_password");
    location.reload();
};

$("themeBtn").onclick = () => {
    document.body.classList.toggle("night");
};

if (adminPassword) {
    showApp();
}
