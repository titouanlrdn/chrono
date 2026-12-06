// Grands ports de passagers ou de commerce (coordonnées approximatives des quais).
const P = (nom, lat, lng) => ({ nom, pos: [lat, lng] });
export const PORTS = [
  // France et Corse
  P('Le Havre', 49.483, 0.107), P('Calais', 50.966, 1.861), P('Cherbourg', 49.645, -1.617), P('Saint-Malo', 48.643, -2.023),
  P('Brest', 48.381, -4.487), P('Roscoff', 48.721, -3.966), P('La Rochelle', 46.153, -1.164), P('Bordeaux', 44.865, -0.553),
  P('Marseille', 43.307, 5.364), P('Toulon', 43.119, 5.934), P('Nice', 43.695, 7.285), P('Sète', 43.398, 3.698),
  P('Ajaccio', 41.923, 8.740), P('Bastia', 42.699, 9.452), P('Calvi', 42.566, 8.759), P('Porto-Vecchio', 41.594, 9.285),
  // Europe du Nord et de l'Ouest
  P('Douvres', 51.126, 1.331), P('Portsmouth', 50.810, -1.092), P('Southampton', 50.899, -1.410), P('Plymouth', 50.364, -4.158),
  P('Liverpool', 53.446, -3.017), P('Dublin', 53.347, -6.199), P('Rosslare', 52.252, -6.336), P('Belfast', 54.618, -5.898),
  P('Aberdeen', 57.144, -2.073), P('Anvers', 51.263, 4.392), P('Rotterdam', 51.948, 4.142), P('Hambourg', 53.541, 9.966),
  P('Kiel', 54.322, 10.142), P('Copenhague', 55.700, 12.600), P('Göteborg', 57.698, 11.946), P('Oslo', 59.905, 10.739),
  P('Bergen', 60.398, 5.318), P('Stockholm', 59.322, 18.093), P('Helsinki', 60.159, 24.954), P('Tallinn', 59.444, 24.765),
  P('Saint-Pétersbourg', 59.925, 30.199), P('Gdańsk', 54.401, 18.665), P('Riga', 56.965, 24.096), P('Reykjavik', 64.150, -21.940),
  // Péninsule ibérique, Méditerranée
  P('Bilbao', 43.351, -3.040), P('Lisbonne', 38.703, -9.162), P('Porto', 41.183, -8.700), P('Cadix', 36.535, -6.290),
  P('Algésiras', 36.127, -5.435), P('Malaga', 36.711, -4.418), P('Valence', 39.448, -0.317), P('Barcelone', 41.351, 2.162),
  P('Palma', 39.556, 2.632), P('Gênes', 44.408, 8.910), P('Livourne', 43.556, 10.300), P('Civitavecchia', 42.096, 11.787),
  P('Naples', 40.838, 14.262), P('Palerme', 38.130, 13.370), P('Cagliari', 39.209, 9.111), P('Olbia', 40.923, 9.517),
  P('Venise', 45.428, 12.330), P('Trieste', 45.648, 13.758), P('Bari', 41.137, 16.865), P('Brindisi', 40.645, 17.950),
  P('La Valette', 35.893, 14.513), P('Split', 43.503, 16.440), P('Dubrovnik', 42.658, 18.085), P('Le Pirée', 37.942, 23.640),
  P('Thessalonique', 40.633, 22.933), P('Héraklion', 35.343, 25.140), P('Istanbul', 41.006, 28.979), P('Izmir', 38.436, 27.140),
  P('Limassol', 34.653, 33.020), P('Haïfa', 32.819, 35.003), P('Beyrouth', 33.904, 35.517), P('Alexandrie', 31.190, 29.870),
  P('Port-Saïd', 31.265, 32.305), P('Tunis', 36.808, 10.300), P('Alger', 36.775, 3.065), P('Tanger', 35.890, -5.500),
  P('Casablanca', 33.605, -7.615), P('Odessa', 46.494, 30.746), P('Constanța', 44.165, 28.660),
  // Afrique
  P('Dakar', 14.672, -17.425), P('Abidjan', 5.288, -4.008), P('Lagos', 6.437, 3.385), P('Le Cap', -33.910, 18.432),
  P('Durban', -29.869, 31.033), P('Mombasa', -4.066, 39.660), P('Dar es Salaam', -6.830, 39.290), P('Djibouti', 11.600, 43.140),
  P('Port-Louis', -20.155, 57.499), P('Saint-Denis (La Réunion)', -20.935, 55.290), P('Las Palmas', 28.137, -15.419),
  P('Santa Cruz de Tenerife', 28.476, -16.240), P('Funchal', 32.645, -16.910), P('Ponta Delgada', 37.739, -25.665),
  // Moyen-Orient, Asie, Océanie
  P('Djeddah', 21.470, 39.160), P('Dubaï', 25.270, 55.290), P('Mascate', 23.630, 58.570), P('Karachi', 24.840, 66.980),
  P('Bombay', 18.940, 72.840), P('Colombo', 6.950, 79.840), P('Chennai', 13.090, 80.290), P('Calcutta', 22.550, 88.320),
  P('Singapour', 1.264, 103.840), P('Bangkok', 13.700, 100.570), P('Hô Chi Minh-Ville', 10.770, 106.710), P('Manille', 14.590, 120.960),
  P('Hong Kong', 22.290, 114.160), P('Shanghai', 31.230, 121.500), P('Busan', 35.100, 129.040), P('Tokyo', 35.630, 139.780),
  P('Osaka', 34.650, 135.430), P('Vladivostok', 43.110, 131.880), P('Jakarta', -6.100, 106.880), P('Darwin', -12.470, 130.850),
  P('Perth (Fremantle)', -32.055, 115.745), P('Sydney', -33.860, 151.200), P('Melbourne', -37.840, 144.920), P('Auckland', -36.840, 174.770),
  P('Nouméa', -22.270, 166.440), P('Papeete', -17.535, -149.570), P('Honolulu', 21.310, -157.870),
  // Amériques
  P('New York', 40.700, -74.015), P('Boston', 42.350, -71.040), P('Halifax', 44.645, -63.570), P('Montréal', 45.505, -73.550),
  P('Miami', 25.775, -80.170), P('La Nouvelle-Orléans', 29.950, -90.060), P('Houston', 29.730, -95.270), P('La Havane', 23.140, -82.350),
  P('Pointe-à-Pitre', 16.230, -61.540), P('Fort-de-France', 14.600, -61.070), P('Cayenne', 4.940, -52.330), P('Colón', 9.360, -79.900),
  P('Panama', 8.950, -79.540), P('Carthagène', 10.400, -75.540), P('Salvador', -12.970, -38.510), P('Rio de Janeiro', -22.890, -43.180),
  P('Santos', -23.960, -46.300), P('Buenos Aires', -34.600, -58.360), P('Montevideo', -34.900, -56.210), P('Valparaíso', -33.030, -71.630),
  P('Lima (Callao)', -12.050, -77.150), P('Guayaquil', -2.270, -79.900), P('Los Angeles', 33.740, -118.270), P('San Francisco', 37.800, -122.400),
  P('Seattle', 47.600, -122.340), P('Vancouver', 49.290, -123.110), P('Anchorage', 61.230, -149.890), P('Ushuaïa', -54.810, -68.300),
];
