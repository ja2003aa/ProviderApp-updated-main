"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.calculateCompletion = calculateCompletion;
/**
 * Calculate completion percentage for provider profile
 */
function calculateCompletion(profile) {
    const fields = [
        "name",
        "phone",
        "email",
        "city",
        "district",
        "address",
        "bio",
        "profileImage",
        "services",
        "specialties",
        "experienceYears",
        "certifications",
        "portfolioImages",
        "workingHours",
        "priceRange",
        "socialMedia",
        "bankAccount",
    ];
    let completed = 0;
    const weights = {
        name: 10,
        phone: 10,
        email: 5,
        city: 5,
        district: 3,
        address: 5,
        bio: 8,
        profileImage: 8,
        services: 10,
        specialties: 5,
        experienceYears: 3,
        certifications: 3,
        portfolioImages: 5,
        workingHours: 8,
        priceRange: 5,
        socialMedia: 3,
        bankAccount: 5,
    };
    fields.forEach((field) => {
        const weight = weights[field] || 1;
        let isComplete = false;
        switch (field) {
            case "name":
                isComplete = !!profile.name && profile.name.trim().length > 0;
                break;
            case "phone":
                isComplete = !!profile.phone && profile.phone.trim().length > 6;
                break;
            case "email":
                isComplete = !!profile.email && profile.email.includes("@");
                break;
            case "city":
                isComplete = !!profile.city && profile.city.trim().length > 0;
                break;
            case "district":
                isComplete = !!profile.district && profile.district.trim().length > 0;
                break;
            case "address":
                isComplete = !!profile.address && profile.address.trim().length > 0;
                break;
            case "bio":
                isComplete = !!profile.bio && profile.bio.trim().length > 20;
                break;
            case "profileImage":
                isComplete = !!profile.profileImage;
                break;
            case "services":
                isComplete = (!!profile.services && profile.services.length > 0) ||
                    (!!profile.servicesWithDuration && profile.servicesWithDuration.length > 0);
                break;
            case "specialties":
                isComplete = !!profile.specialties && profile.specialties.length > 0;
                break;
            case "experienceYears":
                isComplete = profile.experienceYears !== null && profile.experienceYears !== undefined;
                break;
            case "certifications":
                isComplete = !!profile.certifications && profile.certifications.length > 0;
                break;
            case "portfolioImages":
                isComplete = !!profile.portfolioImages && profile.portfolioImages.length >= 3;
                break;
            case "workingHours":
                isComplete = !!profile.workingHours && Object.keys(profile.workingHours).length > 0;
                break;
            case "priceRange":
                isComplete = !!profile.priceRange && (!!profile.priceRange.min || !!profile.priceRange.max);
                break;
            case "socialMedia":
                isComplete =
                    !!profile.socialMedia &&
                        (!!profile.socialMedia.instagram ||
                            !!profile.socialMedia.tiktok ||
                            !!profile.socialMedia.snapchat);
                break;
            case "bankAccount":
                isComplete =
                    !!profile.bankAccount &&
                        (!!profile.bankAccount.accountNumber || !!profile.bankAccount.iban);
                break;
        }
        if (isComplete) {
            completed += weight;
        }
    });
    const totalWeight = Object.values(weights).reduce((a, b) => a + b, 0);
    return Math.round((completed / totalWeight) * 100);
}
