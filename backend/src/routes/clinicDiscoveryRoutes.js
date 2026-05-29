import express from 'express';
import {
    searchClinics,
    getClinicBySlug,
    getClinicReviews,
    getDistinctTreatments,
    getDistinctCities
} from '../controllers/discovery/clinicDiscoveryController.js';

const router = express.Router();

// ─── Public Discovery Routes (No Auth Required) ──────────────────────────────

// Get lists for filter dropdowns
router.get('/treatments', getDistinctTreatments);
router.get('/cities', getDistinctCities);

// Search and list clinics
router.get('/clinics', searchClinics);

// Clinic details
router.get('/clinics/:slug', getClinicBySlug);
router.get('/clinics/:slug/reviews', getClinicReviews);

export default router;
