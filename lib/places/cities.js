// lib/places/cities.js
//
// Reference cities drawn as labels in the state explorer, keyed by map slug.
// Coordinates are approximate city centres ([lat, lng]). They are also used to
// place an existing city (subplace) on the map when it has no saved location
// yet and its name matches one of these.
//
// `capital: true` marks the state/UT capital (drawn slightly larger).
const C = (name, lat, lng, capital = false) => ({ name, lat, lng, capital });

export const STATE_CITIES = {
  "andaman-and-nicobar-islands": [C("Port Blair", 11.62, 92.73, true), C("Havelock Island", 11.97, 93.0)],
  "andhra-pradesh": [C("Amaravati", 16.51, 80.52, true), C("Visakhapatnam", 17.69, 83.22), C("Vijayawada", 16.51, 80.65), C("Tirupati", 13.63, 79.42), C("Kurnool", 15.83, 78.04)],
  "arunachal-pradesh": [C("Itanagar", 27.08, 93.61, true), C("Tawang", 27.59, 91.86), C("Ziro", 27.54, 93.83), C("Pasighat", 28.07, 95.33)],
  assam: [C("Dispur", 26.14, 91.79, true), C("Guwahati", 26.14, 91.74), C("Jorhat", 26.75, 94.2), C("Tezpur", 26.63, 92.8), C("Dibrugarh", 27.47, 94.91), C("Silchar", 24.83, 92.78)],
  bihar: [C("Patna", 25.59, 85.14, true), C("Gaya", 24.79, 85.0), C("Bodh Gaya", 24.7, 84.99), C("Bhagalpur", 25.24, 86.97), C("Muzaffarpur", 26.12, 85.39)],
  chandigarh: [C("Chandigarh", 30.73, 76.78, true)],
  chhattisgarh: [C("Raipur", 21.25, 81.63, true), C("Bilaspur", 22.08, 82.15), C("Jagdalpur", 19.07, 82.03), C("Bhilai", 21.21, 81.38)],
  "dadra-and-nagar-haveli-and-daman-and-diu": [C("Daman", 20.4, 72.83, true), C("Silvassa", 20.27, 73.02), C("Diu", 20.71, 70.98)],
  delhi: [C("New Delhi", 28.61, 77.21, true)],
  goa: [C("Panaji", 15.49, 73.83, true), C("Margao", 15.27, 73.96), C("Mapusa", 15.59, 73.81)],
  gujarat: [C("Gandhinagar", 23.22, 72.65, true), C("Ahmedabad", 23.02, 72.57), C("Surat", 21.17, 72.83), C("Vadodara", 22.31, 73.18), C("Rajkot", 22.3, 70.8), C("Bhuj", 23.25, 69.67), C("Dwarka", 22.24, 68.97)],
  haryana: [C("Chandigarh", 30.73, 76.78, true), C("Gurugram", 28.46, 77.03), C("Faridabad", 28.41, 77.32), C("Kurukshetra", 29.97, 76.88), C("Hisar", 29.15, 75.72)],
  "himachal-pradesh": [C("Shimla", 31.1, 77.17, true), C("Manali", 32.24, 77.19), C("Dharamshala", 32.22, 76.32), C("Kullu", 31.96, 77.11), C("Kaza", 32.23, 78.07)],
  "jammu-and-kashmir": [C("Srinagar", 34.08, 74.8, true), C("Jammu", 32.73, 74.86), C("Gulmarg", 34.05, 74.38), C("Pahalgam", 34.02, 75.32), C("Anantnag", 33.73, 75.15)],
  jharkhand: [C("Ranchi", 23.34, 85.31, true), C("Jamshedpur", 22.8, 86.2), C("Dhanbad", 23.8, 86.43), C("Deoghar", 24.48, 86.7), C("Netarhat", 23.48, 84.27)],
  karnataka: [C("Bengaluru", 12.97, 77.59, true), C("Mysuru", 12.3, 76.64), C("Mangaluru", 12.91, 74.86), C("Hampi", 15.34, 76.46), C("Hubballi", 15.36, 75.12), C("Madikeri", 12.42, 75.74), C("Gokarna", 14.55, 74.32)],
  kerala: [C("Thiruvananthapuram", 8.52, 76.94, true), C("Kochi", 9.93, 76.27), C("Kozhikode", 11.26, 75.78), C("Munnar", 10.09, 77.06), C("Alappuzha", 9.5, 76.34), C("Wayanad", 11.69, 76.13)],
  ladakh: [C("Leh", 34.15, 77.58, true), C("Kargil", 34.56, 76.13), C("Nubra", 34.6, 77.55), C("Pangong", 33.75, 78.66)],
  lakshadweep: [C("Kavaratti", 10.57, 72.64, true), C("Agatti", 10.86, 72.19)],
  "madhya-pradesh": [C("Bhopal", 23.26, 77.41, true), C("Indore", 22.72, 75.86), C("Gwalior", 26.22, 78.18), C("Jabalpur", 23.18, 79.99), C("Khajuraho", 24.85, 79.93), C("Ujjain", 23.18, 75.78), C("Pachmarhi", 22.47, 78.43)],
  maharashtra: [C("Mumbai", 19.08, 72.88, true), C("Pune", 18.52, 73.86), C("Nagpur", 21.15, 79.09), C("Nashik", 20.0, 73.79), C("Aurangabad", 19.88, 75.34), C("Kolhapur", 16.7, 74.24), C("Mahabaleshwar", 17.92, 73.66)],
  manipur: [C("Imphal", 24.82, 93.94, true), C("Moirang", 24.5, 93.77), C("Ukhrul", 25.12, 94.36)],
  meghalaya: [C("Shillong", 25.58, 91.89, true), C("Cherrapunji", 25.3, 91.7), C("Dawki", 25.18, 92.02), C("Tura", 25.51, 90.22)],
  mizoram: [C("Aizawl", 23.73, 92.72, true), C("Lunglei", 22.88, 92.73), C("Champhai", 23.47, 93.33)],
  nagaland: [C("Kohima", 25.67, 94.11, true), C("Dimapur", 25.91, 93.73), C("Mokokchung", 26.32, 94.52), C("Mon", 26.74, 95.1)],
  odisha: [C("Bhubaneswar", 20.3, 85.82, true), C("Puri", 19.81, 85.83), C("Cuttack", 20.46, 85.88), C("Konark", 19.89, 86.09), C("Koraput", 18.81, 82.71), C("Sambalpur", 21.47, 83.97)],
  puducherry: [C("Puducherry", 11.94, 79.81, true), C("Karaikal", 10.93, 79.84), C("Mahe", 11.7, 75.54), C("Yanam", 16.73, 82.21)],
  punjab: [C("Chandigarh", 30.73, 76.78, true), C("Amritsar", 31.63, 74.87), C("Ludhiana", 30.9, 75.86), C("Patiala", 30.34, 76.39), C("Jalandhar", 31.33, 75.58)],
  rajasthan: [C("Jaipur", 26.91, 75.79, true), C("Udaipur", 24.59, 73.71), C("Jodhpur", 26.24, 73.02), C("Jaisalmer", 26.92, 70.91), C("Bikaner", 28.02, 73.31), C("Pushkar", 26.49, 74.55), C("Mount Abu", 24.59, 72.71)],
  sikkim: [C("Gangtok", 27.33, 88.61, true), C("Pelling", 27.3, 88.24), C("Lachung", 27.69, 88.74), C("Namchi", 27.17, 88.36)],
  "tamil-nadu": [C("Chennai", 13.08, 80.27, true), C("Madurai", 9.93, 78.12), C("Coimbatore", 11.02, 76.96), C("Ooty", 11.41, 76.7), C("Kodaikanal", 10.24, 77.49), C("Rameswaram", 9.29, 79.31), C("Thanjavur", 10.79, 79.14)],
  telangana: [C("Hyderabad", 17.39, 78.49, true), C("Warangal", 17.97, 79.59), C("Nizamabad", 18.67, 78.09), C("Karimnagar", 18.44, 79.13)],
  tripura: [C("Agartala", 23.83, 91.29, true), C("Udaipur", 23.53, 91.49), C("Unakoti", 24.32, 92.07)],
  "uttar-pradesh": [C("Lucknow", 26.85, 80.95, true), C("Agra", 27.18, 78.01), C("Varanasi", 25.32, 83.01), C("Prayagraj", 25.44, 81.85), C("Mathura", 27.49, 77.67), C("Ayodhya", 26.8, 82.2), C("Kanpur", 26.45, 80.33)],
  uttarakhand: [C("Dehradun", 30.32, 78.03, true), C("Rishikesh", 30.09, 78.27), C("Nainital", 29.38, 79.46), C("Mussoorie", 30.46, 78.07), C("Haridwar", 29.95, 78.16), C("Auli", 30.53, 79.57), C("Munsiyari", 30.07, 80.24)],
  "west-bengal": [C("Kolkata", 22.57, 88.36, true), C("Darjeeling", 27.04, 88.26), C("Siliguri", 26.73, 88.4), C("Shantiniketan", 23.68, 87.69), C("Sundarbans", 21.95, 88.9)],
};

const norm = (s) => String(s || "").toLowerCase().replace(/[^a-z]/g, "");

/** Approximate {lat,lng} for a city name in a state, or null. */
export function lookupCity(stateSlug, name) {
  const n = norm(name);
  const hit = (STATE_CITIES[stateSlug] || []).find((c) => norm(c.name) === n);
  return hit ? { lat: hit.lat, lng: hit.lng } : null;
}
