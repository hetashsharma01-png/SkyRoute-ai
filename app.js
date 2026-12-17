const toast = document.getElementById("toast");
const mapMessage = document.getElementById("mapMessage");

async function initialiseDemoMap() {
  const key = window.SKYROUTE_CONFIG?.googleMapsApiKey;
  if (!key) {
    mapMessage.textContent = "Google Maps key not configured. Check Render environment settings.";
    return;
  }
  try {
    const script = document.createElement("script");
    script.src = "https://maps.googleapis.com/maps/api/js?key=" + encodeURIComponent(key) + "&v=weekly";
    script.async = true;
    script.defer = true;
    document.head.appendChild(script);
    await new Promise((resolve, reject) => {
      script.onload = resolve;
      script.onerror = () => reject(new Error("Google Maps could not load. Check API restrictions and billing."));
    });
    const { Map, InfoWindow } = await google.maps.importLibrary("maps");
    const { AdvancedMarkerElement } = await google.maps.importLibrary("marker");
    const map = new Map(document.getElementById("googleMap"), {
      center: { lat: 28.4595, lng: 77.0266 },
      zoom: 12,
      mapId: "DEMO_MAP",
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: true
    });
    const samples = [
      { name: "North Hub (sample)", position: { lat: 28.475, lng: 77.015 } },
      { name: "Central Hub (sample)", position: { lat: 28.4595, lng: 77.0266 } },
      { name: "East Zone (sample)", position: { lat: 28.466, lng: 77.055 } },
      { name: "Demo destination", position: { lat: 28.445, lng: 77.04 } }
    ];
    const info = new InfoWindow();
    samples.forEach(place => {
      const marker = new AdvancedMarkerElement({ map, position: place.position, title: place.name });
      marker.addListener("click", () => {
        info.setContent("<strong>" + place.name + "</strong><br>Illustrative location only.");
        info.open({ map, anchor: marker });
      });
    });
    mapMessage.remove();
  } catch (error) {
    mapMessage.textContent = error.message || "Map unavailable. Check your Google Maps setup.";
    console.error("SkyRoute demo map:", error);
  }
}
initialiseDemoMap();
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
