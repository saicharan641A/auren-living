import { asyncHandler } from "../../utils/asyncHandler.js";
import { listPublicCategories } from "./category.service.js";
export const getCategories = asyncHandler(async (_req, res) => {
    const query = (res.locals.validated?.query || {});
    const categories = await listPublicCategories(query);
    res.status(200).json({
        success: true,
        data: { categories },
    });
});
