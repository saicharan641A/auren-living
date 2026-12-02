export function serializeUser(doc) {
    return {
        id: doc._id.toString(),
        firstName: doc.firstName,
        lastName: doc.lastName,
        email: doc.email,
        ...(doc.phone ? { phone: doc.phone } : {}),
        ...(doc.studioName ? { studioName: doc.studioName } : {}),
        role: doc.role,
    };
}
