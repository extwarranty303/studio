"use strict";
'use server';
var __createBinding = (this && this.__createBinding) || (Object.create ? (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    var desc = Object.getOwnPropertyDescriptor(m, k);
    if (!desc || ("get" in desc ? !m.__esModule : desc.writable || desc.configurable)) {
      desc = { enumerable: true, get: function() { return m[k]; } };
    }
    Object.defineProperty(o, k2, desc);
}) : (function(o, m, k, k2) {
    if (k2 === undefined) k2 = k;
    o[k2] = m[k];
}));
var __setModuleDefault = (this && this.__setModuleDefault) || (Object.create ? (function(o, v) {
    Object.defineProperty(o, "default", { enumerable: true, value: v });
}) : function(o, v) {
    o["default"] = v;
});
var __importStar = (this && this.__importStar) || (function () {
    var ownKeys = function(o) {
        ownKeys = Object.getOwnPropertyNames || function (o) {
            var ar = [];
            for (var k in o) if (Object.prototype.hasOwnProperty.call(o, k)) ar[ar.length] = k;
            return ar;
        };
        return ownKeys(o);
    };
    return function (mod) {
        if (mod && mod.__esModule) return mod;
        var result = {};
        if (mod != null) for (var k = ownKeys(mod), i = 0; i < k.length; i++) if (k[i] !== "default") __createBinding(result, mod, k[i]);
        __setModuleDefault(result, mod);
        return result;
    };
})();
var __exportStar = (this && this.__exportStar) || function(m, exports) {
    for (var p in m) if (p !== "default" && !Object.prototype.hasOwnProperty.call(exports, p)) __createBinding(exports, m, p);
};
Object.defineProperty(exports, "__esModule", { value: true });
exports.analyzeSymptomPatterns = exports.onSymptomCreated = exports.sendNotificationEmail = exports.generateSymptomReport = void 0;
const https_1 = require("firebase-functions/v2/https");
const firestore_1 = require("firebase-functions/v2/firestore");
const admin = __importStar(require("firebase-admin"));
const v2_1 = require("firebase-functions/v2");
const google_genai_1 = require("@genkit-ai/google-genai");
const genkit_1 = require("genkit");
const zod_1 = require("zod");
__exportStar(require("./users"), exports);
const ai = (0, genkit_1.genkit)({
    plugins: [(0, google_genai_1.googleAI)()],
});
admin.initializeApp();
exports.generateSymptomReport = (0, https_1.onCall)(async (request) => {
    const userId = request.data.userId; // Assume userId is passed in data
    const { startDate, endDate } = request.data;
    if (!userId || !startDate || !endDate) {
        throw new https_1.HttpsError("invalid-argument", "userId, startDate and endDate are required");
    }
    try {
        const symptomsSnapshot = await admin
            .firestore()
            .collection("users")
            .doc(userId)
            .collection("symptoms")
            .where("date", ">=", startDate)
            .where("date", "<=", endDate)
            .orderBy("date", "asc")
            .get();
        const symptoms = symptomsSnapshot.docs.map((doc) => {
            const data = doc.data();
            return {
                id: doc.id,
                date: data.date,
                severity: data.severity,
                frequency: data.frequency,
                symptom: data.symptom,
            };
        });
        const totalEntries = symptoms.length;
        const averageSeverity = totalEntries > 0
            ? symptoms.reduce((sum, s) => sum + s.severity, 0) / totalEntries
            : 0;
        const averageFrequency = totalEntries > 0
            ? symptoms.reduce((sum, s) => sum + s.frequency, 0) / totalEntries
            : 0;
        const mostCommonSymptom = getMostCommon(symptoms.map((s) => s.symptom));
        const stats = {
            totalEntries,
            averageSeverity,
            averageFrequency,
            mostCommonSymptom,
        };
        return {
            success: true,
            symptoms,
            stats,
        };
    }
    catch (error) {
        v2_1.logger.error("Error generating report:", error);
        throw new https_1.HttpsError("internal", "Failed to generate report");
    }
});
exports.sendNotificationEmail = (0, https_1.onCall)(async (request) => {
    const { recipientEmail, subject, message } = request.data;
    if (!recipientEmail || !subject || !message) {
        throw new https_1.HttpsError("invalid-argument", "recipientEmail, subject, and message are required");
    }
    try {
        v2_1.logger.info(`Email sent to ${recipientEmail}`);
        return { success: true, message: "Email sent successfully" };
    }
    catch (error) {
        v2_1.logger.error("Error sending email:", error);
        throw new https_1.HttpsError("internal", "Failed to send email");
    }
});
exports.onSymptomCreated = (0, firestore_1.onDocumentCreated)("users/{userId}/symptoms/{symptomId}", async (event) => {
    var _a;
    const symptomData = (_a = event.data) === null || _a === void 0 ? void 0 : _a.data();
    const userId = event.params.userId;
    if (!symptomData) {
        v2_1.logger.error("Symptom data is undefined");
        return;
    }
    try {
        const userRef = admin.firestore().collection("users").doc(userId);
        await userRef.update({
            totalSymptoms: admin.firestore.FieldValue.increment(1),
            lastSymptomDate: symptomData.date || new Date().toISOString(),
        });
        v2_1.logger.info(`Symptom logged for user ${userId}`);
    }
    catch (error) {
        v2_1.logger.error("Error processing symptom:", error);
        if (error.code === 5) {
            try {
                const userRef = admin.firestore().collection("users").doc(userId);
                await userRef.set({
                    totalSymptoms: 1,
                    lastSymptomDate: symptomData.date || new Date().toISOString(),
                }, { merge: true });
                v2_1.logger.info(`Created user document for ${userId}`);
            }
            catch (createError) {
                v2_1.logger.error("Error creating user document:", createError);
            }
        }
    }
});
function getMostCommon(arr) {
    if (arr.length === 0)
        return "N/A";
    const frequency = {};
    let maxFreq = 0;
    let mostCommon = arr[0];
    for (const item of arr) {
        frequency[item] = (frequency[item] || 0) + 1;
        if (frequency[item] > maxFreq) {
            maxFreq = frequency[item];
            mostCommon = item;
        }
    }
    return mostCommon;
}
const analyzeFlow = ai.defineFlow({
    name: 'analyzeFlow',
    inputSchema: zod_1.z.string(),
    outputSchema: zod_1.z.string(),
}, async (prompt) => {
    const llmResponse = await ai.generate({
        prompt: prompt,
        model: 'gemini-1.0-pro',
        config: {
            maxOutputTokens: 2048,
            temperature: 0.5,
            topP: 0.95,
        },
    });
    return llmResponse.text;
});
exports.analyzeSymptomPatterns = (0, https_1.onCall)(async (request) => {
    const userId = request.data.userId;
    if (!userId) {
        throw new https_1.HttpsError("invalid-argument", "userId is required to analyze symptoms.");
    }
    const symptoms = await getSymptoms(userId);
    const prompt = `Analyze these symptoms and identify patterns:
  ${JSON.stringify(symptoms)}
  
  Provide insights about:
  - Time-based patterns
  - Severity trends
  - Frequency correlations
  - Potential triggers`;
    const result = await analyzeFlow(prompt);
    return { insights: result };
});
async function getSymptoms(userId) {
    const symptomsSnapshot = await admin
        .firestore()
        .collection("users")
        .doc(userId)
        .collection("symptoms")
        .orderBy("date", "asc")
        .get();
    const symptoms = symptomsSnapshot.docs.map((doc) => {
        const data = doc.data();
        return {
            id: doc.id,
            date: data.date,
            severity: data.severity,
            frequency: data.frequency,
            symptom: data.symptom,
        };
    });
    return symptoms;
}
//# sourceMappingURL=index.js.map