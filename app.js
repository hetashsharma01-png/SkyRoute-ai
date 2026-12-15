const toast = document.getElementById("toast");
let toastTimer;
function notify(message) {
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2800);
}

document.getElementById("simulateBtn").addEventListener("click", () => {
  document.querySelectorAll(".route-lines path").forEach(path => {
    path.style.strokeDashoffset = String(Math.floor(Math.random() * 30));
  });
  notify("Demo routes refreshed. No real drone routes were sent.");
});

async function refreshInsights() {
  const btn = document.getElementById("refreshInsights");
  const text = document.getElementById("aiInsightText");
  const status = document.getElementById("aiInsightStatus");
  btn.disabled = true;
  btn.textContent = "Generating AI insights…";
  status.textContent = "Connecting to the SkyRoute AI demo service.";
  try {
    const response = await fetch("https://skyroute-ai-api.onrender.com/api/insights", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ordersToday: Number(document.getElementById("ordersMetric").textContent),
        inProgress: Number(document.getElementById("progressMetric").textContent),
        fleetAvailability: 92,
        onTimeRate: 96.4
      })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "AI service request failed.");
    text.textContent = data.insight;
    status.textContent = "AI-generated from sample dashboard metrics · Demo only.";
    notify("AI operations brief updated.");
  } catch (error) {
    status.textContent = "AI is not connected yet. Check backend setup and try again.";
    notify(error.message || "Could not refresh AI insights.");
  } finally {
    btn.disabled = false;
    btn.innerHTML = 'Refresh insights <span>→</span>';
  }
}
document.getElementById("refreshInsights").addEventListener("click", refreshInsights);

document.getElementById("newOrderBtn").addEventListener("click", () => {
  const body = document.getElementById("ordersTable");
  const id = 2050 + body.querySelectorAll("tr").length;
  const row = document.createElement("tr");
  row.innerHTML = '<td class="order-id">#SR-' + id + '</td><td>Demo customer location</td><td><span class="priority normal">Normal</span></td><td><span class="status preparing">● Preparing</span></td><td>12:15 PM</td>';
  body.prepend(row);
  document.getElementById("ordersMetric").textContent = String(129 + body.querySelectorAll("tr").length - 5);
  document.getElementById("progressMetric").textContent = String(body.querySelectorAll(".status.progress").length + 1).padStart(2, "0");
  notify("Demo order #SR-" + id + " added to the sample order list.");
});

document.querySelectorAll(".nav-item").forEach(link => link.addEventListener("click", () => {
  document.querySelectorAll(".nav-item").forEach(item => item.classList.remove("active"));
  link.classList.add("active");
}));
