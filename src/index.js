
import Resolver from '@forge/resolver';
import api, { route } from '@forge/api';

import { normalizeJiraIssues } from './normalizer';
import { createUniverses } from './universe';
import { createButterflyMoment } from './butterflyMoment';
import { runSimulation } from './simulation';
import { compareUniverses } from './comparison.js';
import { extractCompletionEvents } from './jiraHistory.js';
import {
    calculateHistoricalThroughput,
    calculateManualThroughput,
    selectHybridThroughput,
    generateProjectProjection,
} from './projection.js';
const resolver = new Resolver();

const ISSUE_FIELDS = [
    'summary',
    'status',
    'assignee',
    'issuetype',
    'priority',
    'created',
    'updated',
    'duedate',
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

// Shared Jira issues retrieval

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
    // Retrieve project issues and Done status IDs
    const [issues, doneStatusIds] = await Promise.all([
        fetchProjectIssues(projectKey),
        fetchDoneStatusIds(projectKey),
    ]);

    if (doneStatusIds.length === 0) {
        return [];
    }

    const allEvents = [];
    const batchSize = 5;

    // Fetch changelogs in small batches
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

// Run both manually defined scenarios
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

        const issues = await fetchProjectIssues(projectKey);

        const projectData = {
            projectKey,
            issues,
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

        const comparison = compareUniverses(
            universes.baseline,
            resultA.universe.data,
            resultB.universe.data
        );

        return {
            success: true,
            projectKey,
            butterflyMoment,
            baseline: universes.baseline,
            universeA: resultA.universe,
            universeB: resultB.universe,
            comparison,
            simulationSummary: {
                universeAChanges: resultA.appliedChanges,
                universeBChanges: resultB.appliedChanges,
            },
        };
    } catch (error) {
        console.error('runProjectSimulation failed:', error);

        return {
            success: false,
            message: error.message || 'Unable to run project simulation.',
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

        // Retrieve historical completion events
        const completionEvents =
            await fetchProjectCompletionEvents(projectKey);

        // Calculate historical throughput using a 4-week window
        const historicalThroughput =
            calculateHistoricalThroughput(completionEvents);

        // Select historical or manual throughput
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

        // Retrieve the current project snapshot
        const issues = await fetchProjectIssues(projectKey);

        const projectData = {
            projectKey,
            issues,
        };

        // Generate projection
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

export const handler = resolver.getDefinitions();
