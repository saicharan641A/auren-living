import { asyncHandler } from "../../utils/asyncHandler.js";
import { searchCatalog } from "./search.service.js";
export const getSearchResults = asyncHandler(async (_req, res) => {
    const query = res.locals.validated?.query;
    const result = await searchCatalog(query);
    res.status(200).json({
        success: true,
        data: result,
    });
});
