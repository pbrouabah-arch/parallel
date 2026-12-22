import { calculateProjectMetrics } from './impactAnalysis.js';
import { validateScenarioPlan } from './scenarioValidator.js';

const GEMINI_MODEL = 'gemini-3.8-flash';

const GEMINI_URL =
    `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent`;

const GEMINI_TIMEOUT_MS = 120000;

// Keep the schema simple to reduce structured-output complexity.
const SCENARIO_SCHEMA = {
    type: 'OBJECT',
    properties: {
        title: { type: 'STRING' },
        description: { type: 'STRING' },
        changes: {
            type: 'ARRAY',
            items: {
                type: 'OBJECT',
                properties: {
                    targetType: {
                        type: 'STRING',
                        enum: ['issue'],
                    },
                    issueKey: { type: 'STRING' },
                    field: {
                        type: 'STRING',
                        enum: [
                            'summary',
                            'status',
                            'priority',
                            'dueDate',
                        ],
                    },
                    value: { type: 'STRING' },
                },
                required: [
                    'targetType',
                    'issueKey',
                    'field',
                    'value',
                ],
            },
        },
    },
    required: ['title', 'description', 'changes'],
};

const RESPONSE_SCHEMA = {
    type: 'OBJECT',
    properties: {
        title: { type: 'STRING' },
        description: { type: 'STRING' },
        reason: { type: 'STRING' },

        scenarios: {
            type: 'OBJECT',
            properties: {
                A: SCENARIO_SCHEMA,
                B: SCENARIO_SCHEMA,
            },
            required: ['A', 'B'],
        },

        explanations: {
            type: 'OBJECT',
            properties: {
                A: { type: 'STRING' },
                B: { type: 'STRING' },
            },
            required: ['A', 'B'],
        },

        assumptions: {
            type: 'ARRAY',
            items: { type: 'STRING' },
        },

        limitations: {
            type: 'ARRAY',
            items: { type: 'STRING' },
        },
    },

    required: [
        'title',
        'description',
        'reason',
        'scenarios',
        'explanations',
        'assumptions',
        'limitations',
    ],
};

const GEMINI_MAX_ATTEMPTS = 2;

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

async function requestGeminiPlan(prompt, apiKey) {
    let lastError;

    for (let attempt = 1; attempt <= GEMINI_MAX_ATTEMPTS; attempt++) {
        try {
            const response = await fetch(GEMINI_URL, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                    'x-goog-api-key': apiKey,
                },
                signal: AbortSignal.timeout(GEMINI_TIMEOUT_MS),
                body: JSON.stringify({
                    contents: [{
                        role: 'user',
                        parts: [{ text: prompt }],
                    }],
                    generationConfig: {
                        temperature: 0.2,
                        maxOutputTokens: 8192,
                        responseMimeType: 'application/json',
                        responseJsonSchema: RESPONSE_SCHEMA,
                    },
                }),
            });

            if (!response.ok) {
                const details = await response.text();
                const error = new Error(
                    `Gemini API request failed with status ${response.status}.`
                );

                error.retryable = [429, 500, 502, 503, 504]
                    .includes(response.status);

                console.error('Gemini API error:', {
                    status: response.status,
                    attempt,
                    details: details.slice(0, 1000),
                });

                throw error;
            }

            let result;

            try {
                result = await response.json();
            } catch (parseError) {
                const error = new Error(
                    `Gemini returned an unreadable response: ${parseError.message}`
                );
                error.retryable = true;
                throw error;
            }

            const candidate = result.candidates?.[0];

            if (!candidate || candidate.finishReason === 'SAFETY') {
                throw new Error('Gemini returned no usable candidate.');
            }

            if (candidate.finishReason === 'MAX_TOKENS') {
                const error = new Error(
                    'Gemini response was truncated because of the output token limit.'
                );
                error.retryable = true;
                throw error;
            }

            const generatedText = candidate.content?.parts
                ?.map(part => part.text || '')
                .join('');

            if (!generatedText) {
                const error = new Error('Gemini returned an empty response.');
                error.retryable = true;
                throw error;
            }

            try {
                return JSON.parse(generatedText);
            } catch (parseError) {
                const error = new Error(
                    `Gemini returned invalid JSON: ${parseError.message}`
                );
                error.retryable = true;
                throw error;
            }
        } catch (error) {
            lastError = error;

            const retryable =
                error.retryable === true ||
                error.name === 'TimeoutError' ||
                error.name === 'AbortError';

            console.error('Gemini attempt failed:', {
                attempt,
                maxAttempts: GEMINI_MAX_ATTEMPTS,
                retryable,
                message: error.message,
            });

            if (!retryable || attempt === GEMINI_MAX_ATTEMPTS) {
                break;
            }

            await sleep(1500);
        }
    }

    throw lastError || new Error('Gemini scenario planning failed.');
}

function buildProjectContext(projectData) {
    const issues = projectData.issues || [];
    const metrics = calculateProjectMetrics(projectData);

    const configuration = projectData.configuration || {};

    const statuses = Array.isArray(configuration.statuses)
        ? configuration.statuses
        : [];

    const priorities = Array.isArray(configuration.priorities)
        ? configuration.priorities
        : [];

    return {
        projectKey: projectData.projectKey,
        totalIssues: metrics.totalIssues,

        metrics: {
            completedIssues: metrics.completedIssues,
            inProgressIssues: metrics.inProgressIssues,
            notStartedIssues: metrics.notStartedIssues,
            unknownStatusIssues: metrics.unknownStatusIssues,
            unassignedIssues: metrics.unassignedIssues,
            completionRate: metrics.completionRate,
            priorityDistribution: metrics.priorityDistribution,
            workloadRisk: metrics.workloadRisk,
            deadlineRisk: metrics.deadlineRisk,
            priorityRisk: metrics.priorityRisk,
        },

        jiraConfiguration: {
            statuses: statuses.map(status => ({
                id: status.id,
                name: status.name,
                statusCategory: status.statusCategory,
            })),

            priorities: priorities.map(priority => ({
                id: priority.id,
                name: priority.name,
            })),
        },

        statusDistribution: issues.reduce((result, issue) => {
            const status = issue.status || 'Unknown';
            result[status] = (result[status] || 0) + 1;
            return result;
        }, {}),

        issueInventory: issues.map(issue => ({
            issueKey: issue.key,
            status: issue.status,
            statusCategory: issue.statusCategory,
            priority: issue.priority,
            issueType: issue.issueType,
            dueDate: issue.dueDate,
            dependencyKeys: (issue.issueLinks || [])
                .map(link => link.issueKey)
                .filter(Boolean),
        })),
    };
}

function validatePlanMetadata(plan) {
    if (!plan || typeof plan !== 'object') {
        throw new Error('Gemini returned an invalid plan.');
    }

    for (const field of ['title', 'description', 'reason']) {
        if (
            typeof plan[field] !== 'string' ||
            !plan[field].trim()
        ) {
            throw new Error(
                `Generated plan is missing a valid ${field}.`
            );
        }
    }

    if (
        !plan.explanations ||
        typeof plan.explanations.A !== 'string' ||
        !plan.explanations.A.trim() ||
        typeof plan.explanations.B !== 'string' ||
        !plan.explanations.B.trim()
    ) {
        throw new Error('Generated explanations are invalid.');
    }

    for (const field of ['assumptions', 'limitations']) {
        if (
            !Array.isArray(plan[field]) ||
            !plan[field].every(
                item => typeof item === 'string'
            )
        ) {
            throw new Error(
                `Generated ${field} must be an array of strings.`
            );
        }
    }

    return {
        ...plan,
        title: plan.title.trim(),
        description: plan.description.trim(),
        reason: plan.reason.trim(),
        explanations: {
            A: plan.explanations.A.trim(),
            B: plan.explanations.B.trim(),
        },
        assumptions: plan.assumptions.map(item => item.trim()),
        limitations: plan.limitations.map(item => item.trim()),
    };
}

export async function generateScenarioPlan({
    decision,
    projectData,
}) {
    const totalStartedAt = Date.now();

    const apiKey = process.env.GEMINI_API_KEY;

    if (!apiKey) {
        throw new Error('GEMINI_API_KEY is not configured.');
    }

    if (
        typeof decision !== 'string' ||
        decision.trim().length < 5 ||
        decision.trim().length > 2000
    ) {
        throw new Error(
            'Decision must contain between 5 and 2000 characters.'
        );
    }

    if (
        !projectData ||
        typeof projectData.projectKey !== 'string' ||
        !Array.isArray(projectData.issues)
    ) {
        throw new Error('Valid Jira project data is required.');
    }

    // Measure project context preparation.
    const contextStartedAt = Date.now();

    const projectContext = buildProjectContext(projectData);

    console.info('Scenario planner context prepared:', {
        durationMs: Date.now() - contextStartedAt,
        projectKey: projectData.projectKey,
        issueCount: projectData.issues.length,
    });

    const prompt = `
You are PARALLEL's decision planning engine.

Interpret the user's decision using the supplied Jira project data.
Generate two meaningfully different hypothetical strategies.

USER DECISION:
${decision.trim()}

CURRENT JIRA PROJECT DATA:
${JSON.stringify(projectContext)}

RULES:

1. Use Jira data as the only source of project facts.

2. Universe A and Universe B must represent two distinct,
   realistic approaches to the user's actual decision.

3. Explain the reasoning behind each strategy.

4. Only propose issue changes using:
   targetType = "issue"
   field = "summary", "status", "priority", or "dueDate".

5. Every issueKey must exist in issueInventory.

6. A status change must use a status listed in
   jiraConfiguration.statuses. Use its exact name.

7. A priority change must use a priority listed in
   jiraConfiguration.priorities. Use its exact name.

8. Never invent statuses, status categories, or priorities.

9. Never invent Jira users, account IDs, tasks,
   dependencies, metrics, or deadlines.

10. Never claim that adding team members automatically
    improves workload or completion rates.

11. Never invent numeric predictions or performance improvements.

12. Each universe may contain at most 10 changes.

13. If the decision cannot be represented using supported
    issue changes, return an empty changes array and explain
    the limitation.

14. Preserve the user's intention. Do not replace it
    with an unrelated decision.

15. Do not execute simulations or modify Jira.

16. Return assumptions and limitations honestly.
    Do not present assumptions as verified facts.

Return only JSON matching the requested schema.
`;

    console.info('Scenario planner prompt prepared:', {
        promptLength: prompt.length,
    });

    // Request a structured plan with bounded retries for transient Gemini errors.
    const geminiStartedAt = Date.now();
    const parsedPlan = await requestGeminiPlan(prompt, apiKey);

    console.info('Gemini planning request finished:', {
        projectKey: projectData.projectKey,
        durationMs: Date.now() - geminiStartedAt,
    });

    // Validate the generated plan.
    const validationStartedAt = Date.now();

    const metadata = validatePlanMetadata(parsedPlan);

    const validatedPlan = validateScenarioPlan(
        metadata,
        projectData
    );

    console.info('Scenario planner completed:', {
        projectKey: projectData.projectKey,
        issueCount: projectData.issues.length,
        geminiDurationMs: Date.now() - geminiStartedAt,
        validationDurationMs: Date.now() - validationStartedAt,
        totalDurationMs: Date.now() - totalStartedAt,
    });

    return {
        success: true,
        requiresConfirmation: true,

        butterflyMoment: {
            title: validatedPlan.title,
            description: validatedPlan.description,
            reason: validatedPlan.reason,
            scenarios: validatedPlan.scenarios,
        },

        explanations: validatedPlan.explanations,
        assumptions: validatedPlan.assumptions,
        limitations: validatedPlan.limitations,
    };
}