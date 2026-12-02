import { asyncHandler } from "../../utils/asyncHandler.js";
import { subscribeToNewsletter } from "./newsletter.service.js";
export const subscribe = asyncHandler(async (_req, res) => {
    const input = res.locals.validated?.body;
    const result = await subscribeToNewsletter(input);
    res.status(result.isNew ? 201 : 200).json({
        success: true,
        message: result.isNew
            ? "You have been added to our private registry."
            : "You are already subscribed to our private registry.",
        data: result.subscription,
    });
});
