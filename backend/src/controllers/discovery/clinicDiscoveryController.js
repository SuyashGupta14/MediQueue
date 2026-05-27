import Clinic from '../../models/clinicModel.js';
import User from '../../models/userModel.js';
import Review from '../../models/reviewModel.js';

// ─────────────────────────────────────────────────────────────────────────────
// GET /api/discover/clinics
// Search clinics with filters
// ─────────────────────────────────────────────────────────────────────────────
export const searchClinics = async (req, res) => {
    try {
        const {
            q,           // Search query (name or city)
            city,        // Exact city filter
            treatment,   // Exact treatment filter
            minRating,   // Minimum average rating
            page = 1,
            limit = 12
        } = req.query;

        // Base query: only active and publicly listed clinics
        const query = {
            isActive: true,
            isPubliclyListed: true
        };

        // 1. Full text search on name or city
        if (q) {
            query.$text = { $search: q };
        }

        // 2. Exact city match
        if (city) {
            query['address.city'] = city;
        }

        // 3. Treatment match (case-insensitive via regex or exact match depending on how data is stored.
        // The model saves treatments lowercase).
        if (treatment) {
            query.treatments = treatment.toLowerCase();
        }

        // 4. Minimum rating
        if (minRating) {
            query['ratingsCache.averageRating'] = { $gte: Number(minRating) };
        }

        const safePage  = Math.max(1, parseInt(page) || 1);
        const safeLimit = Math.min(50, Math.max(1, parseInt(limit) || 12));
        const skip = (safePage - 1) * safeLimit;

        // Execute query
        // Sort by text search score if `q` is provided, otherwise by highest rating
        const sortOptions = q 
            ? { score: { $meta: 'textScore' } } 
            : { 'ratingsCache.averageRating': -1, createdAt: -1 };

        const clinics = await Clinic.find(query, q ? { score: { $meta: 'textScore' } } : {})
            .select('-subscription -usage -settings -owner') // Hide internal details
            .sort(sortOptions)
            .skip(skip)
            .limit(safeLimit);

        const total = await Clinic.countDocuments(query);

        res.status(200).json({
            success: true,
            data: {
                clinics,
                pagination: {
                    total,
                    page: safePage,
                    pages: Math.ceil(total / safeLimit)
                }
            }
        });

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
        const treatments = await Clinic.distinct('treatments', {
            isActive: true,
            isPubliclyListed: true
        });

        res.status(200).json({
            success: true,
            data: treatments.sort()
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
        const cities = await Clinic.distinct('address.city', {
            isActive: true,
            isPubliclyListed: true
        });

        res.status(200).json({
            success: true,
            data: cities.sort()
        });

    } catch (error) {
        console.error('Get cities error:', error);
        res.status(500).json({ success: false, message: 'Failed to fetch cities' });
    }
};
