import express from "express";
import { getPlans, selectPlan } from "../controllers/subscription/subscriptionController.js";
import { verifyToken } from "../middlewares/auth.js";
import { getMyClinic } from '../controllers/subscription/subscriptionController.js';
const router = express.Router();

//Public-get all plans
router.get("/plans", getPlans);

//Protected-select a plan (requires authentication and clinic owner role)
router.post("/select", verifyToken, selectPlan);

//Protected-get my clinic (requires authentication and clinic owner role)
router.get("/my-clinic", verifyToken, getMyClinic);

export default router;
