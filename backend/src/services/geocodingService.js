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
    
    // Construct query parts
    const queryParts = [];
    if (street) queryParts.push(street);
    if (city) queryParts.push(city);
    if (state) queryParts.push(state);
    if (country) queryParts.push(country);
    if (pincode) queryParts.push(pincode);

    const searchQuery = queryParts.join(', ').trim();
    if (!searchQuery) {
        return [0, 0];
    }

    try {
        const url = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQuery)}&limit=1`;
        
        const response = await fetch(url, {
            headers: {
                'User-Agent': 'MediQueue-Clinic-App/1.0.0 (contact: admin@mediqueue.com)'
            }
        });

        if (!response.ok) {
            console.warn(`Geocoding failed for address: ${searchQuery}. Status: ${response.status}`);
            return [0, 0];
        }

        const data = await response.json();
        
        if (data && data.length > 0) {
            const lon = parseFloat(data[0].lon);
            const lat = parseFloat(data[0].lat);
            
            if (!isNaN(lon) && !isNaN(lat)) {
                return [lon, lat];
            }
        }
        
        // If full address geocoding fails, let's try a broader search using city/state/country/pincode
        console.warn(`No geocoding results found for full address: ${searchQuery}. Retrying with broader query...`);
        const fallbackParts = [];
        if (city) fallbackParts.push(city);
        if (state) fallbackParts.push(state);
        if (country) fallbackParts.push(country);
        if (pincode) fallbackParts.push(pincode);
        
        const fallbackQuery = fallbackParts.join(', ').trim();
        if (fallbackQuery && fallbackQuery !== searchQuery) {
            const fallbackUrl = `https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(fallbackQuery)}&limit=1`;
            const fallbackResponse = await fetch(fallbackUrl, {
                headers: {
                    'User-Agent': 'MediQueue-Clinic-App/1.0.0 (contact: admin@mediqueue.com)'
                }
            });
            if (fallbackResponse.ok) {
                const fallbackData = await fallbackResponse.json();
                if (fallbackData && fallbackData.length > 0) {
                    const lon = parseFloat(fallbackData[0].lon);
                    const lat = parseFloat(fallbackData[0].lat);
                    if (!isNaN(lon) && !isNaN(lat)) {
                        console.log(`Successfully geocoded broader query: ${fallbackQuery} to [${lon}, ${lat}]`);
                        return [lon, lat];
                    }
                }
            }
        }
        
        console.warn(`No geocoding results found for address: ${searchQuery}`);
        return [0, 0];
    } catch (error) {
        console.error(`Error during geocoding:`, error.message);
        return [0, 0];
    }
};
