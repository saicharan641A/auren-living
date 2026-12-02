export function serializeStoreConfig(config) {
    return {
        currency: "INR",
        isPricingApproved: config.isPricingApproved,
        tax: {
            isApproved: config.tax.isApproved,
            gstRateBps: config.tax.isApproved ? config.tax.gstRateBps : null,
            hsnDefault: config.tax.isApproved ? config.tax.hsnDefault : null,
            isTaxInclusive: config.tax.isTaxInclusive,
        },
        shipping: {
            isApproved: config.shipping.isApproved,
            tiers: {
                "white-glove": config.shipping.tiers["white-glove"],
                expedited: config.shipping.tiers.expedited,
                "studio-pickup": config.shipping.tiers["studio-pickup"],
            },
        },
        reservation: {
            isApproved: config.reservation.isApproved,
            durationMinutes: config.reservation.isApproved
                ? config.reservation.durationMinutes
                : null,
        },
        cod: {
            isApproved: config.cod.isApproved,
            isEnabled: config.cod.isApproved && config.cod.isEnabled,
            maxOrderTotalPaise: config.cod.isApproved ? config.cod.maxOrderTotalPaise : null,
        },
    };
}
