import { asyncHandler } from "../../utils/asyncHandler.js";
import { calculateCheckoutQuote } from "./checkout.service.js";
export const quoteCheckout = asyncHandler(async (_req, res) => {
    const input = res.locals.validated?.body;
    const quote = await calculateCheckoutQuote(input);
    res.status(200).json({
        success: true,
        data: quote,
    });
});
