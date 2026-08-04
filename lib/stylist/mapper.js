"use strict";
/**
 * Mapper between ProviderProfile (admin app) and StylistDocument (Firestore)
 */
Object.defineProperty(exports, "__esModule", { value: true });
exports.providerProfileToStylist = providerProfileToStylist;
exports.stylistToProviderProfile = stylistToProviderProfile;
exports.providerWorkingHoursToStylistWorkingHours = providerWorkingHoursToStylistWorkingHours;
/**
 * Convert ProviderProfile to StylistDocument for Firestore
 */
function providerProfileToStylist(profile, authUserId) {
    const stylist = {
        id: profile.id,
        name: profile.name,
        city: profile.city || '',
        area: profile.area || profile.district || undefined,
        email: profile.email || undefined,
        phone: profile.phone || undefined,
        bio: profile.bio || undefined,
        image: profile.image || profile.profileImage || undefined,
        logo: profile.logo || profile.profileImage || undefined,
        serviceType: profile.serviceType || 'both',
        category: profile.specialties?.[0] || undefined, // Use first specialty as category
        userId: authUserId || profile.id,
        authUserId: authUserId || profile.id,
        rating: 0,
        reviews: 0,
        ratePerKm: profile.deliveryFee !== undefined && profile.deliveryFee !== null ? profile.deliveryFee : undefined, // Map deliveryFee to ratePerKm
        prepaymentOnly: profile.prepaymentOnly !== undefined && profile.prepaymentOnly !== null ? profile.prepaymentOnly : undefined,
        depositMode: profile.depositMode ?? undefined,
        depositPercent: profile.depositPercent !== undefined && profile.depositPercent !== null ? profile.depositPercent : undefined,
        depositFixedAmount: profile.depositFixedAmount !== undefined && profile.depositFixedAmount !== null
            ? profile.depositFixedAmount
            : undefined,
        depositPerServiceAmount: profile.depositPerServiceAmount !== undefined && profile.depositPerServiceAmount !== null
            ? profile.depositPerServiceAmount
            : undefined,
        bufferTimeMinutes: profile.bufferTimeMinutes !== undefined && profile.bufferTimeMinutes !== null ? profile.bufferTimeMinutes : undefined,
        coords: profile.coords !== undefined && profile.coords !== null ? {
            latitude: profile.coords.latitude,
            longitude: profile.coords.longitude,
        } : undefined,
        maxBookingPeriodType: profile.maxBookingPeriodType !== undefined && profile.maxBookingPeriodType !== null ? profile.maxBookingPeriodType : undefined,
        maxBookingMonths: profile.maxBookingMonths !== undefined && profile.maxBookingMonths !== null ? profile.maxBookingMonths : undefined,
        maxBookingDate: profile.maxBookingDate !== undefined && profile.maxBookingDate !== null ? profile.maxBookingDate : undefined,
        minBookingNoticeType: profile.minBookingNoticeType !== undefined && profile.minBookingNoticeType !== null ? profile.minBookingNoticeType : undefined,
        minBookingNoticeValue: profile.minBookingNoticeValue !== undefined && profile.minBookingNoticeValue !== null ? profile.minBookingNoticeValue : undefined,
        bookingAdvanceMonths: undefined,
        team: profile.team ? profile.team.map(member => ({
            id: member.id,
            name: member.name,
            role: member.role,
            employeeRole: member.employeeRole || undefined,
            photo: member.photo || undefined,
            scheduleTemplate: member.scheduleTemplate || undefined,
            serviceTags: member.serviceTags || undefined,
            offPeriods: (member.offPeriods && member.offPeriods.length > 0) ? member.offPeriods : undefined,
            inviteCredentials: member.inviteCredentials || undefined,
        })) : undefined,
        isFreelancer: profile.isFreelancer !== undefined && profile.isFreelancer !== null ? profile.isFreelancer : undefined,
    };
    return stylist;
}
/**
 * Convert StylistDocument from Firestore to ProviderProfile
 */
function stylistToProviderProfile(stylist) {
    const profile = {
        id: stylist.id,
        name: stylist.name,
        phone: stylist.phone || '',
        email: stylist.email || null,
        city: stylist.city || null,
        district: stylist.area || null, // backward compatibility
        area: stylist.area || null,
        serviceType: stylist.serviceType || null,
        deliveryFee: stylist.ratePerKm !== undefined && stylist.ratePerKm !== null ? stylist.ratePerKm : null, // Map ratePerKm back to deliveryFee
        prepaymentOnly: stylist.prepaymentOnly !== undefined ? stylist.prepaymentOnly : null,
        depositMode: stylist.depositMode ?? null,
        depositPercent: stylist.depositPercent !== undefined && stylist.depositPercent !== null ? stylist.depositPercent : null,
        depositFixedAmount: stylist.depositFixedAmount !== undefined && stylist.depositFixedAmount !== null
            ? stylist.depositFixedAmount
            : null,
        depositPerServiceAmount: stylist.depositPerServiceAmount !== undefined && stylist.depositPerServiceAmount !== null
            ? stylist.depositPerServiceAmount
            : null,
        bufferTimeMinutes: stylist.bufferTimeMinutes !== undefined && stylist.bufferTimeMinutes !== null ? stylist.bufferTimeMinutes : null,
        maxBookingPeriodType: stylist.maxBookingPeriodType !== undefined && stylist.maxBookingPeriodType !== null ? stylist.maxBookingPeriodType : null,
        maxBookingMonths: stylist.maxBookingMonths !== undefined && stylist.maxBookingMonths !== null ? stylist.maxBookingMonths : null,
        maxBookingDate: stylist.maxBookingDate !== undefined && stylist.maxBookingDate !== null ? stylist.maxBookingDate : null,
        minBookingNoticeType: stylist.minBookingNoticeType !== undefined && stylist.minBookingNoticeType !== null ? stylist.minBookingNoticeType : null,
        minBookingNoticeValue: stylist.minBookingNoticeValue !== undefined && stylist.minBookingNoticeValue !== null ? stylist.minBookingNoticeValue : null,
        coords: stylist.coords !== undefined && stylist.coords !== null ? {
            latitude: stylist.coords.latitude,
            longitude: stylist.coords.longitude,
        } : null,
        address: null, // Not in stylist schema
        bio: stylist.bio || null,
        profileImage: stylist.image || stylist.logo || null, // Legacy field
        logo: stylist.logo || null,
        image: stylist.image || null,
        services: [], // Services are in subcollection
        servicesWithDuration: [], // Will be loaded separately from subcollection
        specialties: stylist.category ? [stylist.category] : [],
        experienceYears: null,
        certifications: [],
        portfolioImages: [],
        workingHours: stylistWorkingHoursToProviderWorkingHours(stylist.workingHours),
        priceRange: {
            min: null,
            max: null,
        },
        socialMedia: {
            instagram: stylist.contact?.instagramUrl || null,
            tiktok: null,
            snapchat: null,
        },
        contact: stylist.contact ? {
            instagramUrl: stylist.contact.instagramUrl || null,
            whatsappNumber: stylist.contact.whatsappNumber || null,
        } : undefined,
        team: stylist.team ? stylist.team.map(member => ({
            id: member.id,
            name: member.name,
            role: member.role,
            employeeRole: member.employeeRole || undefined,
            photo: member.photo || null,
            scheduleTemplate: member.scheduleTemplate || undefined,
            serviceTags: member.serviceTags || undefined,
            offPeriods: member.offPeriods || undefined,
            inviteCredentials: member.inviteCredentials || undefined,
        })) : undefined,
        isFreelancer: stylist.isFreelancer !== undefined ? stylist.isFreelancer : null,
        bankAccount: null,
        completionPercentage: 0, // Will be calculated
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
    };
    return profile;
}
/**
 * Convert stylist workingHours array to provider workingHours object
 */
function stylistWorkingHoursToProviderWorkingHours(workingHours) {
    if (!workingHours || workingHours.length === 0) {
        return {};
    }
    const dayMap = {
        0: 'sunday',
        1: 'monday',
        2: 'tuesday',
        3: 'wednesday',
        4: 'thursday',
        5: 'friday',
        6: 'saturday',
    };
    const result = {};
    workingHours.forEach((hour) => {
        const dayKey = dayMap[hour.dayKey];
        if (dayKey) {
            // Convert Arabic time format to 24-hour format
            const start = convertArabicTimeTo24Hour(hour.open);
            const end = convertArabicTimeTo24Hour(hour.close);
            result[dayKey] = {
                start: start || '09:00',
                end: end || '18:00',
                available: true,
            };
        }
    });
    return result;
}
/**
 * Convert Arabic time format ("9:00 ص") to 24-hour format ("09:00")
 */
function convertArabicTimeTo24Hour(timeStr) {
    if (!timeStr)
        return '';
    // Remove Arabic characters and extract time
    const cleaned = timeStr.replace(/[صم]/g, '').trim();
    const [hours, minutes] = cleaned.split(':');
    if (!hours || !minutes)
        return '';
    let hour = parseInt(hours, 10);
    const minute = minutes.trim();
    // Determine if PM (م) - assume PM if hour is less than 12 and contains م
    if (timeStr.includes('م') && hour < 12) {
        hour += 12;
    }
    return `${hour.toString().padStart(2, '0')}:${minute}`;
}
/**
 * Convert provider workingHours object to stylist workingHours array
 */
function providerWorkingHoursToStylistWorkingHours(workingHours) {
    const dayMap = {
        sunday: { key: 0, label: 'الأحد' },
        monday: { key: 1, label: 'الاثنين' },
        tuesday: { key: 2, label: 'الثلاثاء' },
        wednesday: { key: 3, label: 'الأربعاء' },
        thursday: { key: 4, label: 'الخميس' },
        friday: { key: 5, label: 'الجمعة' },
        saturday: { key: 6, label: 'السبت' },
    };
    const result = [];
    Object.entries(workingHours).forEach(([day, hours]) => {
        const dayInfo = dayMap[day];
        if (dayInfo && hours.available) {
            result.push({
                dayKey: dayInfo.key,
                label: dayInfo.label,
                open: convert24HourToArabicTime(hours.start),
                close: convert24HourToArabicTime(hours.end),
            });
        }
    });
    return result;
}
/**
 * Convert 24-hour format ("09:00") to Arabic time format ("9:00 ص")
 */
function convert24HourToArabicTime(timeStr) {
    if (!timeStr)
        return '9:00 ص';
    const [hours, minutes] = timeStr.split(':');
    if (!hours || !minutes)
        return '9:00 ص';
    let hour = parseInt(hours, 10);
    const minute = minutes;
    const period = hour >= 12 ? 'م' : 'ص';
    if (hour > 12)
        hour -= 12;
    if (hour === 0)
        hour = 12;
    return `${hour}:${minute} ${period}`;
}
