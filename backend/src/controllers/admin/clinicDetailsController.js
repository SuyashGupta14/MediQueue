import mongoose from 'mongoose';
import Clinic from '../../models/clinicModel.js';
import User from '../../models/userModel.js';
import Token from '../../models/tokenModel.js';
import { ROLES } from '../../utils/roles.js';

const toDayStart = (date) => {
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    return d;
};

const formatDate = (date) => {
    return date.toISOString().slice(0, 10);
};

const buildContinuousSeries = (startDate, endDate, rows) => {
    const map = new Map(rows.map((row) => [row.date, row.count]));
    const series = [];

    const cursor = new Date(startDate);
    while (cursor <= endDate) {
        const key = formatDate(cursor);
        series.push({
            date: key,
            patients: map.get(key) || 0
        });
        cursor.setDate(cursor.getDate() + 1);
    }

    return series;
};

/**
 * Admin Clinic Details
 * Returns:
 * - clinic core details
 * - doctors list in clinic
 * - patient trend data for past week and past month
 */
export const getClinicDetailsForAdmin = async (req, res) => {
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

        const doctors = await User.find({
            clinicId,
            role: { $in: [ROLES.DOCTOR, ROLES.CLINIC_OWNER] }
        })
            .select('username email phone specialty status isClinicOwner averageConsultationMinutes totalConsultations createdAt')
            .sort({ createdAt: -1 })
            .lean();

        const today = toDayStart(new Date());
        const weekStart = new Date(today);
        weekStart.setDate(weekStart.getDate() - 6);

        const monthStart = new Date(today);
        monthStart.setDate(monthStart.getDate() - 29);

        const [
            totalPatientsWithAccount,
            weeklyRaw,
            monthlyRaw
        ] = await Promise.all([
            User.countDocuments({
                clinicId,
                role: ROLES.PATIENT
            }),
            Token.aggregate([
                {
                    $match: {
                        clinicId: new mongoose.Types.ObjectId(clinicId),
                        tokenDate: { $gte: weekStart, $lte: today }
                    }
                },
                {
                    $addFields: {
                        dateKey: {
                            $dateToString: {
                                format: '%Y-%m-%d',
                                date: '$tokenDate'
                            }
                        },
                        patientKey: {
                            $ifNull: [
                                { $toString: '$patientId' },
                                {
                                    $ifNull: [
                                        '$patientInfo.phone',
                                        { $toString: '$_id' }
                                    ]
                                }
                            ]
                        }
                    }
                },
                {
                    $group: {
                        _id: {
                            date: '$dateKey',
                            patient: '$patientKey'
                        }
                    }
                },
                {
                    $group: {
                        _id: '$_id.date',
                        count: { $sum: 1 }
                    }
                },
                {
                    $project: {
                        _id: 0,
                        date: '$_id',
                        count: 1
                    }
                },
                { $sort: { date: 1 } }
            ]),
            Token.aggregate([
                {
                    $match: {
                        clinicId: new mongoose.Types.ObjectId(clinicId),
                        tokenDate: { $gte: monthStart, $lte: today }
                    }
                },
                {
                    $addFields: {
                        dateKey: {
                            $dateToString: {
                                format: '%Y-%m-%d',
                                date: '$tokenDate'
                            }
                        },
                        patientKey: {
                            $ifNull: [
                                { $toString: '$patientId' },
                                {
                                    $ifNull: [
                                        '$patientInfo.phone',
                                        { $toString: '$_id' }
                                    ]
                                }
                            ]
                        }
                    }
                },
                {
                    $group: {
                        _id: {
                            date: '$dateKey',
                            patient: '$patientKey'
                        }
                    }
                },
                {
                    $group: {
                        _id: '$_id.date',
                        count: { $sum: 1 }
                    }
                },
                {
                    $project: {
                        _id: 0,
                        date: '$_id',
                        count: 1
                    }
                },
                { $sort: { date: 1 } }
            ])
        ]);

        const weeklySeries = buildContinuousSeries(weekStart, today, weeklyRaw);
        const monthlySeries = buildContinuousSeries(monthStart, today, monthlyRaw);

        const totalPatientsLastWeek = weeklySeries.reduce((sum, row) => sum + row.patients, 0);
        const totalPatientsLastMonth = monthlySeries.reduce((sum, row) => sum + row.patients, 0);

        const now = new Date();
        const displayUsage = { ...clinic.usage };
        if (displayUsage && displayUsage.lastResetDate) {
            const lastReset = new Date(displayUsage.lastResetDate);
            if (now.getMonth() !== lastReset.getMonth() || now.getFullYear() !== lastReset.getFullYear()) {
                displayUsage.tokensThisMonth = 0;
            }
        }

        return res.status(200).json({
            success: true,
            message: 'Clinic details fetched successfully',
            data: {
                clinic: {
                    _id: clinic._id,
                    name: clinic.name,
                    slug: clinic.slug,
                    owner: clinic.owner,
                    contact: clinic.contact,
                    address: clinic.address,
                    subscription: clinic.subscription,
                    usage: displayUsage,
                    isActive: clinic.isActive,
                    isVerified: clinic.isVerified,
                    createdAt: clinic.createdAt,
                    updatedAt: clinic.updatedAt
                },
                doctors: {
                    total: doctors.length,
                    items: doctors
                },
                patients: {
                    totalRegisteredInClinic: totalPatientsWithAccount,
                    totalLastWeek: totalPatientsLastWeek,
                    totalLastMonth: totalPatientsLastMonth,
                    graph: {
                        pastWeek: weeklySeries,
                        pastMonth: monthlySeries
                    }
                }
            }
        });
    } catch (error) {
        console.error('Admin clinic details error:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to fetch clinic details'
        });
    }
};
