// Global Configuration
const NOMINATIM_BASE = "https://nominatim.openstreetmap.org";
const METEO_BASE = "https://api.open-meteo.com/v1";

// Cache UI Elements
const cityInput = document.getElementById('city-input');
const locateBtn = document.getElementById('locate-btn');
const errorBox = document.getElementById('error-box');

const locationName = document.getElementById('location-name');
const currentDate = document.getElementById('current-date');
const weatherIcon = document.getElementById('weather-icon');
const temperature = document.getElementById('temperature');
const weatherDescription = document.getElementById('weather-description');
const humidityValue = document.getElementById('humidity-value');
const windValue = document.getElementById('wind-value');
const rainValue = document.getElementById('rain-value'); // <-- Step 1: Ensure DOM node is cached!

// Standardized Weather Code Parsing Maps
function parseWMO(code) {
    if (code === 0) return { icon: "fa-sun", desc: "Clear Sky" };
    if ([1, 2, 3].includes(code)) return { icon: "fa-cloud-sun", desc: "Partly Cloudy" };
    if ([45, 48].includes(code)) return { icon: "fa-smog", desc: "Foggy Details" };
    if ([51, 53, 55, 61, 63, 65].includes(code)) return { icon: "fa-cloud-showers-heavy", desc: "Rain Showers" };
    if ([71, 73, 75, 77, 85, 86].includes(code)) return { icon: "fa-snowflake", desc: "Local Snowfall" };
    if ([95, 96, 99].includes(code)) return { icon: "fa-cloud-bolt", desc: "Thunderstorm" };
    return { icon: "fa-cloud", desc: "Overcast Clouds" };
}

// Logic Pathway A: Handle Explicit Free Text Lookups (Villages & Cities)
async function handleTextQuerySearch(query) {
    if (!query.trim()) return;
    hideErrorToast();

    try {
        const response = await fetch(`${NOMINATIM_BASE}/search?q=${encodeURIComponent(query)}&format=json&limit=1`);
        const data = await response.json();

        if (!data || data.length === 0) throw new Error("Location unindexed");

        const { lat, lon, display_name } = data[0];
        const segmentedAddress = display_name.split(',');
        const cleanLocationTitle = segmentedAddress[0].trim();
        const cleanCountryTitle = segmentedAddress[segmentedAddress.length - 1].trim();

        executeWeatherFetch(lat, lon, `${cleanLocationTitle}, ${cleanCountryTitle}`);
    } catch (err) {
        showErrorToast("Could not find location. Please check spelling.");
    }
}

// Logic Pathway B: Handle Coordinate-Based Lookups (Hyper-local Villages)
async function executeWeatherFetch(lat, lon, parsedTitle) {
    try {
        // Step 2: Added ',precipitation_probability' to the very end of this URL request!
        const url = `${METEO_BASE}/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m,precipitation_probability`;
        const response = await fetch(url);
        const data = await response.json();

        if (!data || !data.current) throw new Error("Weather service timeout");

        updateUserDashboard(parsedTitle, data.current);
    } catch (err) {
        showErrorToast("Weather system link interrupted.");
    }
}

// Map Reverse Location Coordinate Sets to String Values
async function executeReverseGeocodeLookup(lat, lon) {
    try {
        const res = await fetch(`${NOMINATIM_BASE}/reverse?format=json&lat=${lat}&lon=${lon}`);
        const data = await res.json();
        
        const addr = data.address;
        const localizedName = addr.village || addr.suburb || addr.town || addr.hamlet || addr.city || "My Area";
        const countryName = addr.country || "";
        
        // Step 3: Run the weather check function (which now requests precipitation_probability)
        executeWeatherFetch(lat, lon, `${localizedName}, ${countryName}`);
    } catch {
        executeWeatherFetch(lat, lon, "Current Location");
    }
}

// Initialize System Engine on Browser Entry
function triggerDeviceLocationDiscovery() {
    if (navigator.geolocation) {
        navigator.geolocation.getCurrentPosition(
            (position) => {
                executeReverseGeocodeLookup(position.coords.latitude, position.coords.longitude);
            },
            () => {
                handleTextQuerySearch("Edapally"); // Fallback city when location is blocked
            }
        );
    } else {
        handleTextQuerySearch("Edapally");
    }
}

// Render Finished Values to Screen
function updateUserDashboard(locationLabel, currentMetrics) {
    locationName.textContent = locationLabel;
    currentDate.textContent = new Date().toLocaleDateString('en-US', { weekday: 'short', day: 'numeric', month: 'short' });
    temperature.textContent = Math.round(currentMetrics.temperature_2m);
    
    const condition = parseWMO(currentMetrics.weather_code);
    weatherDescription.textContent = condition.desc;
    humidityValue.textContent = `${currentMetrics.relative_humidity_2m}%`;
    windValue.textContent = `${currentMetrics.wind_speed_10m} km/h`;
    
    // Step 4: Inject the newly requested metric directly into your UI card row!
    rainValue.textContent = `${currentMetrics.precipitation_probability}%`;

    weatherIcon.className = `fa-solid ${condition.icon} icon-pulse`;
}

function showErrorToast(msg) {
    errorBox.style.display = "flex";
    document.getElementById("error-message").textContent = msg;
}

function hideErrorToast() {
    errorBox.style.display = "none";
}

// Global Interactions Declarations
cityInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter') handleTextQuerySearch(cityInput.value);
});
locateBtn.addEventListener('click', triggerDeviceLocationDiscovery);

// Run auto-detect setup on boot
triggerDeviceLocationDiscovery();