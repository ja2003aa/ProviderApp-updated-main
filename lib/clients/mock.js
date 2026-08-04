"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.clientsApi = void 0;
const lifecycle_1 = require("./lifecycle");
const mock_1 = require("../auth/mock");
const delay = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms));
const seedClients = [
    {
        id: "c1",
        name: "ليان الحربي",
        phone: "+966500000111",
        city: "الرياض",
        district: "الصحافة",
        tags: ["vip", "loyal"],
        notes: [
            {
                id: "n1",
                author: "نورة",
                content: "تفضّل لون أشقر دافئ بدرجة 8/1 وتحب المواعيد الصباحية.",
                createdAt: "2024-08-10T09:15:00Z",
            },
        ],
        allergies: ["PPD"],
        preferences: ["قهوة تركية بلا سكر", "موسيقى هادئة"],
        lastVisit: {
            id: "v1",
            date: "2025-02-18T10:00:00Z",
            service: "تلوين جذور + علاج تغذية",
            staff: "أروى",
            total: 480,
        },
        visitHistory: [
            {
                id: "v1",
                date: "2025-02-18T10:00:00Z",
                service: "تلوين جذور + علاج تغذية",
                staff: "أروى",
                total: 480,
            },
            {
                id: "v0",
                date: "2025-01-02T11:30:00Z",
                service: "جلسة علاج بروتين",
                staff: "أروى",
                total: 620,
            },
            {
                id: "v-1",
                date: "2024-11-22T09:45:00Z",
                service: "قص وصبغة",
                staff: "رهام",
                total: 540,
            },
        ],
        upcomingAppointment: {
            id: "a1",
            service: "تصفيف وحفل",
            staff: "رهام",
            scheduledFor: "2025-03-05T15:30:00Z",
            status: "confirmed",
        },
        loyaltyPoints: 920,
        totalVisits: 14,
        averageTicket: 520,
        createdAt: "2023-06-12T08:00:00Z",
        birthDate: "1992-03-21",
        employeeId: null,
        isBlocked: false,
        blockedBy: null,
        blockedAt: null,
    },
    {
        id: "c2",
        name: "مها الشهري",
        phone: "+966512345678",
        city: "جدة",
        tags: ["new"],
        notes: [
            {
                id: "n2",
                author: "سارة",
                content: "تحب ألوان النود وتفضّل جلسة مختصرة لا تتجاوز ساعة.",
                createdAt: "2025-01-11T12:20:00Z",
            },
        ],
        allergies: [],
        preferences: ["مقعد في الزاوية"],
        lastVisit: {
            id: "v2",
            date: "2025-01-25T13:00:00Z",
            service: "جِل أظافر مع تصميم فرنسي",
            staff: "دارين",
            total: 240,
        },
        visitHistory: [
            {
                id: "v2",
                date: "2025-01-25T13:00:00Z",
                service: "جِل أظافر مع تصميم فرنسي",
                staff: "دارين",
                total: 240,
            },
            {
                id: "v2-1",
                date: "2024-12-18T17:30:00Z",
                service: "تنظيف عميق للأظافر",
                staff: "دارين",
                total: 180,
            },
            {
                id: "v2-2",
                date: "2024-11-03T16:45:00Z",
                service: "منيكير مع مساج يدين",
                staff: "دانية",
                total: 160,
            },
        ],
        upcomingAppointment: null,
        loyaltyPoints: 120,
        totalVisits: 3,
        averageTicket: 260,
        createdAt: "2024-11-03T14:30:00Z",
        birthDate: null,
        employeeId: null,
        isBlocked: false,
        blockedBy: null,
        blockedAt: null,
    },
    {
        id: "c3",
        name: "سندس الهاجري",
        phone: "+966555874412",
        city: "الخبر",
        district: "العقربية",
        tags: ["vip"],
        notes: [
            {
                id: "n3",
                author: "مشاعل",
                content: "تم تجهيز فورمولا المكياج الخاصة لحفل زفافها - درجة البشرة متوسطة محايدة.",
                createdAt: "2024-09-01T18:45:00Z",
            },
            {
                id: "n4",
                author: "مشاعل",
                content: "حساسية خفيفة من اللاتكس - نستخدم إسفنجة خالية من اللاتكس.",
                createdAt: "2024-12-20T16:05:00Z",
            },
        ],
        allergies: ["Latex"],
        preferences: ["غرفة خاصة", "إضاءة دافئة"],
        lastVisit: {
            id: "v3",
            date: "2025-02-22T17:00:00Z",
            service: "بروفة مكياج + تسريحة عروس",
            staff: "مشاعل",
            total: 890,
        },
        visitHistory: [
            {
                id: "v3",
                date: "2025-02-22T17:00:00Z",
                service: "بروفة مكياج + تسريحة عروس",
                staff: "مشاعل",
                total: 890,
            },
            {
                id: "v3-1",
                date: "2025-01-10T15:00:00Z",
                service: "جلسة استشارة مكياج",
                staff: "مشاعل",
                total: 300,
            },
            {
                id: "v3-2",
                date: "2024-10-05T18:30:00Z",
                service: "مكياج سهرة",
                staff: "مشاعل",
                total: 450,
            },
        ],
        upcomingAppointment: {
            id: "a2",
            service: "إطلالة يوم الزفاف",
            staff: "مشاعل",
            scheduledFor: "2025-03-18T14:00:00Z",
            status: "pending",
        },
        loyaltyPoints: 1560,
        totalVisits: 6,
        averageTicket: 780,
        createdAt: "2023-02-01T11:00:00Z",
        birthDate: "1990-07-09",
        employeeId: null,
        isBlocked: false,
        blockedBy: null,
        blockedAt: null,
    },
];
const clients = new Map(seedClients.map((client) => [client.id, client]));
exports.clientsApi = {
    async listClients(query = {}) {
        await delay();
        const { query: search = "", tag = "all" } = query;
        const normalized = search.trim().toLowerCase();
        let results = Array.from(clients.values());
        // Filter by employeeId for experts (only show their own clients)
        // Admin can see all clients (including seed clients without employeeId)
        const currentUser = mock_1.authApi.getCurrentUser();
        // Always show seed clients (those without employeeId) - they are demo data
        const seedClientsList = results.filter((client) => client.employeeId === null || client.employeeId === undefined);
        const otherClients = results.filter((client) => client.employeeId !== null && client.employeeId !== undefined);
        if (currentUser.role === "expert" && currentUser.employeeId) {
            // Experts see their own clients + seed clients (for demo purposes)
            const expertClients = otherClients.filter((client) => client.employeeId === currentUser.employeeId);
            results = [...seedClientsList, ...expertClients];
        }
        else {
            // Admin or other roles see all clients (seed clients + all others)
            results = [...seedClientsList, ...otherClients];
        }
        // Compute lifecycle stage and loyalty tags
        results = results.map((client) => {
            const stage = (0, lifecycle_1.computeLifecycleStage)(client);
            const loyaltyTag = (0, lifecycle_1.computeLoyaltyTag)(client);
            const loyaltyTags = client.tags.filter((t) => t === "vip" || t === "loyal");
            if (loyaltyTag && !loyaltyTags.includes(loyaltyTag)) {
                loyaltyTags.push(loyaltyTag);
            }
            return {
                ...client,
                lifecycleStage: stage,
                tags: loyaltyTags,
            };
        });
        if (tag !== "all") {
            if (tag === "new" || tag === "active" || tag === "at_risk" || tag === "dormant") {
                results = results.filter((client) => client.lifecycleStage === tag);
            }
            else {
                results = results.filter((client) => client.tags.includes(tag));
            }
        }
        if (normalized.length > 0) {
            results = results.filter((client) => {
                const haystack = [
                    client.name,
                    client.phone,
                    client.city ?? "",
                    client.district ?? "",
                    client.tags.join(" "),
                    client.notes.map((n) => n.content).join(" "),
                ]
                    .join(" ")
                    .toLowerCase();
                return haystack.includes(normalized);
            });
        }
        results.sort((a, b) => a.name.localeCompare(b.name, "ar"));
        return results;
    },
    async getClient(id) {
        await delay();
        const client = clients.get(id);
        if (!client)
            throw new Error("العميل غير موجود");
        const stage = (0, lifecycle_1.computeLifecycleStage)(client);
        const loyaltyTag = (0, lifecycle_1.computeLoyaltyTag)(client);
        const loyaltyTags = client.tags.filter((t) => t === "vip" || t === "loyal");
        if (loyaltyTag && !loyaltyTags.includes(loyaltyTag)) {
            loyaltyTags.push(loyaltyTag);
        }
        return {
            ...client,
            lifecycleStage: stage,
            tags: loyaltyTags,
        };
    },
};
