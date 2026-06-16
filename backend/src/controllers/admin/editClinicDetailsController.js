import Clinic, { SUBSCRIPTION_TIERS, SUBSCRIPTION_STATUS } from '../../models/clinicModel.js';
import mongoose from 'mongoose';
import { clearDiscoveryCache } from '../../services/cache/discoveryCacheService.js';

/**
 * Edit Clinic Details
 * Admin can update clinic registration information:
 * - name, contact info (phone, email, website)
 * - address (street, city, state, country, pincode)
 * - subscription details (tier, status, limits)
 * - settings (consultation minutes, working days/hours)
 * - status (isActive, isVerified)
 */
export const editClinicDetails = async (req, res) => {
    try {
        const { clinicId } = req.params;
        const { 
            name, 
            contact, 
            address, 
            subscription,
            settings,
            isActive,
            isVerified
        } = req.body;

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

        // Update basic info
        if (name !== undefined) {
            clinic.name = name.trim();
        }

        // Update contact information
        if (contact) {
            if (contact.phone !== undefined) clinic.contact.phone = contact.phone;
            if (contact.email !== undefined) clinic.contact.email = contact.email;
            if (contact.website !== undefined) clinic.contact.website = contact.website;
        }

        // Update address
        if (address) {
            if (address.street !== undefined) clinic.address.street = address.street;
            if (address.city !== undefined) clinic.address.city = address.city;
            if (address.state !== undefined) clinic.address.state = address.state;
            if (address.country !== undefined) clinic.address.country = address.country;
            if (address.pincode !== undefined) clinic.address.pincode = address.pincode;
        }

        // Update subscription details
        if (subscription) {
            if (subscription.tier !== undefined) {
                if (!Object.values(SUBSCRIPTION_TIERS).includes(subscription.tier)) {
                    return res.status(400).json({
                        success: false,
                        message: `Invalid subscription tier. Must be one of: ${Object.values(SUBSCRIPTION_TIERS).join(', ')}`
                    });
                }
                clinic.subscription.tier = subscription.tier;
            }

            if (subscription.status !== undefined) {
                if (!Object.values(SUBSCRIPTION_STATUS).includes(subscription.status)) {
                    return res.status(400).json({
                        success: false,
                        message: `Invalid subscription status. Must be one of: ${Object.values(SUBSCRIPTION_STATUS).join(', ')}`
                    });
                }
                clinic.subscription.status = subscription.status;
            }

            if (subscription.startDate !== undefined) {
                clinic.subscription.startDate = new Date(subscription.startDate);
            }

            if (subscription.expiryDate !== undefined) {
                clinic.subscription.expiryDate = new Date(subscription.expiryDate);
            }

            // Update subscription limits
            if (subscription.limits) {
                if (subscription.limits.maxDoctors !== undefined) {
                    clinic.subscription.limits.maxDoctors = subscription.limits.maxDoctors;
                }
                if (subscription.limits.maxReceptionists !== undefined) {
                    clinic.subscription.limits.maxReceptionists = subscription.limits.maxReceptionists;
                }
                if (subscription.limits.maxTokensPerMonth !== undefined) {
                    clinic.subscription.limits.maxTokensPerMonth = subscription.limits.maxTokensPerMonth;
                }
            }
        }

        // Update settings
        if (settings) {
            if (settings.defaultConsultationMinutes !== undefined) {
                clinic.settings.defaultConsultationMinutes = settings.defaultConsultationMinutes;
            }
            if (settings.workingDays !== undefined && Array.isArray(settings.workingDays)) {
                clinic.settings.workingDays = settings.workingDays;
            }
            if (settings.workingHours) {
                if (settings.workingHours.start !== undefined) {
                    clinic.settings.workingHours.start = settings.workingHours.start;
                }
                if (settings.workingHours.end !== undefined) {
                    clinic.settings.workingHours.end = settings.workingHours.end;
                }
            }
        }

        // Update status flags
        if (isActive !== undefined) {
            clinic.isActive = isActive;
        }
        if (isVerified !== undefined) {
            clinic.isVerified = isVerified;
        }

        // Save changes
        await clinic.save();

        // Invalidate the discovery cache
        clearDiscoveryCache();

        // Populate owner info for response
        await clinic.populate('owner', 'username email phone');

        return res.status(200).json({
            success: true,
            message: 'Clinic details updated successfully',
            data: clinic
        });
    } catch (error) {
        console.error('Edit clinic details error:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to update clinic details',
            error: error.message
        });
    }
};
