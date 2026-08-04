"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.providerApi = void 0;
const delay = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms));
// Calculate completion percentage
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
// Mock profile - partially completed
let currentProfile = {
    id: "provider_1",
    name: "نورة العتيبي",
    phone: "+966501234567",
    email: "nora@example.com",
    city: "الرياض",
    area: "الصحافة",
    address: null,
    bio: "خبيرة مكياج محترفة بخبرة 5 سنوات في مجال التجميل",
    profileImage: null,
    services: ["makeup", "hair"], // Keep for backward compatibility
    servicesWithDuration: [
        { id: "makeup", name: "مكياج", durationMinutes: 90 },
        { id: "hair", name: "شعر", durationMinutes: 120 },
    ],
    specialties: ["bridal"],
    experienceYears: 5,
    certifications: [],
    portfolioImages: [],
    workingHours: {},
    priceRange: {
        min: 200,
        max: 500,
    },
    socialMedia: {
        instagram: "@nora_makeup",
        tiktok: null,
        snapchat: null,
    },
    bankAccount: null,
    completionPercentage: 0,
    createdAt: new Date().toISOString(),
    updatedAt: new Date().toISOString(),
};
// Calculate initial completion
currentProfile.completionPercentage = calculateCompletion(currentProfile);
exports.providerApi = {
    async getProfile() {
        await delay();
        // Recalculate completion on each fetch
        currentProfile.completionPercentage = calculateCompletion(currentProfile);
        return { ...currentProfile };
    },
    async updateProfile(updates) {
        await delay();
        currentProfile = {
            ...currentProfile,
            ...updates,
            updatedAt: new Date().toISOString(),
        };
        currentProfile.completionPercentage = calculateCompletion(currentProfile);
        return { ...currentProfile };
    },
    async getCompletionPercentage() {
        await delay();
        return calculateCompletion(currentProfile);
    },
};
