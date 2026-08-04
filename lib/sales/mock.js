"use strict";
Object.defineProperty(exports, "__esModule", { value: true });
exports.salesApi = void 0;
const orderItemFinalPrice_1 = require("../constants/orderItemFinalPrice");
const mock_1 = require("../calendar/mock");
const mock_2 = require("../auth/mock");
const delay = (ms = 250) => new Promise((resolve) => setTimeout(resolve, ms));
// Sample employees for employee names
const sampleEmployees = {
    "1": "فاطمة أحمد",
    "2": "مريم علي",
    "3": "نورا محمد",
    "4": "سارة خالد",
};
// Sample clients for default sales
const sampleClients = [
    "سارة أحمد",
    "فاطمة محمد",
    "نورا العتيبي",
    "مريم السالم",
    "لينا القحطاني",
    "هند الشمري",
    "ريم الدوسري",
    "سندس الهاجري",
    "أمل الزهراني",
    "نادية الحربي",
];
// Sample services
const sampleServices = [
    { name: "مكياج العروس", price: 450 },
    { name: "مكياج مساء", price: 280 },
    { name: "مكياج يومي", price: 150 },
    { name: "تصفيف الشعر", price: 200 },
    { name: "قص وتصفيف", price: 180 },
    { name: "صبغة شعر", price: 350 },
    { name: "مناكير", price: 80 },
    { name: "بيديكير", price: 100 },
    { name: "مكياج + شعر", price: 500 },
    { name: "علاج بشرة", price: 250 },
];
// Helper to create a date in the past
const createPastDate = (daysAgo, hours = 10) => {
    const date = new Date();
    date.setDate(date.getDate() - daysAgo);
    date.setHours(hours, 0, 0, 0);
    date.setMinutes(0, 0);
    return date;
};
// Default sample sales (similar to default appointments)
const createDefaultSales = () => {
    const now = new Date();
    const defaultSales = [];
    // Today's sales (2-3 sales)
    const today1 = new Date();
    today1.setHours(10, 30, 0, 0);
    defaultSales.push({
        id: "sale_default_1",
        clientId: null,
        clientName: sampleClients[0],
        appointmentId: null,
        items: [
            {
                id: "item_1",
                type: "service",
                name: "مكياج العروس",
                unitPrice: 450,
                discount: 0,
                total: 450,
                pricingType: "fixed",
                needsFinalPrice: false,
                finalPrice: null,
                finalPriceStatus: orderItemFinalPrice_1.OrderItemFinalPriceStatus.NOT_NEEDED,
                finalPriceUpdatedAt: null,
                finalPriceUpdatedBy: null,
            },
        ],
        subtotal: 450,
        discount: 0,
        tax: 0,
        total: 450,
        paymentMethod: "card",
        status: "paid",
        notes: null,
        employeeId: "1",
        employeeName: sampleEmployees["1"],
        createdAt: today1.toISOString(),
        date: today1.toISOString().split("T")[0],
    });
    const today2 = new Date();
    today2.setHours(14, 0, 0, 0);
    defaultSales.push({
        id: "sale_default_2",
        clientId: null,
        clientName: sampleClients[1],
        appointmentId: null,
        items: [
            {
                id: "item_2",
                type: "service",
                name: "تصفيف الشعر",
                unitPrice: 200,
                discount: 0,
                total: 200,
                pricingType: "fixed",
                needsFinalPrice: false,
                finalPrice: null,
                finalPriceStatus: orderItemFinalPrice_1.OrderItemFinalPriceStatus.NOT_NEEDED,
                finalPriceUpdatedAt: null,
                finalPriceUpdatedBy: null,
            },
        ],
        subtotal: 200,
        discount: 0,
        tax: 0,
        total: 200,
        paymentMethod: "cash",
        status: "paid",
        notes: null,
        employeeId: "2",
        employeeName: sampleEmployees["2"],
        createdAt: today2.toISOString(),
        date: today2.toISOString().split("T")[0],
    });
    // Yesterday's sales (3-4 sales)
    for (let i = 0; i < 3; i++) {
        const date = createPastDate(1, 9 + i * 3);
        const service = sampleServices[i + 2];
        defaultSales.push({
            id: `sale_default_yesterday_${i + 1}`,
            clientId: null,
            clientName: sampleClients[i + 2],
            appointmentId: null,
            items: [
                {
                    id: `item_yesterday_${i + 1}`,
                    type: "service",
                    name: service.name,
                    unitPrice: service.price,
                    discount: 0,
                    total: service.price,
                    pricingType: "fixed",
                    needsFinalPrice: false,
                    finalPrice: null,
                    finalPriceStatus: orderItemFinalPrice_1.OrderItemFinalPriceStatus.NOT_NEEDED,
                    finalPriceUpdatedAt: null,
                    finalPriceUpdatedBy: null,
                },
            ],
            subtotal: service.price,
            discount: 0,
            tax: 0,
            total: service.price,
            paymentMethod: ["cash", "card", "transfer"][i % 3],
            status: "paid",
            notes: null,
            employeeId: String((i % 4) + 1),
            employeeName: sampleEmployees[String((i % 4) + 1)],
            createdAt: date.toISOString(),
            date: date.toISOString().split("T")[0],
        });
    }
    // This week's sales (older days)
    for (let day = 2; day <= 6; day++) {
        const salesCount = day <= 3 ? 2 : 1; // More sales earlier in the week
        for (let i = 0; i < salesCount; i++) {
            const date = createPastDate(day, 10 + i * 4);
            const serviceIndex = (day * 2 + i) % sampleServices.length;
            const service = sampleServices[serviceIndex];
            const clientIndex = (day * 2 + i) % sampleClients.length;
            defaultSales.push({
                id: `sale_default_week_${day}_${i + 1}`,
                clientId: null,
                clientName: sampleClients[clientIndex],
                appointmentId: null,
                items: [
                    {
                        id: `item_week_${day}_${i + 1}`,
                        type: "service",
                        name: service.name,
                        unitPrice: service.price,
                        discount: 0,
                        total: service.price,
                        pricingType: "fixed",
                        needsFinalPrice: false,
                        finalPrice: null,
                        finalPriceStatus: orderItemFinalPrice_1.OrderItemFinalPriceStatus.NOT_NEEDED,
                        finalPriceUpdatedAt: null,
                        finalPriceUpdatedBy: null,
                    },
                ],
                subtotal: service.price,
                discount: 0,
                tax: 0,
                total: service.price,
                paymentMethod: ["cash", "card", "transfer"][(day + i) % 3],
                status: "paid",
                notes: null,
                employeeId: String(((day + i) % 4) + 1),
                employeeName: sampleEmployees[String(((day + i) % 4) + 1)],
                createdAt: date.toISOString(),
                date: date.toISOString().split("T")[0],
            });
        }
    }
    // This month's sales (older weeks)
    for (let week = 1; week <= 3; week++) {
        const daysAgo = week * 7;
        for (let i = 0; i < 2; i++) {
            const date = createPastDate(daysAgo + i, 11 + i * 3);
            const serviceIndex = (week * 3 + i) % sampleServices.length;
            const service = sampleServices[serviceIndex];
            const clientIndex = (week * 3 + i) % sampleClients.length;
            defaultSales.push({
                id: `sale_default_month_${week}_${i + 1}`,
                clientId: null,
                clientName: sampleClients[clientIndex],
                appointmentId: null,
                items: [
                    {
                        id: `item_month_${week}_${i + 1}`,
                        type: "service",
                        name: service.name,
                        unitPrice: service.price,
                        discount: 0,
                        total: service.price,
                        pricingType: "fixed",
                        needsFinalPrice: false,
                        finalPrice: null,
                        finalPriceStatus: orderItemFinalPrice_1.OrderItemFinalPriceStatus.NOT_NEEDED,
                        finalPriceUpdatedAt: null,
                        finalPriceUpdatedBy: null,
                    },
                ],
                subtotal: service.price,
                discount: 0,
                tax: 0,
                total: service.price,
                paymentMethod: ["cash", "card", "transfer"][(week + i) % 3],
                status: "paid",
                notes: null,
                employeeId: String(((week + i) % 4) + 1),
                employeeName: sampleEmployees[String(((week + i) % 4) + 1)],
                createdAt: date.toISOString(),
                date: date.toISOString().split("T")[0],
            });
        }
    }
    return defaultSales;
};
// In-memory storage for sales
let sales = [];
// Helper to generate sales from completed appointments
const generateSalesFromAppointments = async () => {
    const events = await mock_1.calendarApi.listEvents();
    const now = new Date();
    // Generate sales for appointments that happened today or before
    const completedAppointments = events.filter((event) => {
        const eventDate = new Date(event.start);
        return eventDate < now; // Past appointments
    });
    return completedAppointments.map((event, index) => {
        const eventDate = new Date(event.start);
        const serviceName = event.title || "خدمة";
        const basePrice = 200 + Math.random() * 300; // Random price between 200-500
        return {
            id: `sale_${event.id}`,
            clientId: event.clientId,
            clientName: event.clientName || "عميلة",
            appointmentId: event.id,
            items: [
                {
                    id: `item_${index}`,
                    type: "service",
                    name: serviceName,
                    unitPrice: Math.round(basePrice),
                    discount: 0,
                    total: Math.round(basePrice),
                    pricingType: "fixed",
                    needsFinalPrice: false,
                    finalPrice: null,
                    finalPriceStatus: orderItemFinalPrice_1.OrderItemFinalPriceStatus.NOT_NEEDED,
                    finalPriceUpdatedAt: null,
                    finalPriceUpdatedBy: null,
                },
            ],
            subtotal: Math.round(basePrice),
            discount: 0,
            tax: 0,
            total: Math.round(basePrice),
            paymentMethod: ["cash", "card", "transfer"][Math.floor(Math.random() * 3)] || "cash",
            status: "paid",
            notes: event.notes || null,
            employeeId: event.employeeId,
            employeeName: event.employeeId ? sampleEmployees[event.employeeId] : undefined,
            createdAt: eventDate.toISOString(),
            date: eventDate.toISOString().split("T")[0], // YYYY-MM-DD
        };
    });
};
// Initialize sales from appointments and default sales
const initializeSales = async () => {
    if (sales.length === 0) {
        const appointmentSales = await generateSalesFromAppointments();
        const defaultSales = createDefaultSales();
        // Combine both, avoiding duplicates by checking IDs
        const allSales = [...defaultSales, ...appointmentSales];
        // Remove duplicates based on ID
        sales = allSales.filter((sale, index, self) => index === self.findIndex((s) => s.id === sale.id));
    }
};
exports.salesApi = {
    async listSales(period, startDate, endDate) {
        await delay();
        await initializeSales();
        let filtered = [...sales];
        // Filter by employeeId for experts (only show their own sales)
        const currentUser = mock_2.authApi.getCurrentUser();
        if (currentUser.role === "expert" && currentUser.employeeId) {
            filtered = filtered.filter((sale) => sale.employeeId === currentUser.employeeId);
        }
        if (period) {
            const now = new Date();
            const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
            switch (period) {
                case "today":
                    filtered = filtered.filter((sale) => {
                        const saleDate = new Date(sale.date);
                        return saleDate.getTime() === today.getTime();
                    });
                    break;
                case "thisWeek":
                    const weekStart = new Date(today);
                    weekStart.setDate(today.getDate() - today.getDay()); // Start of week (Sunday)
                    filtered = filtered.filter((sale) => {
                        const saleDate = new Date(sale.date);
                        return saleDate >= weekStart && saleDate <= now;
                    });
                    break;
                case "thisMonth":
                    const monthStart = new Date(today.getFullYear(), today.getMonth(), 1);
                    filtered = filtered.filter((sale) => {
                        const saleDate = new Date(sale.date);
                        return saleDate >= monthStart && saleDate <= now;
                    });
                    break;
                case "custom":
                    if (startDate && endDate) {
                        filtered = filtered.filter((sale) => {
                            const saleDate = new Date(sale.date);
                            return saleDate >= startDate && saleDate <= endDate;
                        });
                    }
                    break;
            }
        }
        // Sort by date descending (newest first)
        return filtered.sort((a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime());
    },
    async getSummary(period, startDate, endDate) {
        await delay();
        const salesList = await this.listSales(period, startDate, endDate);
        const totalSales = salesList.reduce((sum, sale) => sum + sale.total, 0);
        const totalTransactions = salesList.length;
        const averageTicket = totalTransactions > 0 ? Math.round(totalSales / totalTransactions) : 0;
        const byService = {};
        const byEmployee = {};
        salesList.forEach((sale) => {
            sale.items.forEach((item) => {
                if (item.type === "service") {
                    if (!byService[item.name]) {
                        byService[item.name] = { total: 0, count: 0 };
                    }
                    byService[item.name].total += item.total;
                    byService[item.name].count += 1;
                }
            });
            if (sale.employeeId) {
                if (!byEmployee[sale.employeeId]) {
                    byEmployee[sale.employeeId] = { total: 0, count: 0 };
                }
                byEmployee[sale.employeeId].total += sale.total;
                byEmployee[sale.employeeId].count += 1;
            }
        });
        return {
            totalSales,
            totalTransactions,
            averageTicket,
            byService,
            byEmployee,
        };
    },
    async getDailySales(period, startDate, endDate) {
        await delay();
        const salesList = await this.listSales(period, startDate, endDate);
        const daily = {};
        salesList.forEach((sale) => {
            const dateKey = sale.date;
            if (!daily[dateKey]) {
                daily[dateKey] = 0;
            }
            daily[dateKey] += sale.total;
        });
        return daily;
    },
    async addSale(sale) {
        await delay();
        const newSale = {
            ...sale,
            id: `sale_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
            createdAt: new Date().toISOString(),
            date: new Date().toISOString().split("T")[0],
        };
        sales.push(newSale);
        return newSale;
    },
};
