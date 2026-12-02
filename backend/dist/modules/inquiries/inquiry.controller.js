import { asyncHandler } from "../../utils/asyncHandler.js";
import { createInquiry } from "./inquiry.service.js";
export const submitInquiry = asyncHandler(async (req, res) => {
    const input = res.locals.validated?.body;
    const receipt = await createInquiry(input, {
        userId: req.user?.id,
        ip: req.ip,
    });
    res.status(201).json({
        success: true,
        data: receipt,
    });
});
