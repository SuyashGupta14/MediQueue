/**
 * Geocodes an address object into longitude and latitude coordinates.
 * Falls back to [0, 0] if geocoding fails or is unable to find the location.
 * @param {Object} address - Address object with street, city, state, country, pincode
 * @returns {Promise<Array<number>>} [longitude, latitude]
 */
export const geocodeAddress = async (address) => {
    if (!address) {
        return [0, 0];
    }

    const { street, city, state, country = 'India', pincode } = address;
    
    // We will try three levels of query specificity in sequence:
    // Level 1: Full query with street, city, state, country, pincode
    // Level 2: Query with street, city, state, country (exclude pincode, which often causes Nominatim failures in India)
    // Level 3: City-level query (city, state, country)
    
    const level1Parts = [];
    if (street) level1Parts.push(street);
    if (city) level1Parts.push(city);
    if (state) level1Parts.push(state);
    if (country) level1Parts.push(country);
    if (pincode) level1Parts.push(pincode);
    const query1 = level1Parts.join(', ').trim();

    const level2Parts = [];
    if (street) level2Parts.push(street);
    if (city) level2Parts.push(city);
    if (state) level2Parts.push(state);
    if (country) level2Parts.push(country);
    const query2 = level2Parts.join(', ').trim();

    const level3Parts = [];
    if (city) level3Parts.push(city);
    if (state) level3Parts.push(state);
    if (country) level3Parts.push(country);
    const query3 = level3Parts.join(', ').trim();

    // Remove duplicates to prevent duplicate requests
    const queries = [query1, query2, query3].filter((q, idx, self) => q && self.indexOf(q) === idx);

    for (const searchQuery of queries) {
        try {
            // Respect Nominatim's usage policy (max 1 request per second).
            // Introduce a small delay if it is not the first query.
            if (searchQuery !== queries[0]) {
                await new Promise(resolve => setTimeout(resolve, 1000));
            }

            const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQuery)}&limit=1`;
            
            const response = await fetch(url, {
                headers: {
                    'User-Agent': 'MediQueueClinicApp/1.0 (contact: admin@mediqueue.com)'
                }
            });

            if (!response.ok) {
                console.warn(`Geocoding failed for query: "${searchQuery}". Status: ${response.status}`);
                continue;
            }

            const data = await response.json();
            
            if (data && data.length > 0) {
                const lon = parseFloat(data[0].lon);
                const lat = parseFloat(data[0].lat);
                
                if (!isNaN(lon) && !isNaN(lat)) {
                    console.log(`Successfully geocoded query: "${searchQuery}" to [${lon}, ${lat}]`);
                    return [lon, lat];
                }
            }
        } catch (error) {
            console.error(`Error during geocoding for query "${searchQuery}":`, error.message);
        }
    }

    console.warn(`Geocoding failed for all queries for address:`, address);
    return [0, 0];
};
