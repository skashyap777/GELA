const coordinates: Record<string, [number, number]> = {
  "Fancy Bazaar": [26.1833, 91.7333], "Pan Bazaar": [26.1833, 91.7500], "Paltan Bazaar": [26.1667, 91.7667],
  "Uzan Bazaar": [26.1833, 91.7167], Ganeshguri: [26.1500, 91.7833], "Six Mile": [26.1167, 91.8000],
  Dispur: [26.1333, 91.7833], Kahilipara: [26.1167, 91.8167], Beltola: [26.1000, 91.8000],
  Hatigaon: [26.1667, 91.8000], Jalukbari: [26.1333, 91.6833], Adabari: [26.2000, 91.7500],
  Maligaon: [26.1833, 91.7000], Chandmari: [26.1667, 91.7500], "Zoo Road": [26.1500, 91.7667],
  "GS Road": [26.1333, 91.7667], "Rajgarh Road": [26.1500, 91.7500], "VIP Road": [26.1167, 91.7833],
  "NH Road": [26.1333, 91.7500], Lokhra: [26.2000, 91.8000], Khanapara: [26.1000, 91.8333],
  Basistha: [26.0833, 91.8167], Garchuk: [26.1000, 91.7667], Narengi: [26.1167, 91.8333],
};

export function localityDistance(origin: GeolocationCoordinates, locality: string) {
  const location = coordinates[locality];
  if (!location) return undefined;
  const radians = Math.PI / 180;
  const [latitude, longitude] = location;
  const latGap = (latitude - origin.latitude) * radians;
  const lngGap = (longitude - origin.longitude) * radians;
  const arc = Math.sin(latGap / 2) ** 2 + Math.cos(origin.latitude * radians) *
    Math.cos(latitude * radians) * Math.sin(lngGap / 2) ** 2;
  return Math.round(6371 * 2 * Math.atan2(Math.sqrt(arc), Math.sqrt(1 - arc)) * 10) / 10;
}
