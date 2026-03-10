const https = require("https");
const http = require("http");

function fetchJson(url) {
  return new Promise((resolve, reject) => {
    const client = url.startsWith("https") ? https : http;
    const req = client.get(url, {
      headers: { "User-Agent": "NAJTruckingFrostMonitor/1.0", "Accept": "application/json" }
    }, (res) => {
      if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location) {
        return fetchJson(res.headers.location).then(resolve).catch(reject);
      }
      let data = "";
      res.on("data", c => data += c);
      res.on("end", () => { try { resolve(JSON.parse(data)); } catch(e) { reject(new Error("Bad JSON")); } });
    });
    req.on("error", reject);
    req.setTimeout(12000, () => { req.destroy(); reject(new Error("Timeout")); });
  });
}

// Michigan county bounding boxes [minLon, minLat, maxLon, maxLat]
const COUNTY_BOXES = {
  "Alcona":     [-84.13, 44.51, -83.12, 44.86],
  "Alger":      [-87.37, 46.25, -85.80, 46.62],
  "Allegan":    [-86.29, 42.42, -85.42, 42.77],
  "Alpena":     [-84.16, 44.86, -83.24, 45.20],
  "Antrim":     [-85.40, 44.78, -84.90, 45.19],
  "Arenac":     [-84.21, 43.82, -83.74, 44.12],
  "Baraga":     [-88.68, 46.51, -88.10, 47.00],
  "Barry":      [-85.55, 42.42, -85.07, 42.77],
  "Bay":        [-84.21, 43.52, -83.75, 43.92],
  "Benzie":     [-86.46, 44.48, -85.97, 44.82],
  "Berrien":    [-86.83, 41.73, -86.07, 42.07],
  "Branch":     [-85.29, 41.77, -84.83, 42.07],
  "Calhoun":    [-85.30, 42.07, -84.72, 42.42],
  "Cass":       [-86.23, 41.73, -85.73, 42.07],
  "Charlevoix": [-85.48, 45.17, -85.00, 45.53],
  "Cheboygan":  [-84.73, 45.30, -84.22, 45.65],
  "Chippewa":   [-85.12, 45.98, -83.82, 46.60],
  "Clare":      [-85.10, 43.81, -84.57, 44.16],
  "Clinton":    [-84.84, 42.77, -84.37, 43.11],
  "Crawford":   [-84.85, 44.49, -84.36, 44.85],
  "Delta":      [-87.12, 45.68, -86.46, 46.06],
  "Dickinson":  [-88.12, 45.72, -87.52, 46.08],
  "Eaton":      [-85.10, 42.42, -84.60, 42.77],
  "Emmet":      [-85.13, 45.35, -84.63, 45.73],
  "Genesee":    [-83.96, 42.82, -83.42, 43.17],
  "Gladwin":    [-84.74, 43.80, -84.21, 44.16],
  "Gogebic":    [-90.12, 46.40, -89.42, 46.77],
  "Grand Traverse": [-85.86, 44.49, -85.30, 44.86],
  "Gratiot":    [-84.84, 43.11, -84.37, 43.47],
  "Hillsdale":  [-84.83, 41.77, -84.33, 42.07],
  "Houghton":   [-89.07, 46.88, -88.27, 47.30],
  "Huron":      [-83.38, 43.68, -82.63, 44.08],
  "Ingham":     [-84.60, 42.42, -84.13, 42.77],
  "Ionia":      [-85.33, 42.77, -84.85, 43.12],
  "Iosco":      [-83.97, 44.13, -83.43, 44.49],
  "Iron":       [-88.87, 46.05, -88.10, 46.42],
  "Isabella":   [-85.12, 43.47, -84.60, 43.82],
  "Jackson":    [-84.67, 42.07, -84.17, 42.42],
  "Kalamazoo":  [-85.79, 42.07, -85.27, 42.42],
  "Kalkaska":   [-85.42, 44.49, -84.90, 44.85],
  "Kent":       [-85.80, 42.77, -85.27, 43.17],
  "Keweenaw":   [-88.42, 47.30, -87.55, 47.55],
  "Lake":       [-86.02, 43.72, -85.50, 44.11],
  "Lapeer":     [-83.44, 42.87, -82.94, 43.26],
  "Leelanau":   [-86.13, 44.82, -85.55, 45.23],
  "Lenawee":    [-84.29, 41.73, -83.77, 42.07],
  "Livingston": [-84.17, 42.42, -83.65, 42.77],
  "Luce":       [-85.87, 46.25, -85.12, 46.62],
  "Mackinac":   [-85.37, 45.73, -84.12, 46.25],
  "Macomb":     [-83.17, 42.47, -82.63, 42.87],
  "Manistee":   [-86.48, 44.03, -85.97, 44.48],
  "Marquette":  [-88.12, 46.25, -87.08, 46.75],
  "Mason":      [-86.65, 43.68, -86.15, 44.07],
  "Mecosta":    [-85.58, 43.47, -85.07, 43.82],
  "Menominee":  [-87.82, 45.25, -87.27, 45.72],
  "Midland":    [-84.62, 43.47, -84.10, 43.82],
  "Missaukee":  [-85.35, 44.13, -84.83, 44.50],
  "Monroe":     [-83.77, 41.72, -83.27, 42.07],
  "Montcalm":   [-85.35, 43.12, -84.83, 43.47],
  "Montmorency":[-84.40, 44.85, -83.87, 45.21],
  "Muskegon":   [-86.54, 43.07, -85.98, 43.47],
  "Newaygo":    [-86.05, 43.22, -85.50, 43.68],
  "Oakland":    [-83.59, 42.42, -83.07, 42.87],
  "Oceana":     [-86.78, 43.47, -86.27, 43.82],
  "Ogemaw":     [-84.38, 43.99, -83.87, 44.35],
  "Ontonagon":  [-89.87, 46.43, -89.08, 46.87],
  "Osceola":    [-85.57, 43.82, -85.07, 44.17],
  "Oscoda":     [-84.37, 44.49, -83.82, 44.85],
  "Otsego":     [-84.87, 44.85, -84.36, 45.21],
  "Ottawa":     [-86.28, 42.73, -85.77, 43.07],
  "Presque Isle":[-84.22, 45.20, -83.65, 45.55],
  "Roscommon":  [-84.87, 44.12, -84.35, 44.50],
  "Saginaw":    [-84.35, 43.17, -83.82, 43.52],
  "St. Clair":  [-82.92, 42.62, -82.40, 43.07],
  "St. Joseph": [-85.78, 41.78, -85.28, 42.07],
  "Sanilac":    [-83.00, 43.07, -82.42, 43.52],
  "Schoolcraft":[-86.62, 45.87, -85.87, 46.25],
  "Shiawassee": [-84.38, 42.77, -83.87, 43.12],
  "Tuscola":    [-83.80, 43.17, -83.27, 43.57],
  "Van Buren":  [-86.50, 42.07, -85.95, 42.42],
  "Washtenaw":  [-84.00, 42.07, -83.45, 42.42],
  "Wayne":      [-83.52, 42.07, -82.87, 42.47],
  "Wexford":    [-85.82, 44.13, -85.30, 44.50]
};

function pointInCounty(lat, lon, box) {
  return lon >= box[0] && lat >= box[1] && lon <= box[2] && lat <= box[3];
}

function getCountyForPoint(lat, lon) {
  for (const [name, box] of Object.entries(COUNTY_BOXES)) {
    if (pointInCounty(lat, lon, box)) return name;
  }
  return null;
}

function getCountiesAlongRoute(coords) {
  const step = Math.max(1, Math.floor(coords.length / 20));
  const counties = new Set();
  for (let i = 0; i < coords.length; i += step) {
    const [lon, lat] = coords[i];
    const county = getCountyForPoint(lat, lon);
    if (county) counties.add(county);
  }
  // Always check last point
  if (coords.length > 0) {
    const [lon, lat] = coords[coords.length - 1];
    const county = getCountyForPoint(lat, lon);
    if (county) counties.add(county);
  }
  return [...counties];
}

exports.handler = async function (event) {
  const headers = {
    "Content-Type": "application/json",
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type",
  };

  if (event.httpMethod === "OPTIONS") return { statusCode: 200, headers, body: "" };

  try {
    const { origin, destination } = JSON.parse(event.body || "{}");
    if (!origin || !destination) throw new Error("Missing origin or destination");

    // Geocode both addresses
    const [originData, destData] = await Promise.all([
      fetchJson(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(origin)}&format=json&limit=1&countrycodes=us`),
      fetchJson(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(destination)}&format=json&limit=1&countrycodes=us`)
    ]);

    if (!originData.length) throw new Error(`Could not find address: "${origin}"`);
    if (!destData.length) throw new Error(`Could not find address: "${destination}"`);

    const oLat = parseFloat(originData[0].lat), oLon = parseFloat(originData[0].lon);
    const dLat = parseFloat(destData[0].lat), dLon = parseFloat(destData[0].lon);

    // Get route from OSRM
    const routeData = await fetchJson(
      `https://router.project-osrm.org/route/v1/driving/${oLon},${oLat};${dLon},${dLat}?overview=full&geometries=geojson`
    );

    if (routeData.code !== "Ok") throw new Error("Could not calculate route between those addresses");

    const route = routeData.routes[0];
    const coords = route.geometry.coordinates;
    const distanceMi = (route.distance / 1609.34).toFixed(1);
    const durationHr = Math.floor(route.duration / 3600);
    const durationMin = Math.floor((route.duration % 3600) / 60);
    const duration = durationHr > 0 ? `${durationHr}h ${durationMin}m` : `${durationMin}m`;

    const counties = getCountiesAlongRoute(coords);

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        ok: true,
        origin: { lat: oLat, lon: oLon, display: originData[0].display_name },
        destination: { lat: dLat, lon: dLon, display: destData[0].display_name },
        distanceMi,
        duration,
        counties,
        routeCoords: coords
      })
    };
  } catch (err) {
    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ ok: false, error: err.message })
    };
  }
};
