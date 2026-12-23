
import { AgentResponse } from "../types";
import { isQuotaError } from "./geminiService";

export const processAgentRequest = async (userRequest: string, context?: any): Promise<AgentResponse> => {
    try {
        const response = await fetch("/api/agent-prompt", {
            method: "POST",
            headers: {
                "Content-Type": "application/json"
            },
            body: JSON.stringify({ userRequest, context })
        });

        if (!response.ok) {
            const errData = await response.json();
            throw new Error(errData.error || "Proxy Agent Error");
        }

        return await response.json() as AgentResponse;

    } catch (error) {
        console.error("Agent Critical Error:", error);
        
        let errorMessage = "I encountered a processing error.";
        if (isQuotaError(error)) {
            errorMessage = "⚠️ I've reached my usage limit for today. Please wait a bit or check back tomorrow.";
        }

        return {
            actions: [{
                type: 'analyze',
                target: 'system',
                details: { content: errorMessage }
            }]
        };
    }
};
