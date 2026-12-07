
import Resolver from '@forge/resolver';
import api, { route } from '@forge/api';

import { normalizeJiraIssues } from './normalizer';
import { createUniverses } from './universe';
import { createButterflyMoment } from './butterflyMoment';
import { runSimulation } from './simulation';
import { compareUniverses } from './comparison.js';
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
async function fetchProjectIssues(projectKey) {
    const response = await api.asApp().requestJira(
        route`/rest/api/3/search/jql`,
        {
            method: 'POST',
            headers: {
                Accept: 'application/json',
                'Content-Type': 'application/json',
            },
            body: JSON.stringify({
                jql: `project = ${projectKey} ORDER BY created DESC`,
                maxResults: 50,
                fields: ISSUE_FIELDS,
            }),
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

    return normalizeJiraIssues(data.issues || []);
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

export const handler = resolver.getDefinitions();
