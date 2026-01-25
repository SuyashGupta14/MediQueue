import Clinic from "../../models/clinicModel.js";
const PLANS = {
    FREE_TRIAL: {
        id: 'FREE_TRIAL',
        name: 'Free Trial',
        price: 0,
        durationDays: 14,
        limits: { maxDoctors: 1, maxReceptionists: 1, maxTokensPerMonth: 50 }
    },
    BASIC: {
        id: 'BASIC',
        name: 'Basic',
        price: 999,
        durationDays: 30,
        limits: { maxDoctors: 3, maxReceptionists: 3, maxTokensPerMonth: 200 }
    },
    PREMIUM: {
        id: 'PREMIUM',
        name: 'Premium',
        price: 1999,
        durationDays: 30,
        limits: { maxDoctors: -1, maxReceptionists: -1, maxTokensPerMonth: -1 }
    }
};

export const getPlans = async (req, res) => {
    res.json({
        success: true,
        plans: Object.values(PLANS)
    });
};

export const selectPlan = async (req, res) => {
    try {
        const { planId } = req.body;
        const userId = req.user.id;
        const plan = PLANS[planId];
        if (!plan) {
            return res.status(400).json({
                success: false,
                message: "Invalid plan"
            })
        }
        const clinic = await Clinic.findOne({ owner: userId });
        if (!clinic) {
            return res.status(404).json({
                success: false,
                message: "Clinic not found"
            })
        }
        const startDate = new Date();
        const expiryDate = new Date(startDate.getTime() + plan.durationDays * 24 * 60 * 60 * 1000);
        clinic.subscription = {
            tier: planId,
            status: 'ACTIVE',
            startDate,
            expiryDate,
            limits: plan.limits
        };
        await clinic.save();

        res.json({
            success: true,
            message: "Plan activated",
            subscription: clinic.subscription
        })
    }
    catch (error) {
        console.log(error);
        res.status(500).json({
            success: false,
            message: error.message
        });
    }
};

export const getMyClinic = async (req, res) => {
    try {
        const userId = req.user.id;
        const clinic = await Clinic.findOne({ owner: userId });

        if (!clinic) {
            return res.status(404).json({ success: false, message: 'Clinic not found' });
        }

        res.json({ success: true, clinic });
    } catch (error) {
        res.status(500).json({ success: false, message: error.message });
    }
};