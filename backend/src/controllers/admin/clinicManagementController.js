import Clinic from '../../models/clinicModel.js';
import mongoose from 'mongoose';
import { clearDiscoveryCache } from '../../services/cache/discoveryCacheService.js';

/**
 * Get Simple Clinic Details
 * Returns just the clinic data (no analytics, no doctors list)
 */
export const getClinicDetails = async (req, res) => {
    try {
        const { clinicId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(clinicId)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid clinicId'
            });
        }

        const clinic = await Clinic.findById(clinicId)
            .populate('owner', 'username email phone role')
            .lean();

        if (!clinic) {
            return res.status(404).json({
                success: false,
                message: 'Clinic not found'
            });
        }

        return res.status(200).json({
            success: true,
            message: 'Clinic details fetched successfully',
            data: clinic
        });
    } catch (error) {
        console.error('Get clinic details error:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to fetch clinic details'
        });
    }
};

/**
 * Suspend Clinic
 * Marks clinic as inactive
 */
export const suspendClinic = async (req, res) => {
    try {
        const { clinicId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(clinicId)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid clinicId'
            });
        }

        const clinic = await Clinic.findById(clinicId);

        if (!clinic) {
            return res.status(404).json({
                success: false,
                message: 'Clinic not found'
            });
        }

        clinic.isActive = false;
        await clinic.save();

        // Invalidate discovery cache
        clearDiscoveryCache();

        return res.status(200).json({
            success: true,
            message: 'Clinic suspended successfully',
            data: clinic
        });
    } catch (error) {
        console.error('Suspend clinic error:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to suspend clinic'
        });
    }
};

/**
 * Remove Clinic
 * Soft delete - marks clinic as inactive and clears subscription
 */
export const removeClinic = async (req, res) => {
    try {
        const { clinicId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(clinicId)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid clinicId'
            });
        }

        const clinic = await Clinic.findById(clinicId);

        if (!clinic) {
            return res.status(404).json({
                success: false,
                message: 'Clinic not found'
            });
        }

        // Soft delete - mark as inactive and expire subscription
        clinic.isActive = false;
        clinic.subscription.status = 'CANCELLED';
        clinic.subscription.expiryDate = new Date();
        await clinic.save();

        // Invalidate discovery cache
        clearDiscoveryCache();

        return res.status(200).json({
            success: true,
            message: 'Clinic removed successfully',
            data: clinic
        });
    } catch (error) {
        console.error('Remove clinic error:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to remove clinic'
        });
    }
};

/**
 * Activate Clinic (revert suspension)
 */
export const activateClinic = async (req, res) => {
    try {
        const { clinicId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(clinicId)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid clinicId'
            });
        }

        const clinic = await Clinic.findById(clinicId);

        if (!clinic) {
            return res.status(404).json({
                success: false,
                message: 'Clinic not found'
            });
        }

        clinic.isActive = true;
        await clinic.save();

        // Invalidate discovery cache
        clearDiscoveryCache();

        return res.status(200).json({
            success: true,
            message: 'Clinic activated successfully',
            data: clinic
        });
    } catch (error) {
        console.error('Activate clinic error:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to activate clinic'
        });
    }
};
