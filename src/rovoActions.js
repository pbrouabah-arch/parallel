
import api, { route } from '@forge/api';

import { normalizeJiraIssues } from './normalizer';
import { calculateProjectMetrics } from './impactAnalysis';
import { analyzeDependencies } from './dependencyAnalysis';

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

function validateProjectKey(value) {
    if (typeof value !== 'string') {
        return null;
    }

    const key = value.trim().toUpperCase();

    return /^[A-Z][A-Z0-9_]*$/.test(key) ? key : null;
}

async function fetchAllIssues(projectKey) {
    const issues = [];
    let nextPageToken = null;

    while (true) {
        const body = {
            jql: `project = ${projectKey} ORDER BY created DESC`,
            maxResults: 50,
            fields: ISSUE_FIELDS,
        };

        if (nextPageToken) {
            body.nextPageToken = nextPageToken;
        }

        const response = await api.asUser().requestJira(
            route`/rest/api/3/search/jql`,
            {
                method: 'POST',
                headers: {
                    Accept: 'application/json',
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(body),
            }
        );

        if (!response.ok) {
            throw new Error(
                `Jira API error: ${response.status}`
            );
        }

        const data = await response.json();

        const page = Array.isArray(data.issues)
            ? data.issues
            : [];

        issues.push(...page);

        if (!data.nextPageToken || page.length === 0) {
            break;
        }

        nextPageToken = data.nextPageToken;
    }

    return normalizeJiraIssues(issues);
}

export async function getProjectOverview(payload) {
    try {
        const projectKey = validateProjectKey(
            payload?.projectKey
        );

        if (!projectKey) {
            return {
                success: false,
                message: 'A valid project key is required.',
            };
        }

        const issues = await fetchAllIssues(projectKey);

        const projectData = {
            projectKey,
            issues,
        };

        const metrics = calculateProjectMetrics(projectData);
        const dependencies = analyzeDependencies(projectData);

        return {
            success: true,
            projectKey,
            totalIssues: issues.length,
            metrics,
            dependencies: dependencies.summary,
            criticalDependencies: dependencies.criticalDependencies,
        };

    } catch (error) {
        console.error('getProjectOverview failed:', error);

        return {
            success: false,
            message: error.message || 'Unable to retrieve project overview.',
        };
    }
}
