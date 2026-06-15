import Clinic from '../../models/clinicModel.js';
import User from '../../models/userModel.js';
import Review from '../../models/reviewModel.js';
import { getRedisClient } from '../../config/redisConfig.js';

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/discover/clinics
// Search clinics with filters
// ─────────────────────────────────────────────────────────────────────────────
export const searchClinics = async (req, res) => {
    try {
        const {
            q,           // Search query (clinic name, doctor name, or treatments)
            city,        // City filter
            treatment,   // Treatment filter
            minRating,   // Minimum average rating
            lat,         // Latitude for geo proximity
            lng,         // Longitude for geo proximity
            radiusKm,    // Radius in km for geo proximity
            page = 1,
            limit = 12
        } = req.query;

        const cacheKey = `discovery:search:${q || ''}:${city || ''}:${treatment || ''}:${minRating || ''}:${lat || ''}:${lng || ''}:${radiusKm || ''}:${page}:${limit}`;

        const redis = getRedisClient();
        if (redis) {
            try {
                const cached = await redis.get(cacheKey);
                if (cached) {
                    return res.status(200).json(JSON.parse(cached));
                }
            } catch (err) {
                console.warn('Redis read error in searchClinics:', err.message);
            }
        }

        let useGeo = false;
        let latitude = null;
        let longitude = null;
        let radius = null;

        if (lat !== undefined && lng !== undefined) {
            latitude = parseFloat(lat);
            longitude = parseFloat(lng);
            if (!isNaN(latitude) && !isNaN(longitude)) {
                useGeo = true;
            }
        }

        if (radiusKm !== undefined) {
            radius = parseFloat(radiusKm);
        }

        // Validate coordinate bounds to prevent MongoDB aggregation crashes
        if (useGeo) {
            if (latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180) {
                console.warn(`Invalid search coordinates: lat=${latitude}, lng=${longitude}. Falling back to standard search.`);
                useGeo = false;
            }
        }

        const pipeline = [];

        // 1. Initial Proximity or Standard Match filter stage
        if (useGeo) {
            const geoNearStage = {
                $geoNear: {
                    near: {
                        type: 'Point',
                        coordinates: [longitude, latitude]
                    },
                    distanceField: 'distance',
                    spherical: true,
                    query: {
                        isActive: true,
                        isPubliclyListed: true
                    }
                }
            };

            if (radius && !isNaN(radius)) {
                geoNearStage.$geoNear.maxDistance = radius * 1000; // convert km to meters
            }

            // Apply filters inside geoNear query
            if (city) {
                geoNearStage.$geoNear.query['address.city'] = new RegExp(`^${city}$`, 'i');
            }
            if (treatment) {
                geoNearStage.$geoNear.query.treatments = treatment.toLowerCase();
            }
            if (minRating) {
                const ratingNum = Number(minRating);
                if (!isNaN(ratingNum)) {
                    geoNearStage.$geoNear.query['ratingsCache.averageRating'] = { $gte: ratingNum };
                }
            }

            pipeline.push(geoNearStage);

            // Convert distance field from meters to kilometers (rounded to 2 decimal places)
            pipeline.push({
                $addFields: {
                    distance: { $round: [{ $divide: ['$distance', 1000] }, 2] }
                }
            });
        } else {
            // Standard search filters match stage
            const matchQuery = {
                isActive: true,
                isPubliclyListed: true
            };

            if (city) {
                matchQuery['address.city'] = new RegExp(`^${city}$`, 'i');
            }
            if (treatment) {
                matchQuery.treatments = treatment.toLowerCase();
            }
            if (minRating) {
                const ratingNum = Number(minRating);
                if (!isNaN(ratingNum)) {
                    matchQuery['ratingsCache.averageRating'] = { $gte: ratingNum };
                }
            }

            pipeline.push({ $match: matchQuery });

            // Sort by average rating and creation date when not sorting by distance
            pipeline.push({
                $sort: {
                    'ratingsCache.averageRating': -1,
                    createdAt: -1
                }
            });
        }

        // 2. Lookup doctors (to enable search by doctor name)
        pipeline.push({
            $lookup: {
                from: 'users',
                let: { clinicId: '$_id' },
                pipeline: [
                    {
                        $match: {
                            $expr: {
                                $and: [
                                    { $eq: ['$clinicId', '$$clinicId'] },
                                    { $eq: ['$role', 'DOCTOR'] },
                                    { $eq: ['$status', 'ACTIVE'] }
                                ]
                            }
                        }
                    },
                    {
                        $project: {
                            username: 1
                        }
                    }
                ],
                as: 'doctors'
            }
        });

        // 3. Match search term q (Clinic Name, Doctor Name, or Treatments)
        if (q) {
            const escapedQ = q.replace(/[-\/\\^$*+?.()|[\]{}]/g, '\\$&'); // Escape regex special chars
            pipeline.push({
                $match: {
                    $or: [
                        { name: { $regex: escapedQ, $options: 'i' } },
                        { treatments: { $regex: escapedQ, $options: 'i' } },
                        { 'doctors.username': { $regex: escapedQ, $options: 'i' } }
                    ]
                }
            });
        }

        // 4. Project fields to exclude internal info and hide the joined doctors array
        const projectFields = {
            subscription: 0,
            usage: 0,
            settings: 0,
            owner: 0,
            doctors: 0
        };
        pipeline.push({ $project: projectFields });

        // 5. Paginate using facet
        const safePage  = Math.max(1, parseInt(page) || 1);
        const safeLimit = Math.min(50, Math.max(1, parseInt(limit) || 12));
        const skip = (safePage - 1) * safeLimit;

        pipeline.push({
            $facet: {
                metadata: [{ $count: 'total' }],
                data: [
                    { $skip: skip },
                    { $limit: safeLimit }
                ]
            }
        });

        // Execute aggregation
        const results = await Clinic.aggregate(pipeline);

        const clinics = results[0]?.data || [];
        const total = results[0]?.metadata[0]?.total || 0;

        const responseData = {
            success: true,
            data: {
                clinics,
                pagination: {
                    total,
                    page: safePage,
                    pages: Math.ceil(total / safeLimit)
                }
            }
        };

        if (redis) {
            try {
                await redis.set(cacheKey, JSON.stringify(responseData), { EX: 300 }); // Cache search for 5 minutes
            } catch (err) {
                console.warn('Redis write error in searchClinics:', err.message);
            }
        }

        res.status(200).json(responseData);

    } catch (error) {
        console.error('Search clinics error:', error);
        res.status(500).json({ success: false, message: 'Failed to search clinics' });
    }
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/discover/clinics/:slug
// Get full clinic profile + doctors
// ─────────────────────────────────────────────────────────────────────────────
export const getClinicBySlug = async (req, res) => {
    try {
        const { slug } = req.params;

        // Find the clinic
        const clinic = await Clinic.findOne({
            slug,
            isActive: true,
            isPubliclyListed: true
        }).select('-subscription -usage -owner');

        if (!clinic) {
            return res.status(404).json({
                success: false,
                message: 'Clinic not found or not publicly listed'
            });
        }

        // Fetch the active doctors for this clinic
        const doctors = await User.find({
            clinicId: clinic._id,
            role: 'DOCTOR',
            status: 'ACTIVE'
        }).select('username email phone role specialty isClinicOwner');

        res.status(200).json({
            success: true,
            data: {
                clinic,
                doctors
            }
        });

    } catch (error) {
        console.error('Get clinic error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch clinic details' });
    }
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/discover/clinics/:slug/reviews
// Get paginated reviews for a specific clinic
// ─────────────────────────────────────────────────────────────────────────────
export const getClinicReviews = async (req, res) => {
    try {
        const { slug } = req.params;
        const { page = 1, limit = 10 } = req.query;

        // Need the clinic ID first
        const clinic = await Clinic.findOne({ slug }).select('_id');
        if (!clinic) {
            return res.status(404).json({ success: false, message: 'Clinic not found' });
        }

        const safePage  = Math.max(1, parseInt(page) || 1);
        const safeLimit = Math.min(50, Math.max(1, parseInt(limit) || 10));
        const skip = (safePage - 1) * safeLimit;

        const reviews = await Review.find({ clinicId: clinic._id })
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(safeLimit)
            .select('-trackingSlug'); // Hide tracking slug for privacy

        const total = await Review.countDocuments({ clinicId: clinic._id });

        res.status(200).json({
            success: true,
            data: {
                reviews,
                pagination: {
                    total,
                    page: safePage,
                    pages: Math.ceil(total / safeLimit)
                }
            }
        });

    } catch (error) {
        console.error('Get clinic reviews error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch reviews' });
    }
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/discover/treatments
// Get list of distinct treatments offered by active clinics
// ─────────────────────────────────────────────────────────────────────────────
export const getDistinctTreatments = async (req, res) => {
    try {
        const redis = getRedisClient();
        if (redis) {
            try {
                const cached = await redis.get('discovery:treatments');
                if (cached) {
                    return res.status(200).json({
                        success: true,
                        data: JSON.parse(cached)
                    });
                }
            } catch (err) {
                console.warn('Redis read error in getDistinctTreatments:', err.message);
            }
        }

        const treatments = await Clinic.distinct('treatments', {
            isActive: true,
            isPubliclyListed: true
        });

        const sortedTreatments = treatments.sort();

        if (redis) {
            try {
                await redis.set('discovery:treatments', JSON.stringify(sortedTreatments), { EX: 86400 }); // 24 hours
            } catch (err) {
                console.warn('Redis write error in getDistinctTreatments:', err.message);
            }
        }

        res.status(200).json({
            success: true,
            data: sortedTreatments
        });

    } catch (error) {
        console.error('Get treatments error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch treatments' });
    }
};

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/discover/cities
// Get list of distinct cities where active clinics are located
// ─────────────────────────────────────────────────────────────────────────────
export const getDistinctCities = async (req, res) => {
    try {
        const redis = getRedisClient();
        if (redis) {
            try {
                const cached = await redis.get('discovery:cities');
                if (cached) {
                    return res.status(200).json({
                        success: true,
                        data: JSON.parse(cached)
                    });
                }
            } catch (err) {
                console.warn('Redis read error in getDistinctCities:', err.message);
            }
        }

        const cities = await Clinic.distinct('address.city', {
            isActive: true,
            isPubliclyListed: true
        });

        const sortedCities = cities.sort();

        if (redis) {
            try {
                await redis.set('discovery:cities', JSON.stringify(sortedCities), { EX: 86400 }); // 24 hours
            } catch (err) {
                console.warn('Redis write error in getDistinctCities:', err.message);
            }
        }

        res.status(200).json({
            success: true,
            data: sortedCities
        });

    } catch (error) {
        console.error('Get cities error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch cities' });
    }
};
