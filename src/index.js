
import Resolver from '@forge/resolver';
import api, { route } from '@forge/api';
import { Queue } from '@forge/events';
import { randomUUID } from 'node:crypto';

import { normalizeJiraIssues } from './normalizer';
import { createUniverses } from './universe';
import { createButterflyMoment } from './butterflyMoment';
import { runSimulation } from './simulation';
import { compareUniverses } from './comparison.js';
import { extractCompletionEvents } from './jiraHistory.js';
import { analyzeDependencies } from './dependencyAnalysis.js';

import {
    calculateHistoricalThroughput,
    calculateManualThroughput,
    selectHybridThroughput,
    generateProjectProjection,
} from './projection.js';

import {
    saveSimulation,
    getSimulation,
    listProjectSimulations,
    deleteSimulation,
} from './storage.js';

import { createPlannerJob, updatePlannerJob, getPlannerJob } from './plannerJobs.js';

const resolver = new Resolver();
const plannerQueue = new Queue({ key: 'parallel-planner-queue' });

const ISSUE_FIELDS = [
    'summary',
    'status',
    'assignee',
    'issuetype',
    'priority',
    'created',
    'updated',
    'duedate',
    'issuelinks',
];

// Validate project keys
function validateProjectKey(value) {
    if (typeof value !== 'string') {
        return null;
    }

    const projectKey = value.trim().toUpperCase();

    return /^[A-Z][A-Z0-9_]*$/.test(projectKey)
        ? projectKey
        : null;
}

// Fetch all normalized Jira issues using pagination
async function fetchProjectIssues(projectKey) {
    const allIssues = [];
    let nextPageToken = null;

    while (true) {
        const requestBody = {
            jql: `project = ${projectKey} ORDER BY created DESC`,
            maxResults: 50,
            fields: ISSUE_FIELDS,
        };

        if (nextPageToken) {
            requestBody.nextPageToken = nextPageToken;
        }

        const response = await api.asApp().requestJira(
            route`/rest/api/3/search/jql`,
            {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(requestBody),
            }
        );

        if (!response.ok) {
            const details = await response.text();

            console.error(
                'Jira issues API error:',
                response.status,
                details
            );

            throw new Error(
                `Jira API returned status ${response.status}`
            );
        }

        const data = await response.json();

        const pageIssues = Array.isArray(data.issues)
            ? data.issues
            : [];

        allIssues.push(...pageIssues);

        if (!data.nextPageToken || pageIssues.length === 0) {
            break;
        }

        nextPageToken = data.nextPageToken;
    }

    return normalizeJiraIssues(allIssues);
}

// Fetch statuses and priorities available in a Jira project
async function fetchProjectConfiguration(projectKey) {
    const requestOptions = {
        headers: {
            Accept: 'application/json',
        },
    };

    // Fetch all three Jira resources concurrently.
    const [
        projectResponse,
        statusesResponse,
        prioritiesResponse,
    ] = await Promise.all([
        api.asApp().requestJira(
            route`/rest/api/3/project/${projectKey}/statuses`,
            requestOptions
        ),
        api.asApp().requestJira(
            route`/rest/api/3/status`,
            requestOptions
        ),
        api.asApp().requestJira(
            route`/rest/api/3/priority`,
            requestOptions
        ),
    ]);

    if (!projectResponse.ok) {
        throw new Error(
            `Failed to retrieve project statuses: ${projectResponse.status}`
        );
    }

    if (!statusesResponse.ok) {
        throw new Error(
            `Failed to retrieve Jira status details: ${statusesResponse.status}`
        );
    }

    if (!prioritiesResponse.ok) {
        throw new Error(
            `Failed to retrieve Jira priorities: ${prioritiesResponse.status}`
        );
    }

    const [
        projectStatuses,
        allStatuses,
        allPriorities,
    ] = await Promise.all([
        projectResponse.json(),
        statusesResponse.json(),
        prioritiesResponse.json(),
    ]);

    const projectStatusIds = new Set(
        projectStatuses.flatMap((issueType) =>
            Array.isArray(issueType.statuses)
                ? issueType.statuses.map((status) => String(status.id))
                : []
        )
    );

    const statuses = allStatuses
        .filter((status) =>
            projectStatusIds.has(String(status.id))
        )
        .map((status) => ({
            id: String(status.id),
            name: status.name,
            statusCategory: status.statusCategory?.key ?? '',
        }));

    const priorities = allPriorities.map((priority) => ({
        id: String(priority.id),
        name: priority.name,
    }));

    return {
        statuses,
        priorities,
    };
}

// Fetch Done status IDs for a Jira project
async function fetchDoneStatusIds(projectKey) {
    const projectResponse = await api.asApp().requestJira(
        route`/rest/api/3/project/${projectKey}/statuses`,
        {
            headers: {
                Accept: 'application/json',
            },
        }
    );

    if (!projectResponse.ok) {
        throw new Error(
            `Failed to retrieve project statuses: ${projectResponse.status}`
        );
    }

    const projectData = await projectResponse.json();

    const projectStatusIds = new Set(
        projectData.flatMap((issueType) =>
            Array.isArray(issueType.statuses)
                ? issueType.statuses.map((status) => String(status.id))
                : []
        )
    );

    if (projectStatusIds.size === 0) {
        return [];
    }

    const statusesResponse = await api.asApp().requestJira(
        route`/rest/api/3/status`,
        {
            headers: {
                Accept: 'application/json',
            },
        }
    );

    if (!statusesResponse.ok) {
        throw new Error(
            `Failed to retrieve Jira statuses: ${statusesResponse.status}`
        );
    }

    const statuses = await statusesResponse.json();

    return statuses
        .filter((status) => {
            const category = String(
                status.statusCategory?.key ?? ''
            ).toLowerCase();

            return (
                projectStatusIds.has(String(status.id)) &&
                ['done', 'completed'].includes(category)
            );
        })
        .map((status) => String(status.id));
}

// Fetch all changelog entries for one Jira issue
async function fetchIssueChangelog(issueKey) {
    const histories = [];
    let startAt = 0;
    const maxResults = 100;

    while (true) {
        const response = await api.asApp().requestJira(
            route`/rest/api/3/issue/${issueKey}/changelog?startAt=${startAt}&maxResults=${maxResults}`,
            {
                headers: {
                    Accept: 'application/json',
                },
            }
        );

        if (!response.ok) {
            const details = await response.text();

            console.error(
                `Jira changelog API error for ${issueKey}:`,
                response.status,
                details
            );

            throw new Error(
                `Unable to retrieve changelog for ${issueKey}.`
            );
        }

        const data = await response.json();

        const page = Array.isArray(data.values)
            ? data.values
            : [];

        histories.push(...page);

        if (data.isLast === true || page.length === 0) {
            break;
        }

        startAt += page.length;
    }

    return histories;
}

/**
 * Collect completion events for all issues in a Jira project.
 */
async function fetchProjectCompletionEvents(projectKey) {
    const [issues, doneStatusIds] = await Promise.all([
        fetchProjectIssues(projectKey),
        fetchDoneStatusIds(projectKey),
    ]);

    if (doneStatusIds.length === 0) {
        return [];
    }

    const allEvents = [];
    const batchSize = 5;

    for (let i = 0; i < issues.length; i += batchSize) {
        const batch = issues.slice(i, i + batchSize);

        const batchResults = await Promise.all(
            batch.map(async (issue) => {
                if (!issue.key) {
                    return [];
                }

                const changelog = await fetchIssueChangelog(
                    issue.key
                );

                return extractCompletionEvents(
                    issue.key,
                    changelog,
                    doneStatusIds
                );
            })
        );

        allEvents.push(...batchResults.flat());
    }

    return allEvents;
}

// Original connection test
resolver.define('getText', () => {
    return 'Hello, world!';
});

// Fetch Jira projects
resolver.define('getJiraProjects', async () => {
    try {
        const response = await api.asApp().requestJira(
            route`/rest/api/3/project/search?maxResults=50&orderBy=name`,
            {
                headers: {
                    Accept: 'application/json',
                },
            }
        );

        if (!response.ok) {
            console.error(
                'Jira projects API error:',
                response.status,
                await response.text()
            );

            return {
                success: false,
                message: `Jira API returned status ${response.status}`,
            };
        }

        const data = await response.json();

        const projects = (data.values || []).map((project) => ({
            id: project.id,
            key: project.key,
            name: project.name,
            projectTypeKey: project.projectTypeKey ?? null,
        }));

        return {
            success: true,
            total: projects.length,
            projects,
        };
    } catch (error) {
        console.error('getJiraProjects failed:', error);

        return {
            success: false,
            message: 'Unable to retrieve Jira projects.',
        };
    }
});

// Fetch normalized Jira issues
resolver.define('getJiraIssues', async ({ payload }) => {
    try {
        const projectKey = validateProjectKey(payload?.projectKey);

        if (!projectKey) {
            return {
                success: false,
                message: 'A valid projectKey is required.',
            };
        }

        const issues = await fetchProjectIssues(projectKey);

        return {
            success: true,
            projectKey,
            total: issues.length,
            issues,
        };
    } catch (error) {
        console.error('getJiraIssues failed:', error);

        return {
            success: false,
            message: 'Unable to retrieve Jira issues.',
        };
    }
});

// Fetch project-specific Jira statuses and priorities
resolver.define('getProjectConfiguration', async ({ payload }) => {
    try {
        const projectKey = validateProjectKey(payload?.projectKey);

        if (!projectKey) {
            return {
                success: false,
                message: 'A valid projectKey is required.',
            };
        }

        const configuration = await fetchProjectConfiguration(projectKey);

        return {
            success: true,
            projectKey,
            configuration,
        };
    } catch (error) {
        console.error('getProjectConfiguration failed:', error);

        return {
            success: false,
            message: 'Unable to retrieve project configuration.',
        };
    }
});

// Generate scenario plans asynchronously
resolver.define('generateScenarioPlan', async ({ payload }) => {
    const projectKey = validateProjectKey(payload?.projectKey);
    const decision = payload?.decision;

    if (!projectKey) {
        return {
            success: false,
            error: {
                code: 'INVALID_PROJECT_KEY',
                message: 'A valid projectKey is required.',
            },
        };
    }

    if (
        typeof decision !== 'string' ||
        decision.trim().length < 5 ||
        decision.trim().length > 2000
    ) {
        return {
            success: false,
            error: {
                code: 'INVALID_DECISION',
                message: 'Decision must contain between 5 and 2000 characters.',
            },
        };
    }

    const jobId = randomUUID();

    try {
        await createPlannerJob(projectKey, jobId);

        await plannerQueue.push({
            body: {
                projectKey,
                decision: decision.trim(),
                jobId,
            },
        });

        return {
            success: true,
            projectKey,
            jobId,
            status: 'queued',
        };
    } catch (error) {
        console.error('Failed to queue scenario planner job:', error.message);

        try {
            await updatePlannerJob(projectKey, jobId, {
                status: 'failed',
                error: 'Unable to start scenario planning.',
            });
        } catch (storageError) {
            console.error('Failed to update planner job:', storageError.message);
        }

        return {
            success: false,
            error: {
                code: 'PLAN_QUEUE_FAILED',
                message: 'Unable to start scenario planning.',
            },
        };
    }
});

// Retrieve asynchronous scenario planner job status
resolver.define('getScenarioPlanStatus', async ({ payload }) => {
    const projectKey = validateProjectKey(payload?.projectKey);
    const jobId = payload?.jobId;

    if (!projectKey || typeof jobId !== 'string' || !jobId.trim()) {
        return {
            success: false,
            error: {
                code: 'INVALID_JOB_REFERENCE',
                message: 'A valid projectKey and jobId are required.',
            },
        };
    }

    try {
        const job = await getPlannerJob(projectKey, jobId);

        if (!job) {
            return {
                success: false,
                error: {
                    code: 'JOB_NOT_FOUND',
                    message: 'Scenario planning job was not found.',
                },
            };
        }

        return {
            success: true,
            job,
        };
    } catch (error) {
        console.error('Failed to retrieve planner job:', error.message);

        return {
            success: false,
            error: {
                code: 'JOB_LOOKUP_FAILED',
                message: 'Unable to retrieve scenario planning status.',
            },
        };
    }
});
// Create independent universes from the Jira baseline
resolver.define('getProjectUniverses', async ({ payload }) => {
    try {
        const projectKey = validateProjectKey(payload?.projectKey);

        if (!projectKey) {
            return {
                success: false,
                message: 'A valid projectKey is required.',
            };
        }

        const issues = await fetchProjectIssues(projectKey);

        const projectData = {
            projectKey,
            issues,
        };

        const universes = createUniverses(projectData);

        return {
            success: true,
            projectKey,
            total: issues.length,
            ...universes,
        };
    } catch (error) {
        console.error('getProjectUniverses failed:', error);

        return {
            success: false,
            message: 'Unable to create project universes.',
        };
    }
});

// Run both manually defined scenarios and save the simulation
resolver.define('runProjectSimulation', async ({ payload }) => {
    try {
        const projectKey = validateProjectKey(payload?.projectKey);

        if (!projectKey) {
            return {
                success: false,
                message: 'A valid projectKey is required.',
            };
        }

        const butterflyMoment = createButterflyMoment(
            payload?.butterflyMoment
        );

        // Fetch issues and Jira configuration together
        const [issues, configuration] = await Promise.all([
            fetchProjectIssues(projectKey),
            fetchProjectConfiguration(projectKey),
        ]);

        const projectData = {
            projectKey,
            issues,
            configuration,
        };

        const universes = createUniverses(
            projectData,
            butterflyMoment
        );

        const resultA = runSimulation(
            universes.universeA,
            butterflyMoment.scenarios.A.changes
        );

        const resultB = runSimulation(
            universes.universeB,
            butterflyMoment.scenarios.B.changes
        );

        const dependencyAnalysis = {
            baseline: analyzeDependencies(universes.baseline),
            universeA: resultA.dependencyAnalysis,
            universeB: resultB.dependencyAnalysis,
        };

        const comparison = compareUniverses(
            universes.baseline,
            resultA.universe.data,
            resultB.universe.data
        );

        const simulationRecord = {
            id: butterflyMoment.id,
            projectKey,
            butterflyMoment,
            baseline: universes.baseline,
            universeA: resultA.universe,
            universeB: resultB.universe,
            comparison,
            dependencyAnalysis,
            simulationSummary: {
                universeAChanges: resultA.appliedChanges,
                universeBChanges: resultB.appliedChanges,
            },
        };

        const savedSimulation = await saveSimulation(
            simulationRecord
        );

        return {
            success: true,
            projectKey,
            butterflyMoment,
            baseline: universes.baseline,
            universeA: resultA.universe,
            universeB: resultB.universe,
            comparison,
            dependencyAnalysis,
            simulationSummary: {
                universeAChanges: resultA.appliedChanges,
                universeBChanges: resultB.appliedChanges,
            },
            simulationId: savedSimulation.id,
            savedAt: savedSimulation.savedAt,
        };
    } catch (error) {
        console.error('runProjectSimulation failed:', error);

        return {
            success: false,
            message: error.message || 'Unable to run project simulation.',
        };
    }
});

// Retrieve one saved simulation
resolver.define('getSavedSimulation', async ({ payload }) => {
    try {
        const projectKey = validateProjectKey(payload?.projectKey);

        if (!projectKey || typeof payload?.simulationId !== 'string') {
            return {
                success: false,
                message: 'Valid projectKey and simulationId are required.',
            };
        }

        const simulation = await getSimulation(
            projectKey,
            payload.simulationId
        );

        return {
            success: true,
            simulation: simulation || null,
        };
    } catch (error) {
        console.error('getSavedSimulation failed:', error);

        return {
            success: false,
            message: error.message || 'Unable to retrieve simulation.',
        };
    }
});

// List saved simulations for a project
resolver.define('getProjectSimulations', async ({ payload }) => {
    try {
        const projectKey = validateProjectKey(payload?.projectKey);

        if (!projectKey) {
            return {
                success: false,
                message: 'A valid projectKey is required.',
            };
        }

        const simulations = await listProjectSimulations(projectKey);

        return {
            success: true,
            simulations,
        };
    } catch (error) {
        console.error('getProjectSimulations failed:', error);

        return {
            success: false,
            message: error.message || 'Unable to list simulations.',
        };
    }
});

// Delete one saved simulation
resolver.define('deleteSavedSimulation', async ({ payload }) => {
    try {
        const projectKey = validateProjectKey(payload?.projectKey);

        if (!projectKey || typeof payload?.simulationId !== 'string') {
            return {
                success: false,
                message: 'Valid projectKey and simulationId are required.',
            };
        }

        return await deleteSimulation(
            projectKey,
            payload.simulationId
        );
    } catch (error) {
        console.error('deleteSavedSimulation failed:', error);

        return {
            success: false,
            message: error.message || 'Unable to delete simulation.',
        };
    }
});

// Generate a hybrid project projection
resolver.define('getProjectProjection', async ({ payload }) => {
    try {
        const projectKey = validateProjectKey(payload?.projectKey);

        if (!projectKey) {
            return {
                success: false,
                message: 'A valid projectKey is required.',
            };
        }

        const completionEvents =
            await fetchProjectCompletionEvents(projectKey);

        const historicalThroughput =
            calculateHistoricalThroughput(completionEvents);

        let throughputData;

        if (historicalThroughput.completedIssues >= 4) {
            throughputData = selectHybridThroughput(
                historicalThroughput
            );
        } else {
            const manualCompletedIssues =
                payload?.manualThroughput?.completedIssues;

            const manualPeriodWeeks =
                payload?.manualThroughput?.periodWeeks ?? 4;

            if (
                !Number.isInteger(manualCompletedIssues) ||
                manualCompletedIssues < 0
            ) {
                return {
                    success: false,
                    requiresManualThroughput: true,
                    historicalCompletions:
                        historicalThroughput.completedIssues,
                    message:
                        'Historical data is insufficient. Please provide manual throughput.',
                };
            }

            const manualThroughput = calculateManualThroughput(
                manualCompletedIssues,
                manualPeriodWeeks
            );

            throughputData = selectHybridThroughput(
                historicalThroughput,
                manualThroughput
            );
        }

        const issues = await fetchProjectIssues(projectKey);

        const projectData = {
            projectKey,
            issues,
        };

        const projection = generateProjectProjection(
            projectData,
            throughputData
        );

        return {
            success: true,
            projectKey,
            historicalData: {
                completedIssues:
                    historicalThroughput.completedIssues,
                windowDays:
                    historicalThroughput.historicalWindowDays,
                windowWeeks:
                    historicalThroughput.historicalWindowWeeks,
                windowStart:
                    historicalThroughput.windowStart,
                windowEnd:
                    historicalThroughput.windowEnd,
            },
            projection,
        };
    } catch (error) {
        console.error('getProjectProjection failed:', error);

        return {
            success: false,
            message:
                error.message ||
                'Unable to generate project projection.',
        };
    }
});

// Analyze project task dependencies
resolver.define('getProjectDependencies', async ({ payload }) => {
    try {
        const projectKey = validateProjectKey(
            payload?.projectKey
        );

        if (!projectKey) {
            return {
                success: false,
                message: 'A valid projectKey is required.',
            };
        }

        const issues = await fetchProjectIssues(projectKey);

        const projectData = {
            projectKey,
            issues,
        };

        const dependencyAnalysis =
            analyzeDependencies(projectData);

        return {
            success: true,
            projectKey,
            totalIssues: issues.length,
            ...dependencyAnalysis,
        };
    } catch (error) {
        console.error(
            'getProjectDependencies failed:',
            error
        );

        return {
            success: false,
            message:
                error.message ||
                'Unable to analyze project dependencies.',
        };
    }
});

export const handler = resolver.getDefinitions();
