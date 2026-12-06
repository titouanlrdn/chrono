// Grands aéroports internationaux (coordonnées approximatives).
const A = (nom, lat, lng) => ({ nom, pos: [lat, lng] });
export const AEROPORTS = [
  // France et Corse
  A('Paris-Charles-de-Gaulle', 49.009, 2.548), A('Paris-Orly', 48.723, 2.379), A('Lyon-Saint-Exupéry', 45.726, 5.091),
  A('Marseille-Provence', 43.436, 5.215), A('Nice-Côte d\'Azur', 43.658, 7.216), A('Toulouse-Blagnac', 43.629, 1.364),
  A('Bordeaux-Mérignac', 44.828, -0.715), A('Nantes-Atlantique', 47.153, -1.611), A('Lille-Lesquin', 50.563, 3.087),
  A('Strasbourg-Entzheim', 48.538, 7.628), A('Montpellier', 43.576, 3.963), A('Brest-Bretagne', 48.448, -4.418),
  A('Ajaccio-Napoléon-Bonaparte', 41.924, 8.802), A('Bastia-Poretta', 42.553, 9.484), A('Calvi', 42.531, 8.793), A('Figari', 41.501, 9.098),
  A('Genève', 46.238, 6.109), A('Bâle-Mulhouse', 47.590, 7.529),
  // Europe
  A('Londres-Heathrow', 51.470, -0.454), A('Londres-Gatwick', 51.153, -0.182), A('Dublin', 53.421, -6.270), A('Édimbourg', 55.950, -3.373),
  A('Manchester', 53.354, -2.275), A('Amsterdam-Schiphol', 52.310, 4.768), A('Bruxelles', 50.901, 4.484), A('Francfort', 50.038, 8.562),
  A('Munich', 48.354, 11.786), A('Berlin', 52.366, 13.503), A('Zurich', 47.458, 8.548), A('Vienne', 48.110, 16.570),
  A('Copenhague', 55.618, 12.656), A('Oslo', 60.194, 11.100), A('Stockholm-Arlanda', 59.652, 17.919), A('Helsinki', 60.317, 24.963),
  A('Reykjavik-Keflavík', 63.985, -22.605), A('Varsovie', 52.166, 20.967), A('Prague', 50.101, 14.260), A('Budapest', 47.437, 19.255),
  A('Madrid-Barajas', 40.472, -3.561), A('Barcelone', 41.297, 2.078), A('Palma', 39.552, 2.739), A('Malaga', 36.675, -4.499),
  A('Lisbonne', 38.774, -9.134), A('Porto', 41.248, -8.681), A('Rome-Fiumicino', 41.800, 12.239), A('Milan-Malpensa', 45.630, 8.723),
  A('Venise', 45.505, 12.352), A('Naples', 40.886, 14.291), A('Athènes', 37.936, 23.947), A('Istanbul', 41.262, 28.742),
  A('Moscou-Cheremetievo', 55.973, 37.415), A('Kiev-Boryspil', 50.345, 30.895),
  // Afrique, Moyen-Orient
  A('Casablanca', 33.367, -7.590), A('Marrakech', 31.607, -8.036), A('Alger', 36.691, 3.215), A('Tunis', 36.851, 10.227),
  A('Le Caire', 30.122, 31.406), A('Dakar', 14.740, -17.490), A('Abidjan', 5.261, -3.926), A('Lagos', 6.577, 3.321),
  A('Addis-Abeba', 8.978, 38.799), A('Nairobi', -1.319, 36.928), A('Johannesburg', -26.139, 28.246), A('Le Cap', -33.965, 18.602),
  A('Maurice', -20.430, 57.683), A('La Réunion-Roland-Garros', -20.887, 55.510), A('Antananarivo', -18.797, 47.479),
  A('Dubaï', 25.253, 55.365), A('Doha', 25.273, 51.608), A('Abou Dabi', 24.433, 54.651), A('Riyad', 24.958, 46.699),
  A('Tel-Aviv', 32.011, 34.887), A('Beyrouth', 33.821, 35.488), A('Téhéran', 35.416, 51.152),
  // Asie, Océanie
  A('Delhi', 28.556, 77.100), A('Bombay', 19.090, 72.866), A('Bangalore', 13.199, 77.706), A('Colombo', 7.181, 79.884),
  A('Katmandou', 27.697, 85.359), A('Bangkok', 13.690, 100.750), A('Singapour', 1.364, 103.991), A('Kuala Lumpur', 2.746, 101.710),
  A('Jakarta', -6.126, 106.656), A('Bali', -8.748, 115.167), A('Hô Chi Minh-Ville', 10.819, 106.652), A('Hanoï', 21.221, 105.807),
  A('Manille', 14.509, 121.020), A('Hong Kong', 22.308, 113.918), A('Taipei', 25.080, 121.233), A('Shanghai-Pudong', 31.144, 121.808),
  A('Pékin', 40.080, 116.585), A('Séoul-Incheon', 37.460, 126.441), A('Tokyo-Haneda', 35.549, 139.780), A('Tokyo-Narita', 35.772, 140.393),
  A('Osaka-Kansai', 34.427, 135.244), A('Sydney', -33.940, 151.175), A('Melbourne', -37.669, 144.841), A('Brisbane', -27.384, 153.117),
  A('Perth', -31.940, 115.967), A('Auckland', -37.008, 174.792), A('Nouméa-La Tontouta', -22.015, 166.213), A('Papeete-Faa\'a', -17.554, -149.607),
  A('Honolulu', 21.319, -157.922),
  // Amériques
  A('New York-JFK', 40.641, -73.778), A('Newark', 40.690, -74.174), A('Boston', 42.366, -71.010), A('Washington-Dulles', 38.953, -77.456),
  A('Chicago-O\'Hare', 41.974, -87.907), A('Atlanta', 33.640, -84.427), A('Miami', 25.795, -80.287), A('Orlando', 28.431, -81.308),
  A('Dallas-Fort Worth', 32.900, -97.040), A('Houston', 29.990, -95.337), A('Denver', 39.856, -104.674), A('Las Vegas', 36.084, -115.154),
  A('Los Angeles', 33.942, -118.408), A('San Francisco', 37.622, -122.379), A('Seattle', 47.450, -122.309), A('Anchorage', 61.174, -149.996),
  A('Montréal-Trudeau', 45.470, -73.741), A('Toronto-Pearson', 43.678, -79.625), A('Vancouver', 49.195, -123.178), A('Mexico', 19.436, -99.072),
  A('Cancún', 21.037, -86.877), A('La Havane', 22.989, -82.409), A('Pointe-à-Pitre', 16.265, -61.532), A('Fort-de-France', 14.591, -61.003),
  A('Cayenne', 4.819, -52.360), A('Bogota', 4.702, -74.147), A('Lima', -12.022, -77.114), A('Santiago du Chili', -33.393, -70.786),
  A('Buenos Aires-Ezeiza', -34.822, -58.536), A('São Paulo-Guarulhos', -23.435, -46.473), A('Rio de Janeiro-Galeão', -22.809, -43.244),
];
