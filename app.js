const toast = document.getElementById("toast");
const mapMessage = document.getElementById("mapMessage");
let demoMap = null;
let geocoder = null;
let destinationMarker = null;
let pendingLocation = null;
let selectingMapPoint = false;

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
    await google.maps.importLibrary("places");
    demoMap = new Map(document.getElementById("googleMap"), {
      center: { lat: 28.4595, lng: 77.0266 },
      zoom: 12,
      mapId: "DEMO_MAP",
      mapTypeControl: false,
      streetViewControl: false,
      fullscreenControl: true
    });
    geocoder = new google.maps.Geocoder();
    const map = demoMap;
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
    map.addListener("click", event => {
      if (!selectingMapPoint || !event.latLng) return;
      setPendingLocation({ lat: event.latLng.lat(), lng: event.latLng.lng() }, "Map pin location");
      selectingMapPoint = false;
      document.getElementById("locationHint").textContent = "Map point selected. Confirm it to save this demo destination.";
      document.getElementById("pickMapLocation").textContent = "Select another point";
    });
    setupLocationPicker();
    mapMessage.remove();
  } catch (error) {
    mapMessage.textContent = error.message || "Map unavailable. Check your Google Maps setup.";
    console.error("SkyRoute demo map:", error);
  }
}

function setPendingLocation(position, address) {
  pendingLocation = { lat: Number(position.lat), lng: Number(position.lng), address: address || "Selected map location" };
  if (!destinationMarker) {
    destinationMarker = new google.maps.Marker({ map: demoMap, position, draggable: false, title: "Selected demo destination" });
  } else {
    destinationMarker.setPosition(position);
  }
  demoMap.panTo(position);
  demoMap.setZoom(Math.max(demoMap.getZoom() || 12, 15));
  document.getElementById("deliveryAddress").value = pendingLocation.address;
  document.getElementById("confirmLocation").disabled = false;
}
function setupLocationPicker() {
  const input = document.getElementById("deliveryAddress");
  const autocomplete = new google.maps.places.Autocomplete(input, {
    fields: ["formatted_address", "geometry", "name"],
    componentRestrictions: { country: "in" }
  });
  autocomplete.addListener("place_changed", () => {
    const place = autocomplete.getPlace();
    if (!place.geometry || !place.geometry.location) {
      document.getElementById("locationHint").textContent = "Choose an address from the suggestions to locate it.";
      return;
    }
    const point = { lat: place.geometry.location.lat(), lng: place.geometry.location.lng() };
    setPendingLocation(point, place.formatted_address || place.name || input.value);
    document.getElementById("locationHint").textContent = "Address found. Check the pin and confirm the demo location.";
  });
  document.getElementById("pickMapLocation").addEventListener("click", () => {
    selectingMapPoint = true;
    document.getElementById("locationHint").textContent = "Now click the desired point on the map.";
    document.getElementById("pickMapLocation").textContent = "Click the map…";
  });
  document.getElementById("confirmLocation").addEventListener("click", () => {
    if (!pendingLocation) return;
    const { lat, lng, address } = pendingLocation;
    document.getElementById("coordinateText").textContent = lat.toFixed(6) + ", " + lng.toFixed(6);
    document.getElementById("confirmedAddress").textContent = address;
    document.getElementById("coordinateReadout").hidden = false;
    document.getElementById("locationHint").textContent = "Location confirmed for this browser session's demo. No drone has been dispatched.";
    notify("Demo delivery location confirmed.");
  });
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
