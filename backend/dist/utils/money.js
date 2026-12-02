import { ApiError } from "./apiError.js";
/**
 * Checks whether a value is a safe, non-negative integer representing paise.
 */
export function isValidPaise(value, options = {}) {
    const { allowZero = true } = options;
    if (typeof value !== "number" || !Number.isFinite(value) || !Number.isSafeInteger(value)) {
        return false;
    }
    return allowZero ? value >= 0 : value > 0;
}
/**
 * Validates and returns an integer paise amount, throwing ApiError on invalid input.
 */
export function assertValidPaise(value, options = {}) {
    const { allowZero = true, fieldName = "amountPaise" } = options;
    if (!isValidPaise(value, { allowZero })) {
        throw ApiError.badRequest(`${fieldName} must be a ${allowZero ? "non-negative" : "positive"} safe integer in paise`, "INVALID_MONEY_AMOUNT", { field: fieldName });
    }
    return value;
}
/**
 * Sums integer paise amounts without floating-point arithmetic.
 */
export function addPaise(...amounts) {
    let total = 0;
    for (const amount of amounts) {
        assertValidPaise(amount, { allowZero: true });
        total += amount;
    }
    return assertValidPaise(total, { allowZero: true, fieldName: "sumPaise" });
}
/**
 * Subtracts integer paise amounts, rejecting negative results unless explicitly allowed.
 */
export function subtractPaise(minuendPaise, subtrahendPaise, allowNegative = false) {
    assertValidPaise(minuendPaise, { allowZero: true, fieldName: "minuendPaise" });
    assertValidPaise(subtrahendPaise, { allowZero: true, fieldName: "subtrahendPaise" });
    const diff = minuendPaise - subtrahendPaise;
    if (!allowNegative && diff < 0) {
        throw ApiError.badRequest("Subtraction result cannot be negative", "INVALID_MONEY_AMOUNT");
    }
    if (!Number.isSafeInteger(diff)) {
        throw ApiError.badRequest("Money calculation exceeded safe integer range", "INVALID_MONEY_AMOUNT");
    }
    return diff;
}
/**
 * Multiplies an integer paise unit price by a non-negative integer quantity.
 */
export function multiplyPaise(unitPaise, quantity) {
    assertValidPaise(unitPaise, { allowZero: true, fieldName: "unitPaise" });
    if (!Number.isSafeInteger(quantity) || quantity < 0) {
        throw ApiError.badRequest("quantity must be a non-negative safe integer", "INVALID_QUANTITY");
    }
    const product = unitPaise * quantity;
    return assertValidPaise(product, { allowZero: true, fieldName: "lineTotalPaise" });
}
/**
 * Calculates a percentage in basis points (100 bps = 1%) from integer paise using integer math.
 */
export function calculateBpsPaise(amountPaise, rateBps) {
    assertValidPaise(amountPaise, { allowZero: true, fieldName: "amountPaise" });
    if (!Number.isSafeInteger(rateBps) || rateBps < 0) {
        throw ApiError.badRequest("rateBps must be a non-negative safe integer", "INVALID_RATE_BPS");
    }
    const result = Math.round((amountPaise * rateBps) / 10_000);
    return assertValidPaise(result, { allowZero: true, fieldName: "calculatedPaise" });
}
